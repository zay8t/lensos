/**
 * Runs text recognition on the customer's own device. The photo is never sent to
 * MY EYES or any AI service: tesseract.js downloads its reader files once and then
 * works locally in the browser.
 *
 * Each photo is cleaned first (resized, straightened, table lines removed; see
 * rxImage.ts). Recognition then runs at one size; if that doesn't give a complete
 * prescription, it runs at two more sizes and the readings are combined value by
 * value. If nothing is found at all, the photo is tried turned sideways.
 */
import {parsePrescriptionText, mergeScans, isCompleteScan, type ScannedPrescription} from './rxTextParser';
import {cleanSlipImage, dotBetween, minusLeftOf, quarterTurn, rgbaToGray, type Box, type GrayImage} from './rxImage';

type Worker = Awaited<ReturnType<typeof import('tesseract.js')['createWorker']>>;
type Progress = (fraction: number, label: string) => void;

let workerPromise: Promise<Worker> | null = null;
let reportLoading: Progress | undefined;

/** Start downloading the reader (a few MB, once) so it is ready when the photo arrives. */
export function warmUpReader(): Promise<Worker> {
  if (!workerPromise) {
    workerPromise = import('tesseract.js').then(({createWorker}) => createWorker('eng', 1, {
      logger: (message: {status: string; progress: number}) => {
        if (message.status !== 'recognizing text') reportLoading?.(0.05 + message.progress * 0.2, 'Getting the reader ready');
      },
    })).then(async (worker) => {
      // One block of text, keeping the gaps between table columns.
      await worker.setParameters({tessedit_pageseg_mode: '6' as never, preserve_interword_spaces: '1'});
      return worker;
    });
    workerPromise.catch(() => {workerPromise = null;}); // allow a retry after a failed download
  }
  return workerPromise;
}

/** Free the reader's memory when the scanner closes. */
export async function releaseReader(): Promise<void> {
  const pending = workerPromise;
  workerPromise = null;
  if (pending) {try {await (await pending).terminate();} catch {/* already gone */}}
}

/** Decode the photo (browsers apply the camera's rotation tag) into grey pixels. */
async function loadPhoto(file: File): Promise<GrayImage> {
  const url = URL.createObjectURL(file);
  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const element = new Image();
      element.onload = () => resolve(element);
      element.onerror = () => reject(new PhotoError('This photo could not be opened. Please try a JPG or PNG photo.'));
      element.src = url;
    });
    // Keep decoding cheap for very large camera photos; cleaning resizes again anyway.
    const scale = Math.min(1, 3000 / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = canvas.getContext('2d', {willReadFrequently: true});
    if (!context) throw new PhotoError('This photo could not be opened on this device.');
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
    return rgbaToGray(pixels.data, canvas.width, canvas.height);
  } finally {
    URL.revokeObjectURL(url);
  }
}

function toCanvas(image: GrayImage): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = image.width;
  canvas.height = image.height;
  const context = canvas.getContext('2d')!;
  const pixels = context.createImageData(image.width, image.height);
  for (let i = 0, p = 0; p < image.data.length; i += 4, p++) {
    pixels.data[i] = pixels.data[i + 1] = pixels.data[i + 2] = image.data[p];
    pixels.data[i + 3] = 255;
  }
  context.putImageData(pixels, 0, 0);
  return canvas;
}

interface OcrSymbol {text: string; bbox: Box}
interface OcrWord {text: string; bbox: Box; symbols?: OcrSymbol[]}
interface OcrBlock {paragraphs?: {lines?: {words?: OcrWord[]}[]}[]}

/**
 * Rebuild the recognised text line by line, putting back minus signs the reader
 * dropped: an unsigned power such as "4.00" gets its "-" when a minus is visibly
 * printed just left of its first digit (see minusLeftOf). Only numbers with a
 * decimal point are checked, so an axis like 160 never gains a sign.
 */
export function textWithSigns(blocks: OcrBlock[] | null | undefined, fallback: string, image: GrayImage): string {
  if (!blocks?.length) return fallback;
  const lines: string[] = [];
  for (const block of blocks) for (const paragraph of block.paragraphs ?? []) for (const line of paragraph.lines ?? []) {
    lines.push((line.words ?? []).map((word) => {
      let text = word.text.trim();
      const digits = (word.symbols ?? []).filter((symbol) => /^\d$/.test(symbol.text));
      // Put back a decimal point that is printed but was dropped: 450 -> 4.50, 1275 -> 12.75.
      if (/^\d{3,4}$/.test(text) && digits.length === text.length) {
        const split = text.length - 2;
        if (dotBetween(image, digits[split - 1].bbox, digits[split].bbox)) text = `${text.slice(0, split)}.${text.slice(split)}`;
      }
      if (!/^\d{1,2}[.,]\d{2}$/.test(text)) return text;
      const digit = digits[0];
      return digit && minusLeftOf(image, digit.bbox) ? `-${text}` : text;
    }).join('  '));
  }
  return lines.join('\n');
}

/** Let the page repaint (progress bar) between heavy steps. */
const breathe = () => new Promise((resolve) => setTimeout(resolve, 0));

/** A problem with the photo itself, as opposed to the reader failing to start. */
export class PhotoError extends Error {}

export async function scanPrescriptionPhoto(file: File, onProgress?: Progress): Promise<ScannedPrescription> {
  reportLoading = onProgress;
  onProgress?.(0.02, 'Preparing your photo');
  const ready = warmUpReader();
  const photo = await loadPhoto(file);
  const worker = await ready;
  reportLoading = undefined;

  const read = async (image: GrayImage, longSide: number): Promise<ScannedPrescription> => {
    await breathe();
    const clean = cleanSlipImage(image, longSide);
    await breathe();
    const {data} = await worker.recognize(toCanvas(clean), {}, {text: true, blocks: true});
    return parsePrescriptionText(textWithSigns(data.blocks as OcrBlock[] | null, data.text || '', clean));
  };

  onProgress?.(0.3, 'Reading the numbers');
  const readings = [await read(photo, 1600)];
  if (isCompleteScan(readings[0])) {onProgress?.(1, 'Done'); return readings[0];}

  // Different sizes make different small mistakes (a lost decimal point or minus sign); combine them.
  onProgress?.(0.55, 'Double-checking');
  readings.push(await read(photo, 1200));
  onProgress?.(0.75, 'Double-checking');
  readings.push(await read(photo, 2400));
  let best = mergeScans(readings);

  if (best.found === 0) {
    // Perhaps the slip was photographed sideways or upside down.
    for (const [index, turns] of ([1, 3, 2] as const).entries()) {
      onProgress?.(0.85 + index * 0.05, 'Trying the photo turned around');
      const turned = await read(quarterTurn(photo, turns), 1600);
      if (turned.found > best.found) best = turned;
      if (isCompleteScan(turned)) break;
    }
  }
  onProgress?.(1, 'Done');
  return best;
}

/**
 * Image clean-up for reading prescription slips on the customer's device.
 *
 * Phone photos of slips have uneven light, and almost every slip prints its
 * numbers inside a ruled table. Text recognition reads table borders as
 * letters and garbles the digits next to them, so before recognition we:
 *   1. resize the photo so the printed digits are a comfortable size,
 *   2. turn it into clean black ink on white using a local (shadow-tolerant) threshold,
 *   3. erase long straight lines (table borders and rules), keeping the characters.
 *
 * Everything here is plain arithmetic on pixel arrays, so it runs in the browser
 * and in tests alike. Nothing is uploaded.
 */

export interface GrayImage {width: number; height: number; data: Uint8Array}

/** RGBA (canvas ImageData order) to luminance. */
export function rgbaToGray(rgba: ArrayLike<number>, width: number, height: number): GrayImage {
  const data = new Uint8Array(width * height);
  for (let i = 0, p = 0; p < data.length; i += 4, p++) {
    data[p] = (rgba[i] * 299 + rgba[i + 1] * 587 + rgba[i + 2] * 114) / 1000;
  }
  return {width, height, data};
}

/** Bilinear resize. */
export function resizeGray(image: GrayImage, width: number, height: number): GrayImage {
  if (width === image.width && height === image.height) return image;
  const out = new Uint8Array(width * height);
  const sx = image.width / width, sy = image.height / height;
  for (let y = 0; y < height; y++) {
    const fy = Math.min(image.height - 1, Math.max(0, (y + 0.5) * sy - 0.5));
    const y0 = Math.floor(fy), y1 = Math.min(image.height - 1, y0 + 1), wy = fy - y0;
    for (let x = 0; x < width; x++) {
      const fx = Math.min(image.width - 1, Math.max(0, (x + 0.5) * sx - 0.5));
      const x0 = Math.floor(fx), x1 = Math.min(image.width - 1, x0 + 1), wx = fx - x0;
      const a = image.data[y0 * image.width + x0], b = image.data[y0 * image.width + x1];
      const c = image.data[y1 * image.width + x0], d = image.data[y1 * image.width + x1];
      out[y * width + x] = (a * (1 - wx) + b * wx) * (1 - wy) + (c * (1 - wx) + d * wx) * wy;
    }
  }
  return {width, height, data: out};
}

/** Size used for recognition: long side about 2400px, never enlarged more than 3x. */
export function targetSize(width: number, height: number, longSide = 2400): {width: number; height: number} {
  const scale = Math.min(3, longSide / Math.max(width, height));
  return {width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale))};
}

/**
 * Adaptive threshold (Bradley–Roth): a pixel is ink when it is clearly darker than
 * the average of its neighbourhood. Copes with shadows and paper that fades across
 * the photo. Returns 1 for ink, 0 for paper.
 */
export function adaptiveThreshold(image: GrayImage, darker = 0.15): Uint8Array {
  const {width, height, data} = image;
  const integral = new Float64Array((width + 1) * (height + 1));
  for (let y = 0; y < height; y++) {
    let row = 0;
    for (let x = 0; x < width; x++) {
      row += data[y * width + x];
      integral[(y + 1) * (width + 1) + x + 1] = integral[y * (width + 1) + x + 1] + row;
    }
  }
  const half = Math.max(8, Math.round(Math.max(width, height) / 32));
  const mask = new Uint8Array(width * height);
  for (let y = 0; y < height; y++) {
    const y0 = Math.max(0, y - half), y1 = Math.min(height, y + half + 1);
    for (let x = 0; x < width; x++) {
      const x0 = Math.max(0, x - half), x1 = Math.min(width, x + half + 1);
      const sum = integral[y1 * (width + 1) + x1] - integral[y0 * (width + 1) + x1] - integral[y1 * (width + 1) + x0] + integral[y0 * (width + 1) + x0];
      const mean = sum / ((x1 - x0) * (y1 - y0));
      mask[y * width + x] = data[y * width + x] < mean * (1 - darker) ? 1 : 0;
    }
  }
  return mask;
}

/**
 * Erase straight horizontal and vertical lines that are much longer than any
 * character stroke. A one-pixel tolerance across the line keeps slightly tilted
 * photos working. Characters touching a border lose only the border pixels.
 */
export function removeRuledLines(mask: Uint8Array, width: number, height: number, minRun = Math.max(60, Math.round(Math.max(width, height) / 28))): Uint8Array {
  const out = mask.slice();
  // Horizontal: runs over the union of each row and its neighbours.
  for (let y = 0; y < height; y++) {
    let start = -1;
    for (let x = 0; x <= width; x++) {
      const ink = x < width && (mask[y * width + x] || (y > 0 && mask[(y - 1) * width + x]) || (y < height - 1 && mask[(y + 1) * width + x]));
      if (ink && start < 0) start = x;
      if (!ink && start >= 0) {
        if (x - start >= minRun) for (let i = start; i < x; i++) out[y * width + i] = 0;
        start = -1;
      }
    }
  }
  // Vertical: same, over the union of each column and its neighbours.
  for (let x = 0; x < width; x++) {
    let start = -1;
    for (let y = 0; y <= height; y++) {
      const ink = y < height && (mask[y * width + x] || (x > 0 && mask[y * width + x - 1]) || (x < width - 1 && mask[y * width + x + 1]));
      if (ink && start < 0) start = y;
      if (!ink && start >= 0) {
        if (y - start >= minRun) for (let i = start; i < y; i++) out[i * width + x] = 0;
        start = -1;
      }
    }
  }
  return out;
}

/**
 * Estimate how far the slip is tilted, in degrees (-10 to 10), by finding the
 * angle at which rows of ink line up best (sharpest horizontal projection).
 */
export function estimateSkew(mask: Uint8Array, width: number, height: number): number {
  // Work on a reduced set of ink points for speed.
  const step = Math.max(1, Math.round(Math.max(width, height) / 900));
  const xs: number[] = [], ys: number[] = [];
  for (let y = 0; y < height; y += step) for (let x = 0; x < width; x += step) if (mask[y * width + x]) {xs.push(x); ys.push(y);}
  if (xs.length < 50) return 0;
  const bins = Math.ceil((height + width) / step) + 2;
  let best = 0, bestScore = -1;
  for (let deg = -10; deg <= 10.001; deg += 0.25) {
    const t = Math.tan((deg * Math.PI) / 180);
    const hist = new Float64Array(bins);
    for (let i = 0; i < xs.length; i++) {
      const row = Math.round((ys[i] - xs[i] * t) / step) + Math.ceil(width / step);
      if (row >= 0 && row < bins) hist[row]++;
    }
    let score = 0;
    for (let i = 0; i < bins; i++) score += hist[i] * hist[i];
    if (score > bestScore) {bestScore = score; best = deg;}
  }
  return best;
}

/** Rotate by `degrees` (positive = clockwise) around the centre, filling with white. */
export function rotateGray(image: GrayImage, degrees: number): GrayImage {
  if (Math.abs(degrees) < 0.01) return image;
  const {width, height, data} = image;
  const r = (degrees * Math.PI) / 180, cos = Math.cos(r), sin = Math.sin(r);
  const cx = width / 2, cy = height / 2;
  const out = new Uint8Array(width * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      // Inverse mapping: where in the source does this output pixel come from?
      const dx = x - cx, dy = y - cy;
      const sx = cos * dx + sin * dy + cx, sy = -sin * dx + cos * dy + cy;
      const x0 = Math.floor(sx), y0 = Math.floor(sy);
      if (x0 < 0 || y0 < 0 || x0 >= width - 1 || y0 >= height - 1) {out[y * width + x] = 255; continue;}
      const wx = sx - x0, wy = sy - y0, i = y0 * width + x0;
      out[y * width + x] = (data[i] * (1 - wx) + data[i + 1] * wx) * (1 - wy) + (data[i + width] * (1 - wx) + data[i + width + 1] * wx) * wy;
    }
  }
  return {width, height, data: out};
}

/** Rotate by a quarter turn (90, 180 or 270 degrees clockwise), for slips photographed sideways. */
export function quarterTurn(image: GrayImage, turns: 1 | 2 | 3): GrayImage {
  const {width, height, data} = image;
  const w = turns === 2 ? width : height, h = turns === 2 ? height : width;
  const out = new Uint8Array(width * height);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const v = data[y * width + x];
    if (turns === 1) out[x * w + (w - 1 - y)] = v;
    else if (turns === 2) out[(h - 1 - y) * w + (w - 1 - x)] = v;
    else out[(h - 1 - x) * w + y] = v;
  }
  return {width: w, height: h, data: out};
}

/** Ink mask back to a black-on-white grey image. */
export function maskToGray(mask: Uint8Array, width: number, height: number): GrayImage {
  const data = new Uint8Array(width * height);
  for (let i = 0; i < data.length; i++) data[i] = mask[i] ? 0 : 255;
  return {width, height, data};
}

export interface Box {x0: number; y0: number; x1: number; y1: number}

/**
 * Is there a minus sign just left of this character? Text recognition sometimes
 * drops a minus that is plainly printed, which would turn -4.00 into an unsigned
 * 4.00. We look in the cleaned image, left of the first digit, at mid height, for
 * a short flat horizontal mark: wider than tall, no longer than a digit is tall.
 * Anything taller (a plus sign, a letter, a line stub) or nothing at all: no.
 */
export function minusLeftOf(image: GrayImage, digit: Box): boolean {
  const h = digit.y1 - digit.y0;
  if (h < 8) return false;
  if (flatBar(image, digit, Math.max(0, Math.round(digit.x0 - 1.1 * h)), Math.max(0, digit.x0 - 1))) return true;
  // A minus touching its digit is read as one extra-wide character (no digit is wider than
  // about 0.75 of its height). Only then look inside the left part of that box.
  const width = digit.x1 - digit.x0;
  if (width >= 0.95 * h) return flatBar(image, digit, digit.x0, Math.round(digit.x1 - 0.7 * h));
  return false;
}

/**
 * Is there a decimal point printed between these two digits? Text recognition
 * often drops the point, turning 4.50 into 450. We look in the gap between the
 * digits, near the bottom of the line, for a small, solid, roughly round dot.
 */
export function dotBetween(image: GrayImage, left: Box, right: Box): boolean {
  const h = Math.max(left.y1 - left.y0, right.y1 - right.y0);
  if (h < 8) return false;
  // The point may overlap either digit's box a little.
  const x0 = Math.max(0, Math.round(left.x1 - 0.12 * h)), x1 = Math.min(image.width - 1, Math.round(right.x0 + 0.12 * h));
  const bottom = Math.max(left.y1, right.y1);
  const y0 = Math.max(0, Math.round(bottom - 0.32 * h)), y1 = Math.min(image.height - 1, Math.round(bottom + 0.08 * h));
  if (x1 - x0 < 2) return false;
  // Count ink per column; the dot is a short run of columns separated from the digits by paper.
  const columns: number[] = [];
  for (let x = x0; x <= x1; x++) {
    let n = 0;
    for (let y = y0; y <= y1; y++) if (image.data[y * image.width + x] < 128) n++;
    columns.push(n);
  }
  // Ink columns in the gap that belong to neither digit: strip runs touching the edges.
  let start = 0, end = columns.length - 1;
  while (start <= end && columns[start] > 0) start++;
  while (end >= start && columns[end] > 0) end--;
  let runStart = -1, best = 0, bestInk = 0, bestRows = 0;
  for (let i = start; i <= end + 1; i++) {
    if (i <= end && columns[i] > 0) {if (runStart < 0) runStart = i; continue;}
    if (runStart >= 0) {
      const run = i - runStart;
      let ink = 0, minY = Infinity, maxY = -1;
      for (let x = x0 + runStart; x < x0 + i; x++) for (let y = y0; y <= y1; y++) if (image.data[y * image.width + x] < 128) {ink++; if (y < minY) minY = y; if (y > maxY) maxY = y;}
      if (run > best) {best = run; bestInk = ink; bestRows = maxY - minY + 1;}
      runStart = -1;
    }
  }
  return best >= 0.08 * h && best <= 0.35 * h && bestRows >= 0.08 * h && bestRows <= 0.35 * h
    && bestInk >= 0.5 * best * bestRows && Math.max(best, bestRows) <= 2.2 * Math.min(best, bestRows);
}

/** A short, solid, flat horizontal mark at mid height between columns x0..x1? */
function flatBar(image: GrayImage, digit: Box, x0: number, x1: number): boolean {
  const h = digit.y1 - digit.y0;
  if (x1 - x0 < 2) return false;
  const y0 = Math.max(0, Math.round(digit.y0 - 0.15 * h)), y1 = Math.min(image.height - 1, Math.round(digit.y1 + 0.15 * h));
  let minX = Infinity, maxX = -1, minY = Infinity, maxY = -1, count = 0;
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    if (image.data[y * image.width + x] < 128) {
      count++;
      if (x < minX) minX = x; if (x > maxX) maxX = x;
      if (y < minY) minY = y; if (y > maxY) maxY = y;
    }
  }
  if (count < 6) return false;
  const width = maxX - minX + 1, height = maxY - minY + 1;
  const middle = (minY + maxY) / 2;
  return width >= 0.25 * h && width <= 1.0 * h && height <= 0.25 * h && width >= 2.2 * height
    && middle >= digit.y0 + 0.3 * h && middle <= digit.y0 + 0.75 * h
    && count >= 0.5 * width * height; // a solid bar, not scattered specks
}

/** The full clean-up used before recognition: resize, straighten, threshold, remove table lines. */
export function cleanSlipImage(image: GrayImage, longSide = 2400): GrayImage {
  const size = targetSize(image.width, image.height, longSide);
  let resized = resizeGray(image, size.width, size.height);
  const skew = estimateSkew(adaptiveThreshold(resized), resized.width, resized.height);
  if (Math.abs(skew) >= 0.5) resized = rotateGray(resized, -skew);
  const mask = adaptiveThreshold(resized);
  return maskToGray(removeRuledLines(mask, resized.width, resized.height), resized.width, resized.height);
}

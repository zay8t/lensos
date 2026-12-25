/**
 * Lab lens rates finalised by the optician on 2026-12-06 in the Lens Rate Sheet artifact.
 * Every number is the price of a PAIR of lenses in PKR. "NA" and powers outside a table are
 * special lab rates: the customer can still order, and our opticians confirm the price from the
 * partner lab's daily quote before the lenses are made.
 *
 * Rows are SPH ranges and columns are CYL ranges (the CYL sign is ignored; SPH 0.00 is priced in
 * the minus table). Progressive plus powers have their own two ranges.
 */
export type LensRateCell = number | 'NA';
export type LensRateVision = 'single_vision' | 'progressive';
export type LensRatePackageId =
  | 'progressive-freeform' | 'sv-156-bluecut' | 'sv-156-photogrey' | 'sv-156-photogrey-bluecut' | 'sv-167-shmc';
interface LensRateTable {minus: LensRateCell[][]; plus: LensRateCell[][]}

export const LENS_RATE_VERSION = 'lab-rates-2026-12-06';
export const LENS_RATE_SPH_RANGES: ReadonlyArray<readonly [number, number]> = [[0, 0], [0.25, 2], [2.25, 4], [4.25, 6], [6.25, 8], [8.25, 10], [10.25, 12], [12.25, 14], [14.25, 16]];
export const LENS_RATE_SV_PLUS_RANGES = LENS_RATE_SPH_RANGES.slice(1);
export const LENS_RATE_PROGRESSIVE_PLUS_RANGES: ReadonlyArray<readonly [number, number]> = [[0.25, 2.5], [2.75, 6]];
export const LENS_RATE_CYL_RANGES: ReadonlyArray<readonly [number, number]> = [[0, 0], [0.25, 2], [2.25, 4], [4.25, 6]];

export const LENS_RATES: Record<`${LensRatePackageId}__${'sv' | 'pr'}`, LensRateTable> = {
  'progressive-freeform__sv': {
    minus: [
      [850,850,1450,1950], // 0.00
      [850,850,1450,1950], // -0.25 to -2.00
      [850,850,1450,1950], // -2.25 to -4.00
      [1250,1250,1650,2450], // -4.25 to -6.00
      [1650,1650,2250,2950], // -6.25 to -8.00
      [2450,2450,2850,3350], // -8.25 to -10.00
      [2750,2750,3350,3950], // -10.25 to -12.00
      [3250,3250,3750,4450], // -12.25 to -14.00
      [3450,3450,3950,4650], // -14.25 to -16.00
    ],
    plus: [
      [850,850,1950,2650], // +0.25 to +2.00
      [850,850,2200,1950], // +2.25 to +4.00
      [1450,1450,2400,2950], // +4.25 to +6.00
      [1650,2450,2600,3250], // +6.25 to +8.00
      [2450,2650,2950,3650], // +8.25 to +10.00
      [2650,2850,"NA","NA"], // +10.25 to +12.00
      [2950,3250,"NA","NA"], // +12.25 to +14.00
      [3250,3250,"NA","NA"], // +14.25 to +16.00
    ],
  },
  'progressive-freeform__pr': {
    minus: [
      [2000,6250,7650,8250], // 0.00
      [3550,6250,7650,8250], // -0.25 to -2.00
      [6250,6250,7650,8250], // -2.25 to -4.00
      [6250,6250,7950,8800], // -4.25 to -6.00
      [7450,7850,8550,9950], // -6.25 to -8.00
      ["NA","NA","NA","NA"], // -8.25 to -10.00
      ["NA","NA","NA","NA"], // -10.25 to -12.00
      ["NA","NA","NA","NA"], // -12.25 to -14.00
      ["NA","NA","NA","NA"], // -14.25 to -16.00
    ],
    plus: [
      [2500,6250,7250,7850], // +0.25 to +2.50
      [6450,6850,7650,8450], // +2.75 to +6.00
    ],
  },
  'sv-156-bluecut__sv': {
    minus: [
      [1650,1700,1850,3200], // 0.00
      [1650,1700,1850,3250], // -0.25 to -2.00
      [1950,1950,2150,3800], // -2.25 to -4.00
      [2250,2250,2450,3800], // -4.25 to -6.00
      [2650,2650,2650,4250], // -6.25 to -8.00
      [2950,2950,3250,4450], // -8.25 to -10.00
      [3250,3250,3650,4850], // -10.25 to -12.00
      [3450,3450,3950,5250], // -12.25 to -14.00
      [3650,3750,4150,5650], // -14.25 to -16.00
    ],
    plus: [
      [1850,1850,2850,3250], // +0.25 to +2.00
      [1850,1850,3250,3650], // +2.25 to +4.00
      [2250,2300,3850,3850], // +4.25 to +6.00
      [2450,2800,4250,4250], // +6.25 to +8.00
      [2650,3200,4400,4400], // +8.25 to +10.00
      [2900,3450,4800,4800], // +10.25 to +12.00
      [3200,3650,5600,5600], // +12.25 to +14.00
      [3600,4200,6200,6200], // +14.25 to +16.00
    ],
  },
  'sv-156-bluecut__pr': {
    minus: [
      [3250,9650,12500,15550], // 0.00
      [4250,9650,12500,15550], // -0.25 to -2.00
      [9650,11000,14600,18500], // -2.25 to -4.00
      [9650,12500,16000,19450], // -4.25 to -6.00
      [12400,14400,18300,21800], // -6.25 to -8.00
      ["NA","NA","NA","NA"], // -8.25 to -10.00
      ["NA","NA","NA","NA"], // -10.25 to -12.00
      ["NA","NA","NA","NA"], // -12.25 to -14.00
      ["NA","NA","NA","NA"], // -14.25 to -16.00
    ],
    plus: [
      [3250,9650,13600,15550], // +0.25 to +2.50
      [12500,12800,18150,21300], // +2.75 to +6.00
    ],
  },
  'sv-156-photogrey__sv': {
    minus: [
      [1850,1850,2850,3450], // 0.00
      [1850,1850,2850,3450], // -0.25 to -2.00
      [1850,1850,2850,3650], // -2.25 to -4.00
      [1950,2000,2850,3850], // -4.25 to -6.00
      [2450,2450,3450,4150], // -6.25 to -8.00
      [2950,2950,3850,4650], // -8.25 to -10.00
      [3850,3850,4850,5250], // -10.25 to -12.00
      [4450,4450,5450,5850], // -12.25 to -14.00
      [4850,4850,5850,6500], // -14.25 to -16.00
    ],
    plus: [
      [1950,1950,3200,3850], // +0.25 to +2.00
      [2800,2800,3650,4650], // +2.25 to +4.00
      [2850,2950,3950,"NA"], // +4.25 to +6.00
      [3650,3750,4850,"NA"], // +6.25 to +8.00
      [4700,4700,"NA","NA"], // +8.25 to +10.00
      [5650,5650,"NA","NA"], // +10.25 to +12.00
      [6600,6600,"NA","NA"], // +12.25 to +14.00
      [7650,7650,"NA","NA"], // +14.25 to +16.00
    ],
  },
  'sv-156-photogrey__pr': {
    minus: [
      [3200,9650,11550,14250], // 0.00
      [4650,9650,12250,14950], // -0.25 to -2.00
      [9650,11600,13200,17600], // -2.25 to -4.00
      [9650,9850,14350,18800], // -4.25 to -6.00
      [10800,11600,15800,18850], // -6.25 to -8.00
      ["NA","NA","NA","NA"], // -8.25 to -10.00
      ["NA","NA","NA","NA"], // -10.25 to -12.00
      ["NA","NA","NA","NA"], // -12.25 to -14.00
      ["NA","NA","NA","NA"], // -14.25 to -16.00
    ],
    plus: [
      [3250,9650,12600,14600], // +0.25 to +2.50
      [9650,11400,14600,18000], // +2.75 to +6.00
    ],
  },
  'sv-156-photogrey-bluecut__sv': {
    minus: [
      [3650,3650,4650,"NA"], // 0.00
      [3650,3650,4650,"NA"], // -0.25 to -2.00
      [3650,3750,4650,"NA"], // -2.25 to -4.00
      [3650,3850,4650,"NA"], // -4.25 to -6.00
      [4450,4650,5450,"NA"], // -6.25 to -8.00
      [5250,5650,6450,"NA"], // -8.25 to -10.00
      [6050,6250,7250,"NA"], // -10.25 to -12.00
      [6850,7050,7850,"NA"], // -12.25 to -14.00
      [7650,7850,8850,"NA"], // -14.25 to -16.00
    ],
    plus: [
      [3650,3850,5250,"NA"], // +0.25 to +2.00
      [3650,3850,5450,"NA"], // +2.25 to +4.00
      [4450,4650,5850,"NA"], // +4.25 to +6.00
      [5650,5850,6850,"NA"], // +6.25 to +8.00
      [7250,7450,8450,"NA"], // +8.25 to +10.00
      [8850,9050,10050,"NA"], // +10.25 to +12.00
      [10450,10650,11650,"NA"], // +12.25 to +14.00
      [12050,12250,13250,"NA"], // +14.25 to +16.00
    ],
  },
  'sv-156-photogrey-bluecut__pr': {
    minus: [
      [4600,16800,18400,20600], // 0.00
      [9250,16800,18400,20600], // -0.25 to -2.00
      [16800,16800,18400,20600], // -2.25 to -4.00
      [16800,16800,19600,21200], // -4.25 to -6.00
      [18400,18400,19800,21600], // -6.25 to -8.00
      ["NA","NA","NA","NA"], // -8.25 to -10.00
      ["NA","NA","NA","NA"], // -10.25 to -12.00
      ["NA","NA","NA","NA"], // -12.25 to -14.00
      ["NA","NA","NA","NA"], // -14.25 to -16.00
    ],
    plus: [
      [4600,16800,17600,21600], // +0.25 to +2.50
      [16800,18400,19600,24800], // +2.75 to +6.00
    ],
  },
  'sv-167-shmc__sv': {
    minus: [
      ["NA","NA","NA","NA"], // 0.00
      ["NA","NA","NA","NA"], // -0.25 to -2.00
      ["NA","NA","NA","NA"], // -2.25 to -4.00
      [2450,2650,3250,5850], // -4.25 to -6.00
      [2850,3250,3850,6850], // -6.25 to -8.00
      [3650,4250,5650,9650], // -8.25 to -10.00
      [4250,4850,6850,12450], // -10.25 to -12.00
      [4650,7850,8850,16000], // -12.25 to -14.00
      [5250,8250,9650,18500], // -14.25 to -16.00
    ],
    plus: [
      ["NA","NA","NA","NA"], // +0.25 to +2.00
      ["NA","NA","NA","NA"], // +2.25 to +4.00
      [2450,2650,3650,"NA"], // +4.25 to +6.00
      [2850,3450,4650,"NA"], // +6.25 to +8.00
      [2850,3650,4850,"NA"], // +8.25 to +10.00
      [3050,3850,5650,"NA"], // +10.25 to +12.00
      [3250,5650,6450,"NA"], // +12.25 to +14.00
      [3450,6450,7650,"NA"], // +14.25 to +16.00
    ],
  },
  'sv-167-shmc__pr': {
    minus: [
      ["NA","NA","NA","NA"], // 0.00
      ["NA","NA","NA","NA"], // -0.25 to -2.00
      ["NA","NA","NA","NA"], // -2.25 to -4.00
      [14800,14800,18600,22400], // -4.25 to -6.00
      [17650,17650,21450,25250], // -6.25 to -8.00
      [20500,20500,24300,28100], // -8.25 to -10.00
      [23350,23350,27150,30950], // -10.25 to -12.00
      [26200,26200,30000,33800], // -12.25 to -14.00
      [29050,29050,32850,36650], // -14.25 to -16.00
    ],
    plus: [
      ["NA","NA","NA","NA"], // +0.25 to +2.50
      ["NA","NA","NA","NA"], // +2.75 to +6.00
    ],
  },};

/** Progressive lenses stronger than this SPH can only be made in Ultra Thin (1.67) at the lab. */
export const PROGRESSIVE_ULTRA_THIN_ONLY_BEYOND = -8;
/** Ultra Thin progressive is offered from this SPH up to -16.00. */
export const PROGRESSIVE_ULTRA_THIN_FROM = -4.25;
const ULTRA_THIN: LensRatePackageId = 'sv-167-shmc';
const EPSILON = 1e-9;

export interface LensRateEye {sph?: string | number | null; cyl?: string | number | null}
export type LensQuoteReason =
  /** "NA" or outside the table: priced by the partner lab's daily quote. */
  | 'special_rate'
  /** Clear Everyday progressive beyond -8.00: only made in Ultra Thin, priced by daily quote. */
  | 'ultra_thin_only'
  /** Screen protection / auto-darkening / both, progressive beyond -8.00: Ultra Thin + that coating, daily quote. */
  | 'ultra_thin_with_coating';
export type LensRateResult =
  | {status: 'priced'; pairPrice: number; rightEye: number; leftEye: number; asymmetric: boolean}
  | {status: 'quote'; reason: LensQuoteReason; /** Fixed Ultra Thin price for the same Rx, when it has one. */ ultraThinPairPrice: number | null}
  | {status: 'unavailable'; reason: 'ultra_thin_progressive_range'};

function power(value: string | number | null | undefined): number {
  const parsed = parseFloat(String(value ?? 0));
  // Prescriptions are written in 0.25 D steps; round stray values onto that grid.
  return Number.isFinite(parsed) ? Math.round(parsed * 4) / 4 : 0;
}
function rangeIndex(ranges: ReadonlyArray<readonly [number, number]>, value: number): number {
  return ranges.findIndex(([low, high]) => value >= low - EPSILON && value <= high + EPSILON);
}
function tableKey(packageId: LensRatePackageId, vision: LensRateVision) {
  return `${packageId}__${vision === 'progressive' ? 'pr' : 'sv'}` as const;
}

/** The pair price the lab sheet gives for one eye's numbers, "NA", or null when outside the sheet. */
export function lensRateCell(packageId: LensRatePackageId, vision: LensRateVision, eye: LensRateEye): LensRateCell | null {
  const table = LENS_RATES[tableKey(packageId, vision)];
  if (!table) return null;
  const sph = power(eye.sph), cyl = Math.abs(power(eye.cyl));
  const column = rangeIndex(LENS_RATE_CYL_RANGES, cyl);
  if (column < 0) return null;
  const plus = sph > 0;
  const ranges = plus ? (vision === 'progressive' ? LENS_RATE_PROGRESSIVE_PLUS_RANGES : LENS_RATE_SV_PLUS_RANGES) : LENS_RATE_SPH_RANGES;
  const row = rangeIndex(ranges, Math.abs(sph));
  if (row < 0) return null;
  return (plus ? table.plus : table.minus)[row]?.[column] ?? null;
}

function pricedPair(packageId: LensRatePackageId, vision: LensRateVision, right: LensRateEye, left: LensRateEye): LensRateResult | null {
  const r = lensRateCell(packageId, vision, right), l = lensRateCell(packageId, vision, left);
  if (typeof r !== 'number' || typeof l !== 'number') return null;
  // Different numbers in each eye: each lens costs half of its own pair price (the sheet's "average" rule).
  return {status: 'priced', pairPrice: r / 2 + l / 2, rightEye: r / 2, leftEye: l / 2, asymmetric: r !== l};
}

/**
 * Prices a pair of lenses from the lab sheet, applying the optician's rules:
 * - Single vision: every "NA" (or power outside the sheet) is a special lab rate on quote.
 * - Progressive beyond -8.00 in either eye: only Ultra Thin can be made. Ultra Thin itself keeps its
 *   sheet price; every other choice is made as Ultra Thin (plus its screen/auto-darkening coating)
 *   and is priced on the lab's daily quote.
 * - Ultra Thin progressive is only offered when an eye is -4.25 or stronger.
 */
export function rateLensPair(packageId: LensRatePackageId, vision: LensRateVision, right: LensRateEye, left: LensRateEye): LensRateResult {
  if (vision === 'progressive') {
    const strongestMinus = Math.min(power(right.sph), power(left.sph));
    if (strongestMinus < PROGRESSIVE_ULTRA_THIN_ONLY_BEYOND - EPSILON && packageId !== ULTRA_THIN) {
      const ultraThin = pricedPair(ULTRA_THIN, vision, right, left);
      return {status: 'quote', reason: packageId === 'progressive-freeform' ? 'ultra_thin_only' : 'ultra_thin_with_coating',
        ultraThinPairPrice: ultraThin?.status === 'priced' ? ultraThin.pairPrice : null};
    }
    if (packageId === ULTRA_THIN && strongestMinus > PROGRESSIVE_ULTRA_THIN_FROM + EPSILON) {
      return {status: 'unavailable', reason: 'ultra_thin_progressive_range'};
    }
  }
  return pricedPair(packageId, vision, right, left) ?? {status: 'quote', reason: 'special_rate', ultraThinPairPrice: null};
}

/** Lowest pair price in a lens's sheet, for "from" labels. */
export function lensRateStartingPrice(packageId: LensRatePackageId, vision: LensRateVision): number {
  const table = LENS_RATES[tableKey(packageId, vision)];
  const prices = [...table.minus, ...table.plus].flat().filter((cell): cell is number => typeof cell === 'number');
  return Math.min(...prices);
}

const COATING: Record<LensRatePackageId, string> = {
  'progressive-freeform': 'clear',
  'sv-156-bluecut': 'screen protection',
  'sv-156-photogrey': 'auto-darkening',
  'sv-156-photogrey-bluecut': 'screen protection and auto-darkening',
  'sv-167-shmc': 'ultra thin',
};
const QUOTE_PROMISE = 'You can still place your order now. Our opticians will contact you with the quote and confirm your order before your lenses are made.';
export const LAB_QUOTE_LABEL = 'Special lab rate: price on quote';

/** Customer-facing explanation of a result that has no fixed price. */
export function lensRateMessage(result: LensRateResult, packageId: LensRatePackageId): string | null {
  if (result.status === 'unavailable') return 'Ultra Thin progressive lenses are made for powers from -4.25 to -16.00. Please choose another lens for this prescription.';
  if (result.status !== 'quote') return null;
  if (result.reason === 'special_rate') return `These lenses are a special order. Their price depends on our partner lab's daily quote, which changes a lot, so we can't show a fixed price. ${QUOTE_PROMISE}`;
  const made = result.reason === 'ultra_thin_only' ? 'Yours will be made as Ultra Thin lenses.' : `Yours will be made as Ultra Thin lenses with ${COATING[packageId]}.`;
  return `Progressive lenses stronger than -8.00 can only be made in Ultra Thin (1.67) at the lab. ${made} Their price follows the lab's daily quote, which changes a lot. ${QUOTE_PROMISE}`;
}

/** How the lab will make a progressive lens that is outside the 1.56 range, for order notes. */
export function lensRateMadeAs(result: LensRateResult, packageId: LensRatePackageId): string | null {
  if (result.status !== 'quote') return null;
  if (result.reason === 'ultra_thin_only') return 'Ultra Thin 1.67 (clear)';
  if (result.reason === 'ultra_thin_with_coating') return `Ultra Thin 1.67 with ${COATING[packageId]}`;
  return null;
}

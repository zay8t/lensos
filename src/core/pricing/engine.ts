import { formatMinorUnits } from "./currency";
import type {
  DiopterRange,
  EyePowerInput,
  LensConfigurationQuote,
  LensQuoteCharge,
  LensRateCell,
  LensRateResult,
  LensRateSheet,
  VisionType,
} from "./types";

const EPSILON = 1e-9;

export const LAB_QUOTE_LABEL = "Special lab rate: price on quote";

const QUOTE_PROMISE =
  "You can still place your order now. Our opticians will contact you with the quote and confirm your order before your lenses are made.";

/** Round parsed diopter values onto the clinical 0.25 D step grid. */
export function normalizePower(value: string | number | null | undefined): number {
  const parsed = parseFloat(String(value ?? 0));
  return Number.isFinite(parsed) ? Math.round(parsed * 4) / 4 : 0;
}

function findRangeIndex(ranges: readonly DiopterRange[], value: number): number {
  return ranges.findIndex(([low, high]) => value >= low - EPSILON && value <= high + EPSILON);
}

function getTableKey(packageId: string, vision: VisionType): string {
  return `${packageId}__${vision === "progressive" ? "pr" : "sv"}`;
}

/**
 * Looks up the pair price cell for one eye from a tenant's rate sheet.
 * Returns a number, "NA", or null when outside the sheet.
 */
export function lookupLensRateCell(
  rateSheet: LensRateSheet,
  packageId: string,
  vision: VisionType,
  eye: EyePowerInput,
): LensRateCell | null {
  const table = rateSheet.tables[getTableKey(packageId, vision)];
  if (!table) return null;

  const sph = normalizePower(eye.sph);
  const cyl = Math.abs(normalizePower(eye.cyl));
  const column = findRangeIndex(rateSheet.cylRanges, cyl);
  if (column < 0) return null;

  const isPlus = sph > 0;
  const ranges = isPlus
    ? vision === "progressive"
      ? rateSheet.progressivePlusRanges
      : rateSheet.svPlusRanges
    : rateSheet.sphRanges;
  const row = findRangeIndex(ranges, Math.abs(sph));
  if (row < 0) return null;

  return (isPlus ? table.plus : table.minus)[row]?.[column] ?? null;
}

function calculatePricedPair(
  rateSheet: LensRateSheet,
  packageId: string,
  vision: VisionType,
  right: EyePowerInput,
  left: EyePowerInput,
): LensRateResult | null {
  const rightCell = lookupLensRateCell(rateSheet, packageId, vision, right);
  const leftCell = lookupLensRateCell(rateSheet, packageId, vision, left);
  if (typeof rightCell !== "number" || typeof leftCell !== "number") return null;

  // Asymmetric prescription rule: each lens costs half of its own pair price.
  return {
    status: "priced",
    pairPrice: rightCell / 2 + leftCell / 2,
    rightEye: rightCell / 2,
    leftEye: leftCell / 2,
    asymmetric: rightCell !== leftCell,
  };
}

/**
 * Pure, tenant-agnostic lens pricing calculation.
 *
 * Preserves all rules from the original lab rate engine:
 * - Single vision: any "NA" cell or out-of-range power returns status: "quote" (never estimated).
 * - Progressive stronger than `ultraThinOnlyBeyondSph` (default -8.00) in either eye:
 *   only the ultra-thin package keeps its sheet price; every other package returns a
 *   special quote result referencing the ultra-thin fixed price when available.
 * - Ultra-thin progressive is only offered when at least one eye is at or stronger than
 *   `ultraThinFromSph` (default -4.25).
 */
export function rateLensPair(
  rateSheet: LensRateSheet,
  packageId: string,
  vision: VisionType,
  right: EyePowerInput,
  left: EyePowerInput,
): LensRateResult {
  const { ultraThinOnlyBeyondSph, ultraThinFromSph, ultraThinPackageId, clearPackageId } =
    rateSheet.progressiveRules;

  if (vision === "progressive") {
    const strongestMinus = Math.min(normalizePower(right.sph), normalizePower(left.sph));
    if (strongestMinus < ultraThinOnlyBeyondSph - EPSILON && packageId !== ultraThinPackageId) {
      const ultraThin = calculatePricedPair(rateSheet, ultraThinPackageId, vision, right, left);
      return {
        status: "quote",
        reason: packageId === clearPackageId ? "ultra_thin_only" : "ultra_thin_with_coating",
        ultraThinPairPrice: ultraThin?.status === "priced" ? ultraThin.pairPrice : null,
      };
    }
    if (packageId === ultraThinPackageId && strongestMinus > ultraThinFromSph + EPSILON) {
      return { status: "unavailable", reason: "ultra_thin_progressive_range" };
    }
  }

  return (
    calculatePricedPair(rateSheet, packageId, vision, right, left) ?? {
      status: "quote",
      reason: "special_rate",
      ultraThinPairPrice: null,
    }
  );
}

/** Returns the lowest fixed numeric pair price in a package's rate table, or null if none exist. */
export function getPackageStartingPrice(
  rateSheet: LensRateSheet,
  packageId: string,
  vision: VisionType,
): number | null {
  const table = rateSheet.tables[getTableKey(packageId, vision)];
  if (!table) return null;
  const numericPrices = [...table.minus, ...table.plus]
    .flat()
    .filter((cell): cell is number => typeof cell === "number");
  return numericPrices.length > 0 ? Math.min(...numericPrices) : null;
}

/** Customer-facing explanation for non-fixed (quote / unavailable) rate results. */
export function getLensRateMessage(
  result: LensRateResult,
  coatingLabel: string,
  rateSheet: LensRateSheet,
): string | null {
  if (result.status === "unavailable") {
    const from = rateSheet.progressiveRules.ultraThinFromSph.toFixed(2);
    const maxSph = rateSheet.sphRanges[rateSheet.sphRanges.length - 1]?.[1] ?? 16;
    return `Ultra Thin progressive lenses are made for powers from ${from} to -${maxSph.toFixed(2)}. Please choose another lens for this prescription.`;
  }
  if (result.status !== "quote") return null;
  if (result.reason === "special_rate") {
    return `These lenses are a special order. Their price depends on our partner lab's daily quote, which changes a lot, so we can't show a fixed price. ${QUOTE_PROMISE}`;
  }
  const madeAs =
    result.reason === "ultra_thin_only"
      ? "Yours will be made as Ultra Thin lenses."
      : `Yours will be made as Ultra Thin lenses with ${coatingLabel}.`;
  return `Progressive lenses stronger than ${rateSheet.progressiveRules.ultraThinOnlyBeyondSph.toFixed(2)} can only be made in Ultra Thin (1.67) at the lab. ${madeAs} Their price follows the lab's daily quote, which changes a lot. ${QUOTE_PROMISE}`;
}

/** Lab manufacturing note for progressive prescriptions beyond the standard index range. */
export function getLensRateMadeAs(
  result: LensRateResult,
  coatingLabel: string,
): string | null {
  if (result.status !== "quote") return null;
  if (result.reason === "ultra_thin_only") return "Ultra Thin 1.67 (clear)";
  if (result.reason === "ultra_thin_with_coating") return `Ultra Thin 1.67 with ${coatingLabel}`;
  return null;
}

export interface BuildQuoteInput {
  rateSheet: LensRateSheet;
  packageId: string;
  packageName: string;
  coatingDescription: string;
  vision: VisionType;
  right: EyePowerInput;
  left: EyePowerInput;
  currency: string;
  deliveryFee: number | null;
}

/** Builds a complete tenant-aware quote object without coupling to any storefront or checkout. */
export function buildLensQuote(input: BuildQuoteInput): LensConfigurationQuote {
  const rate = rateLensPair(input.rateSheet, input.packageId, input.vision, input.right, input.left);

  if (rate.status === "unavailable") {
    return {
      packageId: input.packageId,
      packageName: input.packageName,
      vision: input.vision,
      currency: input.currency,
      pairPrice: null,
      rate,
      priceOnQuote: false,
      quoteNote: getLensRateMessage(rate, input.coatingDescription, input.rateSheet),
      madeAs: null,
      chargeMode: "lab_quote",
      charges: [],
      deliveryFee: input.deliveryFee,
      totalWithDelivery: null,
    };
  }

  if (rate.status === "quote") {
    const charge: LensQuoteCharge = {
      chargeKey: `${input.packageId}__${input.vision}__lab_quote`,
      packageId: input.packageId,
      vision: input.vision,
      eye: "pair",
      quantity: 1,
      amount: 0,
      formattedMinor: formatMinorUnits(0),
      priceSource: "LAB_QUOTE",
    };
    return {
      packageId: input.packageId,
      packageName: input.packageName,
      vision: input.vision,
      currency: input.currency,
      pairPrice: null,
      rate,
      priceOnQuote: true,
      quoteNote: getLensRateMessage(rate, input.coatingDescription, input.rateSheet),
      madeAs: getLensRateMadeAs(rate, input.coatingDescription),
      chargeMode: "lab_quote",
      charges: [charge],
      deliveryFee: input.deliveryFee,
      totalWithDelivery: null,
    };
  }

  const makeEyeCharge = (eye: "right" | "left", amount: number): LensQuoteCharge => {
    const formattedMinor = formatMinorUnits(amount);
    return {
      chargeKey: `${input.packageId}__${input.vision}__rate_${formattedMinor}__eye`,
      packageId: input.packageId,
      vision: input.vision,
      eye,
      quantity: 1,
      amount,
      formattedMinor,
      priceSource: "LAB_RATE",
    };
  };

  return {
    packageId: input.packageId,
    packageName: input.packageName,
    vision: input.vision,
    currency: input.currency,
    pairPrice: rate.pairPrice,
    rate,
    priceOnQuote: false,
    quoteNote: null,
    madeAs: null,
    chargeMode: "per_eye",
    charges: [makeEyeCharge("right", rate.rightEye), makeEyeCharge("left", rate.leftEye)],
    deliveryFee: input.deliveryFee,
    totalWithDelivery:
      input.deliveryFee !== null ? rate.pairPrice + input.deliveryFee : rate.pairPrice,
  };
}

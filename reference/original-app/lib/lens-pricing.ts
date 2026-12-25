/**
 * Lens pricing. Customer prices now come from the optician's lab rate sheet (./lens-rates.ts) via
 * quoteLensConfiguration. The older base x multiplier engine below is kept only for legacy views and
 * the production lens metaobject loader; it no longer prices orders.
 */
import {lensRateMadeAs, lensRateMessage, lensRateStartingPrice, rateLensPair, type LensRateResult} from './lens-rates.ts';
export interface BasePriceConfig {
  B1: number;
  B2: number;
  B3: number;
  B4: number;
  B5: number;
  B1_plus40?: number;
  B2_plus40?: number;
  B3_plus40?: number;
  B4_plus40?: number;
  B5_plus40?: number;
  P1: number;
  P2: number;
  P3: number;
  P4: number;
  P1_tier2: number;
  P2_tier2: number;
  P3_tier2: number;
  P4_tier2: number;
}

export const DEFAULT_BASE_PRICES: BasePriceConfig = {
  B1: 850,
  B2: 1850,
  B3: 1950,
  B4: 3250,
  B5: 1950,
  B1_plus40: 1250,
  B2_plus40: 2250,
  B3_plus40: 2350,
  B4_plus40: 3650,
  B5_plus40: 2350,
  P1: 2250,
  P2: 2850,
  P3: 3250,
  P4: 3850,
  P1_tier2: 5850,
  P2_tier2: 9850,
  P3_tier2: 9950,
  P4_tier2: 14500,
};

export interface PricingResult {
  basePriceKey: string;
  basePriceValue: number;
  multiplier: number;
  finalPrice: number;
}

export interface TotalPricingResult {
  basePriceKey: string;
  basePriceValue: number;
  multiplier: number;
  finalPrice: number;
  isAsymmetricRx: boolean;
  rightEyeLensPrice?: number;
  leftEyeLensPrice?: number;
  rightMultiplier?: number;
  leftMultiplier?: number;
}

export function parsePower(val: string | number | null | undefined): number {
  const parsed = parseFloat(String(val || 0));
  return isNaN(parsed) ? 0 : parsed;
}

/**
 * Calculates exact single lens costs based on absolute SPH and CYL prescription ranges.
 * Returns null if the combination is out-of-range for standard checkout.
 */
export function calculateSingleEyePrice(
  lensType: string,
  sph: string | number | null | undefined,
  cyl: string | number | null | undefined,
  basePrices: BasePriceConfig = DEFAULT_BASE_PRICES
): PricingResult | null {
  const parsedSph = parsePower(sph);
  const parsedCyl = parsePower(cyl);
  const absSph = Math.abs(parsedSph);
  const absCyl = Math.abs(parsedCyl);

  let baseKey = "";
  let baseValue = 0;
  let multiplier = 0;

  switch (lensType) {
    case "progressive-freeform":
      // A. LENS TYPE 1: Progressive Free Form 1.56 HMC (Base B1)
      baseKey = "B1";
      baseValue = basePrices.B1;
      if (absSph >= 0 && absSph <= 4.00 && absCyl >= 0 && absCyl <= 2.00) multiplier = 1.00;
      else if (absSph >= 0 && absSph <= 4.00 && absCyl >= 2.25 && absCyl <= 4.00) multiplier = 2.50;
      else if (absSph >= 0 && absSph <= 4.00 && absCyl >= 4.25 && absCyl <= 6.00) multiplier = 3.50;
      else if (absSph >= 4.25 && absSph <= 8.00 && absCyl >= 0 && absCyl <= 2.00) multiplier = 1.50;
      else if (absSph >= 8.25 && absSph <= 12.00 && absCyl >= 0 && absCyl <= 2.00) multiplier = 2.50;
      else if (absSph >= 4.25 && absSph <= 8.00 && absCyl >= 2.25 && absCyl <= 4.00) multiplier = 3.25;
      else if (absSph >= 4.25 && absSph <= 8.00 && absCyl >= 4.25 && absCyl <= 6.00) multiplier = 5.50;
      else if (absSph >= 8.25 && absSph <= 12.00 && absCyl >= 2.25 && absCyl <= 4.00) multiplier = 5.50;
      else if (absSph >= 8.25 && absSph <= 12.00 && absCyl >= 4.25 && absCyl <= 6.00) multiplier = 6.00;
      else if (absSph >= 12.50 && absSph <= 16.00 && absCyl >= 0 && absCyl <= 2.00) multiplier = 6.00;
      else if (absSph >= 12.50 && absSph <= 16.00 && absCyl >= 2.25 && absCyl <= 4.00) multiplier = 6.50;
      else return null;
      break;

    case "sv-156-bluecut":
      // B. LENS TYPE 2: SV 1.56 HMC UV420 Blue Cut (Base B2)
      baseKey = "B2";
      baseValue = basePrices.B2;
      if (absSph >= 0 && absSph <= 4.00 && absCyl >= 0 && absCyl <= 2.00) multiplier = 1.00;
      else if (absSph >= 0 && absSph <= 4.00 && absCyl >= 2.25 && absCyl <= 4.00) multiplier = 1.50;
      else if (absSph >= 0 && absSph <= 4.00 && absCyl >= 4.25 && absCyl <= 6.00) multiplier = 2.00;
      else if (absSph >= 4.25 && absSph <= 8.00 && absCyl >= 0 && absCyl <= 2.00) multiplier = 1.25;
      else if (absSph >= 8.25 && absSph <= 12.00 && absCyl >= 0 && absCyl <= 2.00) multiplier = 1.75;
      else if (absSph >= 4.25 && absSph <= 8.00 && absCyl >= 2.25 && absCyl <= 4.00) multiplier = 2.25;
      else if (absSph >= 4.25 && absSph <= 8.00 && absCyl >= 4.25 && absCyl <= 6.00) multiplier = 2.76;
      else if (absSph >= 8.25 && absSph <= 12.00 && absCyl >= 2.25 && absCyl <= 4.00) multiplier = 3.00;
      else if (absSph >= 8.25 && absSph <= 12.00 && absCyl >= 4.25 && absCyl <= 6.00) multiplier = 3.15;
      else return null;
      break;

    case "sv-156-photogrey":
      // C. LENS TYPE 3: SV 1.56 Photogrey SHMC (Base B3)
      baseKey = "B3";
      baseValue = basePrices.B3;
      if (absSph >= 0 && absSph <= 4.00 && absCyl >= 0 && absCyl <= 2.00) multiplier = 1.00;
      else if (absSph >= 0 && absSph <= 4.00 && absCyl >= 2.25 && absCyl <= 4.00) multiplier = 1.50;
      else if (absSph >= 0 && absSph <= 4.00 && absCyl >= 4.25 && absCyl <= 6.00) multiplier = 2.25;
      else if (absSph >= 4.25 && absSph <= 8.00 && absCyl >= 0 && absCyl <= 2.00) multiplier = 1.50;
      else if (absSph >= 8.25 && absSph <= 12.00 && absCyl >= 0 && absCyl <= 2.00) multiplier = 1.75;
      else if (absSph >= 4.25 && absSph <= 8.00 && absCyl >= 2.25 && absCyl <= 4.00) multiplier = 2.25;
      else if (absSph >= 4.25 && absSph <= 8.00 && absCyl >= 4.25 && absCyl <= 6.00) multiplier = 2.75;
      else return null;
      break;

    case "sv-156-photogrey-bluecut":
      // D. LENS TYPE 4: SV 1.56 Photogrey SHMC + Blue Cut (Base B4)
      baseKey = "B4";
      baseValue = basePrices.B4;
      if (absSph >= 0 && absSph <= 4.00 && absCyl >= 0 && absCyl <= 2.00) multiplier = 1.00;
      else if (absSph >= 0 && absSph <= 4.00 && absCyl >= 2.25 && absCyl <= 4.00) multiplier = 1.50;
      else if (absSph >= 0 && absSph <= 4.00 && absCyl >= 4.25 && absCyl <= 6.00) multiplier = 2.00;
      else if (absSph >= 4.25 && absSph <= 8.00 && absCyl >= 0 && absCyl <= 2.00) multiplier = 1.25;
      else if (absSph >= 8.25 && absSph <= 12.00 && absCyl >= 0 && absCyl <= 2.00) multiplier = 1.75;
      else if (absSph >= 4.25 && absSph <= 8.00 && absCyl >= 2.25 && absCyl <= 4.00) multiplier = 2.25;
      else if (absSph >= 4.25 && absSph <= 8.00 && absCyl >= 4.25 && absCyl <= 6.00) multiplier = 2.75;
      else return null;
      break;

    case "sv-167-shmc":
      // E. LENS TYPE 5: SV 1.67 Ultra Thin Index SHMC (Base B5)
      baseKey = "B5";
      baseValue = basePrices.B5;
      if (absSph >= 0.00 && absSph <= 4.00 && absCyl >= 0.00 && absCyl <= 2.00) multiplier = 1.00;
      else if (absSph >= 0.00 && absSph <= 4.00 && absCyl >= 2.25 && absCyl <= 4.00) multiplier = 1.75;
      else if (absSph >= 0.00 && absSph <= 4.00 && absCyl >= 4.25 && absCyl <= 6.00) multiplier = 2.50;
      else if (absSph >= 4.25 && absSph <= 8.00 && absCyl >= 0.00 && absCyl <= 2.00) multiplier = 1.75;
      else if (absSph >= 8.25 && absSph <= 12.00 && absCyl >= 0.00 && absCyl <= 2.00) multiplier = 2.25;
      else if (absSph >= 4.25 && absSph <= 8.00 && absCyl >= 2.25 && absCyl <= 4.00) multiplier = 2.75;
      else if (absSph >= 4.25 && absSph <= 8.00 && absCyl >= 4.25 && absCyl <= 6.00) multiplier = 3.25;
      else if (absSph >= 8.25 && absSph <= 12.00 && absCyl >= 2.25 && absCyl <= 4.00) multiplier = 3.50;
      else if (absSph >= 8.25 && absSph <= 12.00 && absCyl >= 4.25 && absCyl <= 6.00) multiplier = 3.75;
      else if (absSph >= 12.50 && absSph <= 16.00 && absCyl >= 0.00 && absCyl <= 2.00) multiplier = 4.50;
      else if (absSph >= 12.50 && absSph <= 16.00 && absCyl >= 2.25 && absCyl <= 4.00) multiplier = 6.00;
      else return null;
      break;

    default:
      return null;
  }

  const finalPrice = baseValue * multiplier;

  return {
    basePriceKey: baseKey,
    basePriceValue: baseValue,
    multiplier,
    finalPrice,
  };
}

/**
 * Calculates total lens price for both eyes, handling asymmetrical prescriptions
 * by splitting the pair price in half for each eye.
 */
export function calculateTotalLensPrice(
  lensType: string,
  rightEye: { sph: string | number | null | undefined; cyl: string | number | null | undefined },
  leftEye: { sph: string | number | null | undefined; cyl: string | number | null | undefined },
  basePrices: BasePriceConfig = DEFAULT_BASE_PRICES
): TotalPricingResult | null {
  const rightSph = parsePower(rightEye.sph);
  const rightCyl = parsePower(rightEye.cyl);
  const leftSph = parsePower(leftEye.sph);
  const leftCyl = parsePower(leftEye.cyl);

  const isSymmetric = rightSph === leftSph && rightCyl === leftCyl;

  if (isSymmetric) {
    const res = calculateSingleEyePrice(lensType, rightSph, rightCyl, basePrices);
    if (!res) return null;
    return {
      basePriceKey: res.basePriceKey,
      basePriceValue: res.basePriceValue,
      multiplier: res.multiplier,
      finalPrice: res.finalPrice,
      isAsymmetricRx: false,
    };
  }

  // Asymmetric: Calculate for each eye and split price
  const rightRes = calculateSingleEyePrice(lensType, rightSph, rightCyl, basePrices);
  const leftRes = calculateSingleEyePrice(lensType, leftSph, leftCyl, basePrices);

  if (!rightRes || !leftRes) return null;

  return {
    basePriceKey: rightRes.basePriceKey,
    basePriceValue: rightRes.basePriceValue,
    multiplier: Math.max(rightRes.multiplier, leftRes.multiplier),
    finalPrice: (rightRes.finalPrice / 2) + (leftRes.finalPrice / 2),
    isAsymmetricRx: true,
    rightEyeLensPrice: rightRes.finalPrice / 2,
    leftEyeLensPrice: leftRes.finalPrice / 2,
    rightMultiplier: rightRes.multiplier,
    leftMultiplier: leftRes.multiplier,
  };
}

export function calculateProgressivePrice(
  lensType: string,
  sph: string | number | null | undefined,
  cyl: string | number | null | undefined,
  add: string | number | null | undefined,
  basePrices: BasePriceConfig = DEFAULT_BASE_PRICES
): PricingResult | null {
  if (lensType === "sv-167-shmc") return null;

  const parsedSph = parsePower(sph);
  const parsedCyl = parsePower(cyl);
  const parsedAdd = parsePower(add);
  const absCyl = Math.abs(parsedCyl);

  let baseKey = "";
  let baseValue = 0;
  let multiplier = 0;

  // Resolve prefix key based on lensType
  let pIndex = "";
  if (lensType === "progressive-freeform") pIndex = "P1";
  else if (lensType === "sv-156-bluecut") pIndex = "P2";
  else if (lensType === "sv-156-photogrey") pIndex = "P3";
  else if (lensType === "sv-156-photogrey-bluecut") pIndex = "P4";
  else return null;

  // Evaluate Tiers
  const cylIsZero = absCyl < 0.125; // tolerance: half a 0.25D clinical step — guards against OCR noise

  // Tier 1 (Base Range): SPH 0.00–3.00, CYL ≈ 0, ADD 0.50–3.00
  if (parsedSph >= 0.00 && parsedSph <= 3.00 && cylIsZero && parsedAdd >= 0.50 && parsedAdd <= 3.00) {
    baseKey = pIndex;
    baseValue = (basePrices[pIndex as keyof BasePriceConfig] as number) ?? DEFAULT_BASE_PRICES[pIndex as keyof BasePriceConfig];
    multiplier = 1.00;
  }
  // Tier 2 (Hyperopic High SPH): SPH 3.25–6.00, CYL ≈ 0, ADD 0.50–3.50
  else if (parsedSph >= 3.25 && parsedSph <= 6.00 && cylIsZero && parsedAdd >= 0.50 && parsedAdd <= 3.50) {
    baseKey = `${pIndex}_tier2`;
    baseValue = (basePrices[baseKey as keyof BasePriceConfig] as number) ?? DEFAULT_BASE_PRICES[baseKey as keyof BasePriceConfig];
    multiplier = 1.00;
  }
  // Tier 3 (Myopic Standard SPH / High SPH Low CYL): ((SPH >= -4.00 && SPH <= 0.00 && |CYL| >= 0.00 && |CYL| <= 2.00) OR (SPH >= -8.00 && SPH <= -4.25 && |CYL| >= 0.00 && |CYL| <= 2.00)) WITH ADD >= 0.50 && ADD <= 3.50
  else if (
    ((parsedSph >= -4.00 && parsedSph <= 0.00 && absCyl >= 0.00 && absCyl <= 2.00) ||
     (parsedSph >= -8.00 && parsedSph <= -4.25 && absCyl >= 0.00 && absCyl <= 2.00)) &&
    parsedAdd >= 0.50 && parsedAdd <= 3.50
  ) {
    baseKey = `${pIndex}_tier2`;
    baseValue = (basePrices[baseKey as keyof BasePriceConfig] as number) ?? DEFAULT_BASE_PRICES[baseKey as keyof BasePriceConfig];
    multiplier = 1.25;
  }
  // Tier 4 (Myopic Standard SPH High CYL): SPH >= -4.00 && SPH <= 0.00 && |CYL| >= 2.25 && |CYL| <= 4.00 WITH ADD >= 0.50 && ADD <= 3.50
  else if (
    parsedSph >= -4.00 && parsedSph <= 0.00 &&
    absCyl >= 2.25 && absCyl <= 4.00 &&
    parsedAdd >= 0.50 && parsedAdd <= 3.50
  ) {
    baseKey = `${pIndex}_tier2`;
    baseValue = (basePrices[baseKey as keyof BasePriceConfig] as number) ?? DEFAULT_BASE_PRICES[baseKey as keyof BasePriceConfig];
    multiplier = 1.75;
  }
  // Tier 5 (Myopic High SPH High CYL): SPH >= -8.00 && SPH <= -4.25 && |CYL| >= 2.25 && |CYL| <= 4.00 WITH ADD >= 0.50 && ADD <= 3.50
  else if (
    parsedSph >= -8.00 && parsedSph <= -4.25 &&
    absCyl >= 2.25 && absCyl <= 4.00 &&
    parsedAdd >= 0.50 && parsedAdd <= 3.50
  ) {
    baseKey = `${pIndex}_tier2`;
    baseValue = (basePrices[baseKey as keyof BasePriceConfig] as number) ?? DEFAULT_BASE_PRICES[baseKey as keyof BasePriceConfig];
    multiplier = 2.25;
  }
  else {
    return null;
  }

  const finalPrice = baseValue * multiplier;
  return {
    basePriceKey: baseKey,
    basePriceValue: baseValue,
    multiplier,
    finalPrice,
  };
}

export function calculateTotalProgressivePrice(
  lensType: string,
  rightEye: { sph: string | number | null | undefined; cyl: string | number | null | undefined },
  leftEye: { sph: string | number | null | undefined; cyl: string | number | null | undefined },
  add: string | number | null | undefined,
  basePrices: BasePriceConfig = DEFAULT_BASE_PRICES
): TotalPricingResult | null {
  if (lensType === "sv-167-shmc") return null;

  const rightSph = parsePower(rightEye.sph);
  const rightCyl = parsePower(rightEye.cyl);
  const leftSph = parsePower(leftEye.sph);
  const leftCyl = parsePower(leftEye.cyl);
  const parsedAdd = parsePower(add);

  const isSymmetric = rightSph === leftSph && rightCyl === leftCyl;

  if (isSymmetric) {
    const res = calculateProgressivePrice(lensType, rightSph, rightCyl, parsedAdd, basePrices);
    if (!res) return null;
    return {
      basePriceKey: res.basePriceKey,
      basePriceValue: res.basePriceValue,
      multiplier: res.multiplier,
      finalPrice: res.finalPrice,
      isAsymmetricRx: false,
    };
  }

  // Asymmetric: Calculate for each eye and split price
  const rightRes = calculateProgressivePrice(lensType, rightSph, rightCyl, parsedAdd, basePrices);
  const leftRes = calculateProgressivePrice(lensType, leftSph, leftCyl, parsedAdd, basePrices);

  if (!rightRes || !leftRes) return null;

  return {
    basePriceKey: rightRes.basePriceKey,
    basePriceValue: rightRes.basePriceValue,
    multiplier: Math.max(rightRes.multiplier, leftRes.multiplier),
    finalPrice: (rightRes.finalPrice / 2) + (leftRes.finalPrice / 2),
    isAsymmetricRx: true,
    rightEyeLensPrice: rightRes.finalPrice / 2,
    leftEyeLensPrice: leftRes.finalPrice / 2,
    rightMultiplier: rightRes.multiplier,
    leftMultiplier: leftRes.multiplier,
  };
}

export const LIVE_CONFIGURATOR_BASE_PRICES: BasePriceConfig = {
  "B1": 850,
  "B2": 1850,
  "B3": 1950,
  "B4": 3250,
  "B5": 1950,
  "B1_plus40": 2250,
  "B2_plus40": 2550,
  "B3_plus40": 2950,
  "B4_plus40": 3850,
  "B5_plus40": 2350,
  "P1": 2250,
  "P2": 2550,
  "P3": 2950,
  "P4": 3850,
  "P1_tier2": 5850,
  "P2_tier2": 9850,
  "P3_tier2": 9950,
  "P4_tier2": 14500
};

export const LIVE_ADMIN_BASE_PRICES: BasePriceConfig = {
  "B1": 850,
  "B2": 1850,
  "B3": 1950,
  "B4": 3250,
  "B5": 1950,
  "B1_plus40": 2250,
  "B2_plus40": 2550,
  "B3_plus40": 2950,
  "B4_plus40": 3850,
  "B5_plus40": 2350,
  "P1": 2450,
  "P2": 2950,
  "P3": 3250,
  "P4": 3850,
  "P1_tier2": 5850,
  "P2_tier2": 9850,
  "P3_tier2": 9950,
  "P4_tier2": 14500
};

export const LIVE_LENS_PACKAGES = [
  {
    "id": "progressive-freeform",
    "code": "B1",
    "name": "Clear Everyday Lenses",
    "cleanName": "Clear Everyday Lenses",
    "standardBasePrice": 850,
    "presbyopiaBasePrice": 2250,
    "index": "1.56",
    "indexNumber": 1.56,
    "badge": "Anti-Scratch Clear",
    "description": "Easy on the eyes, clear everyday vision with scratch-resistant coating.",
    "idealRange": "Mild & Standard",
    "abbeValue": "High Clarity",
    "reductionTag": "Standard Profile",
    "coating": "Anti-Scratch Coat"
  },
  {
    "id": "sv-156-bluecut",
    "code": "B2",
    "name": "Screen Protection (Blue Light)",
    "cleanName": "Screen Protection (Blue Light)",
    "standardBasePrice": 1850,
    "presbyopiaBasePrice": 2550,
    "index": "1.56",
    "indexNumber": 1.56,
    "badge": "Blue Light Guard",
    "description": "Stops eye strain from phones, laptops, and TVs. Prevents tired eyes.",
    "idealRange": "Daily Screen Use",
    "abbeValue": "Blue Light Block",
    "reductionTag": "Screen Shield",
    "coating": "Blue Light Shield"
  },
  {
    "id": "sv-156-photogrey",
    "code": "B3",
    "name": "Auto-Darkening (Transitions)",
    "cleanName": "Auto-Darkening (Transitions)",
    "standardBasePrice": 1950,
    "presbyopiaBasePrice": 2950,
    "index": "1.56",
    "indexNumber": 1.56,
    "badge": "Sun-Adaptive",
    "description": "Clear inside your room, turns into sunglasses automatically in the sun.",
    "idealRange": "Indoor & Outdoor",
    "abbeValue": "Adaptive Tint",
    "reductionTag": "2-in-1 Tint",
    "coating": "Auto-Darkening Coat"
  },
  {
    "id": "sv-156-photogrey-bluecut",
    "code": "B4",
    "name": "Sun & Screen Protection (Blue Light + Sun)",
    "cleanName": "Sun & Screen Protection (Blue Light + Sun)",
    "standardBasePrice": 3250,
    "presbyopiaBasePrice": 3850,
    "index": "1.56",
    "indexNumber": 1.56,
    "badge": "Screen + Sun Hybrid",
    "description": "Blocks harsh screen glare while you work and darkens automatically outside.",
    "idealRange": "Complete Protection",
    "abbeValue": "Dual Shield",
    "reductionTag": "Max Shield",
    "coating": "Blue + Auto-Darkening"
  },
  {
    "id": "sv-167-shmc",
    "code": "B5",
    "name": "Ultra Thin Slim Lenses",
    "cleanName": "Ultra Thin Slim Lenses",
    "standardBasePrice": 1950,
    "presbyopiaBasePrice": 2350,
    "index": "1.67",
    "indexNumber": 1.67,
    "badge": "Slim Profile",
    "description": "Extra lightweight and slim profile designed for higher power prescriptions.",
    "idealRange": "High Powers",
    "abbeValue": "Slim Profile",
    "reductionTag": "35% Thinner",
    "coating": "Hydrophobic Smooth Coat"
  }
] as const;

export type LensPackageId = typeof LIVE_LENS_PACKAGES[number]['id'];

/** The five lens packages with "from" prices taken from the lab rate sheet. */
export function lensPackagesWithLabRates() {
  return LIVE_LENS_PACKAGES.map(pkg => ({
    ...pkg,
    standardBasePrice: lensRateStartingPrice(pkg.id, 'single_vision'),
    presbyopiaBasePrice: lensRateStartingPrice(pkg.id, 'progressive'),
  }));
}
export type LensVision = 'single_vision' | 'progressive';
export interface LensEyeInput {
  sph?: string | number | null;
  cyl?: string | number | null;
  axis?: string | number | null;
}
export interface LensConfigurationInput {
  packageId: LensPackageId;
  vision: LensVision;
  right: LensEyeInput;
  left: LensEyeInput;
  add?: string | number | null;
  pd?: string | number | null;
  slipReference?: string | null;
  /** How the customer filled in the prescription in the configurator (shown to opticians). */
  entry?: 'scan' | 'scan_edited' | 'typed' | null;
  notes?: string;
}
export interface LensMerchandiseCharge {
  variantKey: string;
  packageId: LensPackageId;
  vision: LensVision;
  eye: 'right' | 'left' | 'pair';
  quantity: 1;
  amountPKR: number;
  money: string;
  basePriceKey: string;
  multiplier: number;
}
export interface LensConfigurationQuote {
  packageId: LensPackageId;
  packageName: string;
  vision: LensVision;
  /** 0 when the price follows the lab's daily quote. */
  lensPricePKR: number;
  rate: LensRateResult;
  priceOnQuote: boolean;
  /** Customer-facing reason the price is on quote. */
  quoteNote: string | null;
  /** How the lab makes a progressive lens beyond -8.00 (Ultra Thin), for order notes. */
  madeAs: string | null;
  chargeMode: 'per_eye' | 'lab_quote';
  charges: LensMerchandiseCharge[];
  prescription: LensConfigurationInput;
}
export interface LensPackagePricingDefinition {
  id: LensPackageId;
  name: string;
  code: string;
  standardBasePrice: number;
  presbyopiaBasePrice: number;
}

/** Serialize currency without changing the original engine's arithmetic. */
export function lensMoney(amount: number): string {
  if (!Number.isFinite(amount) || amount < 0) throw new Error('Invalid lens charge.');
  const minor = Math.round(amount * 100);
  if (Math.abs(minor / 100 - amount) > 1e-7) {
    throw new Error('Lens charge is not representable in PKR minor units.');
  }
  return (minor / 100).toFixed(2);
}

export function lensVariantKey(
  packageId: LensPackageId,
  vision: LensVision,
  result: Pick<PricingResult, 'basePriceKey' | 'multiplier'> | null,
): string {
  return result
    ? `${packageId}__${vision}__${result.basePriceKey}__${result.multiplier}__eye`
    : `${packageId}__${vision}__base_pair`;
}

/** Stable Shopify lens variant key for a lab-rate charge of one lens. */
export function lensRateVariantKey(packageId: LensPackageId, vision: LensVision, perEyeMoney: string): string {
  return `${packageId}__${vision}__rate_${perEyeMoney}__eye`;
}
/** Stable Shopify lens variant key for a pair whose price follows the lab's daily quote (Rs 0 now). */
export function lensQuoteVariantKey(packageId: LensPackageId, vision: LensVision): string {
  return `${packageId}__${vision}__lab_quote`;
}

/**
 * Quotes a lens order from the optician's lab rate sheet (app/lib/lens-rates.ts).
 * Priced pairs are charged per eye (half of each eye's pair price). Special lab rates are a single
 * Rs 0 "price on quote" line: the order still goes through and our opticians confirm the price.
 * The input prescription is retained, including ADD/PD/axis and the private slip reference.
 */
export function quoteLensConfiguration(input: LensConfigurationInput): LensConfigurationQuote {
  const pkg = LIVE_LENS_PACKAGES.find(p => p.id === input.packageId);
  if (!pkg) throw new Error('Unknown lens package.');
  const rate = rateLensPair(input.packageId, input.vision, input.right, input.left);
  const packageName: string = pkg.name;
  const base = {packageId: input.packageId, packageName, vision: input.vision, rate, prescription: input};
  if (rate.status === 'unavailable') throw new Error(lensRateMessage(rate, input.packageId)!);
  if (rate.status === 'quote') {
    return {...base, lensPricePKR: 0, priceOnQuote: true, chargeMode: 'lab_quote',
      quoteNote: lensRateMessage(rate, input.packageId)!, madeAs: lensRateMadeAs(rate, input.packageId),
      charges: [{variantKey: lensQuoteVariantKey(input.packageId, input.vision), packageId: input.packageId, vision: input.vision,
        eye: 'pair', quantity: 1, amountPKR: 0, money: lensMoney(0), basePriceKey: 'LAB_QUOTE', multiplier: 1}]};
  }
  const charge = (eye: 'right' | 'left', amountPKR: number): LensMerchandiseCharge => {
    const money = lensMoney(amountPKR);
    return {variantKey: lensRateVariantKey(input.packageId, input.vision, money), packageId: input.packageId, vision: input.vision,
      eye, quantity: 1, amountPKR, money, basePriceKey: 'LAB_RATE', multiplier: 1};
  };
  return {...base, lensPricePKR: rate.pairPrice, priceOnQuote: false, chargeMode: 'per_eye', quoteNote: null, madeAs: null,
    charges: [charge('right', rate.rightEye), charge('left', rate.leftEye)]};
}

/** A variant GID is supplied by the server-owned Shopify merchandise mapping. */
export interface ResolvedLensVariant {
  variantKey: string;
  merchandiseId: string;
  price: string;
}
export interface LensCartLine {
  merchandiseId: string;
  quantity: number;
  attributes: Array<{key: string; value: string}>;
  parent?: {lineId: string};
}

/**
 * Constructs ordinary Shopify priced merchandise lines. Attributes do not set prices.
 * No Admin token is needed or exposed by this pure function.
 * `item` is the visible item number that links the frame line and its lens lines in the order
 * (staff see "Item: 1" on both). The full prescription is shown once, on the frame line.
 */
export function lensCartLines(
  quote: LensConfigurationQuote,
  variants: readonly ResolvedLensVariant[],
  item: string,
  frameProductId: string,
  frameQuantity = 1,
  frameCartLineId?: string,
): LensCartLine[] {
  if (!item || !frameProductId) throw new Error('Item number and frame identifier are required.');
  if (!Number.isInteger(frameQuantity) || frameQuantity < 1) throw new Error('Invalid frame quantity.');
  return quote.charges.map(charge => {
    const variant = variants.find(v => v.variantKey === charge.variantKey);
    if (!variant || !/^gid:\/\/shopify\/ProductVariant\/\d+$/.test(variant.merchandiseId)) {
      throw new Error(`Missing Shopify lens variant: ${charge.variantKey}`);
    }
    if (lensMoney(Number(variant.price)) !== charge.money) throw new Error('Shopify lens price differs from the captured pricing rules.');
    return {
      merchandiseId: variant.merchandiseId,
      quantity: frameQuantity,
      ...(frameCartLineId ? {parent:{lineId:frameCartLineId}} : {}),
      attributes: [
        {key:'Item',value:item},
        {key:'Eye',value:charge.eye === 'pair' ? 'Both eyes' : charge.eye === 'right' ? 'Right (OD)' : 'Left (OS)'},
      ],
    };
  });
}

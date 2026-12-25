export type VisionType = "single_vision" | "progressive";

export type LensRateCell = number | "NA";

export interface LensRateTable {
  minus: readonly (readonly LensRateCell[])[];
  plus: readonly (readonly LensRateCell[])[];
}

export type DiopterRange = readonly [number, number];

export interface ProgressiveRangeRules {
  /** Progressive SPH strictly stronger (more negative) than this can only be made in the ultra-thin package. */
  ultraThinOnlyBeyondSph: number;
  /** Ultra-thin progressive is offered only when at least one eye is at or stronger (more negative) than this SPH. */
  ultraThinFromSph: number;
  /** Package ID representing the ultra-thin high-index material. */
  ultraThinPackageId: string;
  /** Package ID representing the base clear progressive lens (for "ultra_thin_only" messaging). */
  clearPackageId: string;
}

export interface LensRateSheet {
  version: string;
  sphRanges: readonly DiopterRange[];
  svPlusRanges: readonly DiopterRange[];
  progressivePlusRanges: readonly DiopterRange[];
  cylRanges: readonly DiopterRange[];
  /** Key format: `${packageId}__${'sv' | 'pr'}` */
  tables: Readonly<Record<string, LensRateTable>>;
  progressiveRules: ProgressiveRangeRules;
}

export interface EyePowerInput {
  sph?: string | number | null;
  cyl?: string | number | null;
}

export type LensQuoteReason =
  /** "NA" or outside the table: priced by the partner lab's daily quote. */
  | "special_rate"
  /** Base clear progressive beyond the threshold: only made in Ultra Thin, priced by daily quote. */
  | "ultra_thin_only"
  /** Coated progressive beyond the threshold: Ultra Thin + coating, priced by daily quote. */
  | "ultra_thin_with_coating";

export type LensRateResult =
  | {
      status: "priced";
      pairPrice: number;
      rightEye: number;
      leftEye: number;
      asymmetric: boolean;
    }
  | {
      status: "quote";
      reason: LensQuoteReason;
      /** Fixed Ultra Thin pair price for the same Rx, when one exists on the rate sheet. */
      ultraThinPairPrice: number | null;
    }
  | {
      status: "unavailable";
      reason: "ultra_thin_progressive_range";
    };

export interface LensQuoteCharge {
  chargeKey: string;
  packageId: string;
  vision: VisionType;
  eye: "right" | "left" | "pair";
  quantity: 1;
  amount: number;
  formattedMinor: string;
  priceSource: "LAB_RATE" | "LAB_QUOTE";
}

export interface LensConfigurationQuote {
  packageId: string;
  packageName: string;
  vision: VisionType;
  currency: string;
  /** Exact pair price in the tenant's currency. `null` when price is on quote (never estimated). */
  pairPrice: number | null;
  rate: LensRateResult;
  priceOnQuote: boolean;
  quoteNote: string | null;
  madeAs: string | null;
  chargeMode: "per_eye" | "lab_quote";
  charges: LensQuoteCharge[];
  deliveryFee: number | null;
  /** Total lens + delivery when both are known; `null` when lens is on quote. */
  totalWithDelivery: number | null;
}

export interface LensPackageDefinition {
  id: string;
  code: string;
  name: string;
  index: string;
  indexNumber: number;
  badge: string;
  description: string;
  idealRange: string;
  coating: string;
  /** Short coating phrase used in progressive quote explanations (e.g., "screen protection"). */
  quoteCoatingLabel: string;
  features: readonly string[];
}

export interface LensPackageView extends LensPackageDefinition {
  /** Lowest fixed pair price in the active rate sheet for single vision (null if none). */
  singleVisionStartingPrice: number | null;
  /** Lowest fixed pair price in the active rate sheet for progressive (null if none). */
  progressiveStartingPrice: number | null;
}

"use client";


import { useCallback } from "react";
import { LENS_PACKAGES, LensPackageDefinition } from "@/lib/prescription-pricing";
import { DEFAULT_BASE_PRICES, BasePriceConfig, lensPackagesWithLabRates } from "@/lib/pricingEngine";

export interface LensPricingTier {
  id: string;
  code: "B1" | "B2" | "B3" | "B4" | "B5";
  name: string;
  cleanName: string;
  standardBasePrice: number;
  presbyopiaBasePrice: number;
  index: string;
  indexNumber: number;
  badge: string;
  description: string;
  idealRange: string;
  abbeValue: string;
  reductionTag: string;
  coating: string;
}

export interface UseLensPricingReturn {
  packages: LensPricingTier[];
  basePrices: BasePriceConfig;
  isLoading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  getStartingPrice: (codeOrId: string, isProgressive?: boolean) => number;
  getPackage: (codeOrId: string) => LensPricingTier | undefined;
}

/** Lens packages with "from" prices from the lab rate sheet in code (the same prices ordering charges). */
const ratedPackages = lensPackagesWithLabRates();
const livePackage = (id: string) => ratedPackages.find((pkg) => pkg.id === id);
const DEFAULT_TIERS: LensPricingTier[] = LENS_PACKAGES.map((pkg) => ({
  id: pkg.id,
  code: pkg.baseKey,
  name: livePackage(pkg.id)?.name ?? pkg.name,
  cleanName: livePackage(pkg.id)?.name ?? pkg.name,
  standardBasePrice: livePackage(pkg.id)?.standardBasePrice ?? pkg.standardBasePrice,
  presbyopiaBasePrice: livePackage(pkg.id)?.presbyopiaBasePrice ?? pkg.presbyopiaBasePrice,
  index: pkg.index,
  indexNumber: pkg.indexNumber,
  badge: pkg.badge,
  description: pkg.description,
  idealRange: pkg.idealRange,
  abbeValue: pkg.abbeValue,
  reductionTag: pkg.reductionTag,
  coating: pkg.coating,
}));

export function useLensPricing(): UseLensPricingReturn {
  // Prices are hardcoded from the optician's lab rate sheet, so there is nothing to fetch.
  const packages = DEFAULT_TIERS;
  const basePrices: BasePriceConfig = DEFAULT_BASE_PRICES;
  const isLoading = false;
  const error: string | null = null;
  const refresh = useCallback(async () => {}, []);

  const getPackage = useCallback(
    (codeOrId: string): LensPricingTier | undefined => {
      return packages.find((p) => p.code === codeOrId || p.id === codeOrId);
    },
    [packages]
  );

  const getStartingPrice = useCallback(
    (codeOrId: string, isProgressive: boolean = false): number => {
      const pkg = packages.find((p) => p.code === codeOrId || p.id === codeOrId);
      if (!pkg) {
        const fallback = DEFAULT_TIERS.find((p) => p.code === codeOrId || p.id === codeOrId);
        if (!fallback) return 0;
        return isProgressive ? fallback.presbyopiaBasePrice : fallback.standardBasePrice;
      }
      return isProgressive ? pkg.presbyopiaBasePrice : pkg.standardBasePrice;
    },
    [packages]
  );

  return {
    packages,
    basePrices,
    isLoading,
    error,
    refresh,
    getStartingPrice,
    getPackage,
  };
}

export default useLensPricing;

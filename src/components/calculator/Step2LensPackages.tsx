"use client";

import { Check, Layers } from "lucide-react";
import type { LensPackageView } from "@/core/packages/types";
import { formatCurrency } from "@/core/pricing/currency";
import { cn } from "@/lib/utils";

export interface Step2LensPackagesProps {
  packages: readonly LensPackageView[];
  selectedLensId: string;
  onSelectLensId: (id: string) => void;
  isProgressive: boolean;
  currency: string;
  locale: string;
  roundWholePrices?: boolean;
}

export function Step2LensPackages({
  packages,
  selectedLensId,
  onSelectLensId,
  isProgressive,
  currency,
  locale,
  roundWholePrices,
}: Step2LensPackagesProps) {
  const formatPrice = (amount: number) =>
    formatCurrency(amount, { currency, locale, roundWhole: roundWholePrices });

  return (
    <div className="p-5 sm:p-8 border-b border-slate-100 bg-slate-50/40">
      <div className="flex items-center justify-between mb-5 flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-amber-500/10 flex items-center justify-center border border-amber-500/20 flex-shrink-0">
            <Layers className="w-4.5 h-4.5 text-[var(--lensos-accent)]" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900 tracking-tight">
              Step 2 — Pick Your Lens
            </h2>
            <p className="text-xs text-slate-500 font-normal mt-0.5">
              Choose the features you want. Select a card to update the calculation below.
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
        {packages.map((pkg) => {
          const isSelected = selectedLensId === pkg.id;
          const startingPrice = isProgressive
            ? pkg.progressiveStartingPrice
            : pkg.singleVisionStartingPrice;

          return (
            <button
              key={pkg.id}
              type="button"
              onClick={() => onSelectLensId(pkg.id)}
              aria-pressed={isSelected}
              className={cn(
                "relative text-left rounded-2xl border-2 bg-white flex flex-col transition-all duration-200 cursor-pointer shadow-sm overflow-hidden",
                isSelected
                  ? "border-[var(--lensos-accent)] ring-2 ring-amber-500/15"
                  : "border-slate-200 hover:border-slate-300 hover:-translate-y-0.5",
              )}
            >
              {isSelected && (
                <span className="absolute top-3 right-3 w-5 h-5 rounded-full bg-[var(--lensos-accent)] flex items-center justify-center shadow-sm z-10">
                  <Check className="w-3 h-3 text-white stroke-[3]" />
                </span>
              )}

              <div className="p-4 flex-1 w-full">
                <div className="text-xs font-bold text-slate-900 mb-1 leading-tight pr-7">
                  {pkg.name}
                </div>

                <div className="text-[10px] font-bold text-amber-800 bg-amber-50 border border-amber-200/60 px-2 py-0.5 rounded-lg inline-block mb-3">
                  {startingPrice !== null
                    ? `From ${formatPrice(startingPrice)}`
                    : "Price on quote"}
                </div>

                <ul className="space-y-1.5">
                  {pkg.features.map((feat, i) => (
                    <li
                      key={i}
                      className="flex items-start gap-2 text-[11px] text-slate-600 font-normal leading-snug"
                    >
                      <span className="w-3.5 h-3.5 mt-px rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0 text-[8px] font-bold">
                        ✓
                      </span>
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="border-t border-slate-100 px-4 py-2.5 flex items-center justify-between w-full">
                <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
                  Index {pkg.index}
                </span>
                <span
                  className={cn(
                    "text-[10px] font-bold uppercase tracking-wider",
                    isSelected ? "text-[var(--lensos-accent)]" : "text-slate-400",
                  )}
                >
                  {isSelected ? "Selected" : pkg.badge}
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export default Step2LensPackages;

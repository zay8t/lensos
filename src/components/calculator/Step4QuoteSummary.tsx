"use client";

import { ShieldCheck, ArrowRight } from "lucide-react";
import Link from "next/link";
import type { LensPackageView } from "@/core/packages/types";
import { formatCurrency } from "@/core/pricing/currency";
import type { LensConfigurationQuote } from "@/core/pricing/types";
import type { TenantConfig } from "@/core/tenant/types";

export interface Step4QuoteSummaryProps {
  tenant: TenantConfig;
  selectedPackage: LensPackageView;
  quote: LensConfigurationQuote;
  isProgressive: boolean;
  effectiveAdd: number;
}

export function Step4QuoteSummary({
  tenant,
  selectedPackage,
  quote,
  isProgressive,
  effectiveAdd,
}: Step4QuoteSummaryProps) {
  const formatPrice = (amount: number) =>
    formatCurrency(amount, {
      currency: tenant.currency,
      locale: tenant.locale,
      roundWhole: tenant.roundWholePrices,
    });

  const priced = quote.rate.status === "priced" ? quote.rate : null;
  const startingPrice = isProgressive
    ? selectedPackage.progressiveStartingPrice
    : selectedPackage.singleVisionStartingPrice;
  const isUltraThinPackage =
    selectedPackage.id === tenant.rateSheet.progressiveRules.ultraThinPackageId;

  const deliveryLabel =
    tenant.delivery.fee !== null
      ? `${formatPrice(tenant.delivery.fee)} ${tenant.delivery.label ?? "delivery"}`
      : null;

  return (
    <div className="p-6 sm:p-8">
      <div className="flex items-center gap-3 mb-6">
        <div className="w-9 h-9 rounded-xl bg-amber-500/10 flex items-center justify-center border border-amber-500/20 flex-shrink-0">
          <ShieldCheck className="w-4.5 h-4.5 text-[var(--lensos-accent)]" />
        </div>
        <div>
          <h2 className="text-base font-bold text-slate-900 tracking-tight">
            Step 4 — Calculated Lens Price
          </h2>
          <p className="text-xs text-slate-500 font-normal mt-0.5">
            Lens-pair price for the selected package and prescription values.
            {deliveryLabel ? ` Frame and ${deliveryLabel} are separate.` : " Frame price is separate."}
          </p>
        </div>
      </div>

      <div className="bg-gradient-to-br from-amber-50/50 to-white rounded-2xl border border-amber-200/60 p-6 sm:p-8 space-y-5">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Calculated Lens Quote
          </span>
          <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200">
            <ShieldCheck className="w-3.5 h-3.5" />
            For entered values
          </div>
        </div>

        <div className="space-y-2.5 text-sm">
          <div className="flex justify-between items-center py-2 border-b border-slate-100 border-dashed gap-3">
            <div>
              <span className="font-semibold text-slate-700">{selectedPackage.name}</span>
              <span className="text-xs text-slate-400 ml-2 font-medium">
                ({selectedPackage.coating})
              </span>
            </div>
            <span className="text-xs text-slate-500 font-bold bg-slate-100 px-2 py-0.5 rounded-md shrink-0">
              Pair of Lenses
            </span>
          </div>

          {isProgressive ? (
            <div className="flex justify-between items-center py-2 border-b border-slate-100 border-dashed gap-3 flex-wrap">
              <div>
                <span className="font-semibold text-slate-700">
                  PROGRESSIVE (TWO IN 1 NEAR AND FAR)
                </span>
                <span className="text-xs text-amber-800 ml-2 font-bold bg-amber-50 px-1.5 py-0.5 rounded">
                  Reading +{effectiveAdd.toFixed(2)}
                </span>
              </div>
              {startingPrice !== null && (
                <span className="text-xs text-amber-800 font-semibold bg-amber-50 px-2 py-0.5 rounded border border-amber-200/60">
                  Far + Near Included (from {formatPrice(startingPrice)})
                </span>
              )}
            </div>
          ) : (
            <div className="flex justify-between items-center py-2 border-b border-slate-100 border-dashed gap-3 flex-wrap">
              <span className="font-semibold text-slate-700">
                STANDARD VISION LENS (EVERYDAY SINGLE WEAR)
              </span>
              {startingPrice !== null && (
                <span className="text-xs text-emerald-700 font-bold bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200/60">
                  From {formatPrice(startingPrice)}
                </span>
              )}
            </div>
          )}

          {priced?.asymmetric && (
            <>
              <div className="flex justify-between items-center py-1.5 text-xs">
                <span className="font-medium text-slate-600">Right Lens — customized power</span>
                <span className="font-mono font-bold text-slate-800">
                  {formatPrice(priced.rightEye)}
                </span>
              </div>
              <div className="flex justify-between items-center py-1.5 text-xs border-b border-slate-100 border-dashed">
                <span className="font-medium text-slate-600">Left Lens — customized power</span>
                <span className="font-mono font-bold text-slate-800">
                  {formatPrice(priced.leftEye)}
                </span>
              </div>
            </>
          )}

          {priced && !priced.asymmetric && (
            <p className="text-xs text-slate-500 font-medium">
              Both left and right lenses included
            </p>
          )}

          {quote.quoteNote && (
            <p
              role="status"
              className="rounded-xl bg-amber-50 border border-amber-200/70 px-4 py-3 text-xs leading-relaxed text-amber-900"
            >
              {quote.rate.status === "quote" && (
                <strong className="block mb-1">Special lab rate</strong>
              )}
              {quote.quoteNote}
              {quote.rate.status === "quote" &&
                quote.rate.ultraThinPairPrice !== null &&
                !isUltraThinPackage && (
                  <span className="block mt-2">
                    Ultra Thin Slim Lenses have a fixed price for these numbers:{" "}
                    {formatPrice(quote.rate.ultraThinPairPrice)}.
                  </span>
                )}
            </p>
          )}
        </div>

        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3 pt-3 border-t border-slate-200">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500 block mb-0.5">
              Total Lens Price
            </span>
            <span className="text-4xl font-bold text-[var(--lensos-accent)] tracking-tight tabular-nums">
              {priced
                ? formatPrice(priced.pairPrice)
                : quote.rate.status === "quote"
                  ? "Price on quote"
                  : "Not available"}
            </span>
            <span className="text-xs text-slate-500 block mt-1 font-normal">
              {deliveryLabel
                ? `Frame price and ${deliveryLabel} are additional.`
                : "Frame price is additional."}
            </span>
          </div>
          <div className="sm:text-right">
            <div className="text-[10px] font-bold text-amber-900 bg-amber-100 border border-amber-200/70 px-3 py-1.5 rounded-xl inline-block">
              {tenant.branding.supportNote}
            </div>
          </div>
        </div>

        {tenant.cta?.href && (
          <div className="pt-2">
            <Link
              href={tenant.cta.href}
              className="inline-flex items-center gap-2 px-7 py-3.5 rounded-xl bg-[var(--lensos-accent)] text-white hover:bg-[var(--lensos-accent-hover)] font-bold shadow-sm transition-all text-sm"
            >
              {tenant.cta.label}
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}

export default Step4QuoteSummary;

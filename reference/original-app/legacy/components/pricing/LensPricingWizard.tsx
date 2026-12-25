"use client";

import { useState, useMemo, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  Tag, Calculator, Eye, AlertCircle, ArrowRight, ShieldCheck,
  Sparkles, Check, BookOpen, ChevronRight, Unlink, Link2, Info, RefreshCw,
} from "lucide-react";
import { rateLensPair, lensRateMessage, type LensRatePackageId } from "~/lib/lens-rates";
import { formatPrice, cn } from "@/lib/utils";
import { configuratorPricing } from "~/lib/configurator-pricing";
import { useLensPricing, LensPricingTier } from "@/hooks/useLensPricing";
import Step1VisionType, { VisionType } from "@/components/pricing/Step1VisionType";
import Step2LensPackages from "@/components/pricing/Step2LensPackages";
import Step3Prescription, {
  EyeRx,
  ScannedRxPayload,
  SPH_ALL,
  CYL_ALL,
  AXIS_OPTIONS,
  formatDiopter,
} from "@/components/pricing/Step3Prescription";

interface WizardState {
  visionType: VisionType;
  age: string;
  selectedLensId: string;
  od: EyeRx;
  os: EyeRx;
  odAdd: string;
  osAdd: string;
  addLinked: boolean;
  noRxFallback: boolean;
}

function parsePow(v: string): number {
  const n = parseFloat(v);
  return isNaN(n) ? 0 : n;
}

function StepBadge({ step, label }: { step: number; label: string }) {
  return (
    <div className="flex items-center gap-2 text-xs font-semibold text-amber-600">
      <span className="w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold bg-amber-500 text-slate-950 border border-amber-500 shadow-xs">
        {step}
      </span>
      <span className="hidden sm:block">{label}</span>
    </div>
  );
}

export function LensPricingWizard() {
  const { packages, basePrices, refresh, isLoading } = useLensPricing();

  const [state, setState] = useState<WizardState>({
    visionType: "single_vision",
    age: "",
    selectedLensId: "sv-156-bluecut",
    od: { sph: "0.00", cyl: "0.00", axis: "90" },
    os: { sph: "0.00", cyl: "0.00", axis: "90" },
    odAdd: "+1.50",
    osAdd: "+1.50",
    addLinked: true,
    noRxFallback: false,
  });

  const set = useCallback(<K extends keyof WizardState>(k: K, v: WizardState[K]) => {
    setState((p) => ({ ...p, [k]: v }));
  }, []);

  const setEye = useCallback((eye: "od" | "os", field: keyof EyeRx, v: string) => {
    setState((p) => ({ ...p, [eye]: { ...p[eye], [field]: v } }));
  }, []);

  const setAdd = useCallback((which: "od" | "os", v: string) => {
    setState((p) => p.addLinked ? { ...p, odAdd: v, osAdd: v } : { ...p, [`${which}Add`]: v });
  }, []);

  const handleApplyScannedPrescription = useCallback((data: ScannedRxPayload) => {
    setState((prev) => {
      const nextOd = { ...prev.od };
      const nextOs = { ...prev.os };
      let nextOdAdd = prev.odAdd;
      let nextOsAdd = prev.osAdd;
      let nextVisionType = prev.visionType;

      if (data.od?.sph && SPH_ALL.includes(data.od.sph)) nextOd.sph = data.od.sph;
      else if (data.od?.sph) nextOd.sph = formatDiopter(data.od.sph);

      if (data.od?.cyl && CYL_ALL.includes(data.od.cyl)) nextOd.cyl = data.od.cyl;
      else if (data.od?.cyl) nextOd.cyl = formatDiopter(data.od.cyl);

      if (data.od?.axis && AXIS_OPTIONS.includes(data.od.axis)) nextOd.axis = data.od.axis;

      if (data.os?.sph && SPH_ALL.includes(data.os.sph)) nextOs.sph = data.os.sph;
      else if (data.os?.sph) nextOs.sph = formatDiopter(data.os.sph);

      if (data.os?.cyl && CYL_ALL.includes(data.os.cyl)) nextOs.cyl = data.os.cyl;
      else if (data.os?.cyl) nextOs.cyl = formatDiopter(data.os.cyl);

      if (data.os?.axis && AXIS_OPTIONS.includes(data.os.axis)) nextOs.axis = data.os.axis;

      if (data.add) {
        nextOdAdd = data.add;
        nextOsAdd = data.add;
        nextVisionType = "progressive";
      }

      return {
        ...prev,
        od: nextOd,
        os: nextOs,
        odAdd: nextOdAdd,
        osAdd: nextOsAdd,
        visionType: nextVisionType,
        noRxFallback: false,
      };
    });
  }, []);


  const isProgressive = state.visionType === "progressive";
  const parsedAge = parseInt(state.age || "0", 10);
  const showAgeAdvisory = parsedAge >= 40 && !isProgressive;


  const effOd = state.noRxFallback ? { sph: "+0.00", cyl: "+0.00", axis: "90" } : state.od;
  const effOs = state.noRxFallback ? { sph: "+0.00", cyl: "+0.00", axis: "90" } : state.os;
  const effOdAdd = state.noRxFallback ? "+1.50" : state.odAdd;
  const effOsAdd = state.noRxFallback ? "+1.50" : state.osAdd;

  const parsedOdAdd = parsePow(effOdAdd);
  const parsedOsAdd = parsePow(effOsAdd);
  const effectiveAdd = state.addLinked ? parsedOdAdd : (parsedOdAdd + parsedOsAdd) / 2;

  const parsedOdSph = parsePow(effOd.sph);
  const parsedOdCyl = parsePow(effOd.cyl);
  const parsedOsSph = parsePow(effOs.sph);
  const parsedOsCyl = parsePow(effOs.cyl);

  const selectedPkg = useMemo(
    () => packages.find((p) => p.id === state.selectedLensId) ?? packages[1] ?? packages[0],
    [packages, state.selectedLensId]
  );

  // Step 4: the lab rate sheet price for these numbers (the same price the ordering flow charges).
  const result = useMemo(
    () => rateLensPair(
      state.selectedLensId as LensRatePackageId,
      isProgressive ? "progressive" : "single_vision",
      { sph: parsedOdSph, cyl: parsedOdCyl },
      { sph: parsedOsSph, cyl: parsedOsCyl },
    ),
    [isProgressive, state.selectedLensId, parsedOdSph, parsedOdCyl, parsedOsSph, parsedOsCyl]
  );
  const pricing = configuratorPricing(result, selectedPkg, isProgressive);
  const rateNote = lensRateMessage(result, state.selectedLensId as LensRatePackageId);
  const priced = result.status === "priced" ? result : null;

  const ctaHref = useMemo(() => {
    const p = new URLSearchParams({ visionType: state.visionType });
    if (isProgressive) p.set("add", effectiveAdd.toFixed(2));
    if (state.selectedLensId) p.set("lens", state.selectedLensId);
    return `/eyeglasses?${p.toString()}`;
  }, [state.visionType, state.selectedLensId, isProgressive, effectiveAdd]);

  return (
    <div className="min-h-screen bg-gradient-to-b from-amber-50/30 via-white to-neutral-50/50 py-12 sm:py-16 text-neutral-900 font-sans">
      <div className="max-w-[1100px] mx-auto px-4 sm:px-6 lg:px-8 space-y-10">

        {/* Page Header */}
        <div className="text-center space-y-4 max-w-3xl mx-auto border-b border-neutral-200/60 pb-8">
          <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-neutral-900">
            Lens Guide & Price Calculator
          </h1>
          <p className="text-sm text-neutral-500 leading-relaxed max-w-2xl mx-auto font-normal">
            Compare lens packages and calculate the price for the values you enter. Frame prices are separate; PKR 250 delivery is added to your order. This calculator does not choose a prescription for you.
          </p>
          {isProgressive && (
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-700 text-xs font-semibold shadow-xs">
              <Sparkles className="w-4 h-4 text-amber-600 animate-pulse" />
              <span>All-in-One (Near &amp; Far) Mode Active</span>
            </div>
          )}
        </div>

        {/* Step Navigator */}
        <div className="flex items-center justify-center gap-2 sm:gap-4 overflow-x-auto pb-1">
          <StepBadge step={1} label="1. Glasses Type" />
          <ChevronRight className="w-4 h-4 text-neutral-300 flex-shrink-0" />
          <StepBadge step={2} label="2. Lens Choice" />
          <ChevronRight className="w-4 h-4 text-neutral-300 flex-shrink-0" />
          <StepBadge step={3} label="3. Eye Numbers" />
          <ChevronRight className="w-4 h-4 text-neutral-300 flex-shrink-0" />
          <StepBadge step={4} label="4. Lens Price" />
        </div>

        {/* Main Card */}
        <div className="bg-white border border-neutral-200/80 rounded-2xl shadow-sm overflow-hidden">

          {/* STEP 1: Glasses Type */}
          <Step1VisionType
            visionType={state.visionType}
            onChangeVisionType={(v) => set("visionType", v)}
            age={state.age}
            onChangeAge={(a) => set("age", a)}
          />

          {/* STEP 2: Choose Your Lens */}
          <Step2LensPackages
            packages={packages}
            selectedLensId={state.selectedLensId}
            onSelectLensId={(id) => set("selectedLensId", id)}
            isProgressive={isProgressive}
            onRefresh={refresh}
            isLoading={isLoading}
          />

          {/* STEP 3: Eye Numbers + Conditional ADD */}
          <Step3Prescription
            od={state.od}
            os={state.os}
            odAdd={state.odAdd}
            osAdd={state.osAdd}
            addLinked={state.addLinked}
            noRxFallback={state.noRxFallback}
            isProgressive={isProgressive}
            effectiveAdd={effectiveAdd}
            onSetEye={setEye}
            onSetAdd={setAdd}
            onToggleAddLinked={() => set("addLinked", !state.addLinked)}
            onToggleNoRxFallback={() => set("noRxFallback", !state.noRxFallback)}
            onApplyScannedPrescription={handleApplyScannedPrescription}
          />

          {/* STEP 4: Total Price */}
          <div className="p-6 sm:p-8">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-9 h-9 rounded-xl bg-amber-500/10 flex items-center justify-center border border-amber-500/20 flex-shrink-0">
                <ShieldCheck className="w-4.5 h-4.5 text-amber-600" />
              </div>
              <div>
                <h2 className="text-base font-bold text-neutral-900 tracking-tight">Step 4 — Calculated Lens Price</h2>
                <p className="text-xs text-neutral-500 font-normal mt-0.5">Lens-pair price for the selected package and prescription values. Frame and delivery are separate.</p>
              </div>
            </div>

            {(
              <div className="bg-gradient-to-br from-amber-50/50 to-white rounded-2xl border border-amber-200/60 p-6 sm:p-8 space-y-5">
                <div className="flex items-center justify-between flex-wrap gap-3">
                  <span className="text-xs font-bold uppercase tracking-wider text-neutral-500">
                    Estimated Lens Price
                  </span>
                  <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    For entered values
                  </div>
                </div>

                <div className="space-y-2.5 text-sm">
                  <div className="flex justify-between items-center py-2 border-b border-neutral-100 border-dashed">
                    <div>
                      <span className="font-semibold text-neutral-700">{selectedPkg.cleanName || selectedPkg.name}</span>
                      <span className="text-xs text-neutral-400 ml-2 font-medium">({selectedPkg.coating})</span>
                    </div>
                    <span className="text-xs text-neutral-500 font-bold bg-neutral-100 px-2 py-0.5 rounded-md">
                      Pair of Lenses
                    </span>
                  </div>

                  {isProgressive ? (
                    <div className="flex justify-between items-center py-2 border-b border-neutral-100 border-dashed">
                      <div>
                        <span className="font-semibold text-neutral-700">PROGRESSIVE (TWO IN 1 NEAR AND FAR)</span>
                        <span className="text-xs text-amber-700 ml-2 font-bold bg-amber-50 px-1.5 py-0.5 rounded">
                          Reading +{effectiveAdd.toFixed(2)}
                        </span>
                      </div>
                      <span className="text-xs text-amber-700 font-semibold bg-amber-50 px-2 py-0.5 rounded border border-amber-200/60">
                        Far + Near Included (from Rs. {selectedPkg.presbyopiaBasePrice.toLocaleString()})
                      </span>
                    </div>
                  ) : (
                    <div className="flex justify-between items-center py-2 border-b border-neutral-100 border-dashed">
                      <span className="font-semibold text-neutral-700">STANDARD VISION LENS (EVERYDAY SINGLE WEAR)</span>
                      <span className="text-xs text-emerald-700 font-bold bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200/60">
                        From Rs. {selectedPkg.standardBasePrice.toLocaleString()}
                      </span>
                    </div>
                  )}

                  {priced?.asymmetric && (

                    <>
                      <div className="flex justify-between items-center py-1.5 text-xs">
                        <span className="font-medium text-neutral-600">Right Lens — customized power</span>
                        <span className="font-mono font-bold text-neutral-800">{formatPrice(priced.rightEye)}</span>
                      </div>
                      <div className="flex justify-between items-center py-1.5 text-xs border-b border-neutral-100 border-dashed">
                        <span className="font-medium text-neutral-600">Left Lens — customized power</span>
                        <span className="font-mono font-bold text-neutral-800">{formatPrice(priced.leftEye)}</span>
                      </div>
                    </>
                  )}
                  {priced && !priced.asymmetric && (
                    <p className="text-xs text-neutral-500 font-medium">Both left and right lenses included</p>
                  )}
                  {rateNote && (
                    <p role="status" className="rounded-xl bg-amber-50 border border-amber-200/70 px-4 py-3 text-xs leading-relaxed text-amber-900">
                      {result.status === "quote" && <strong className="block mb-1">Special lab rate</strong>}
                      {rateNote}
                      {result.status === "quote" && result.ultraThinPairPrice !== null && state.selectedLensId !== "sv-167-shmc" && (
                        <span className="block mt-2">Ultra Thin Slim Lenses have a fixed price for these numbers: {formatPrice(result.ultraThinPairPrice)}.</span>
                      )}
                    </p>
                  )}
                </div>

                <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3 pt-3 border-t border-neutral-200">
                  <div>
                    <span className="text-xs font-bold uppercase tracking-wider text-neutral-500 block mb-0.5">Total Lens Price</span>
                    <span className="text-4xl font-bold text-amber-600 tracking-tight">{priced ? formatPrice(pricing.lensFinalPrice) : result.status === "quote" ? "Price on quote" : "Not available"}</span>
                    <span className="text-xs text-neutral-400 block mt-1 font-normal">Frame price and PKR 250 delivery are additional.</span>
                  </div>
                  <div className="text-right">
                    <div className="text-[10px] font-bold text-amber-800 bg-amber-100 border border-amber-200/70 px-3 py-1.5 rounded-xl inline-block">
                      Customer support confirms order and payment arrangements
                    </div>
                  </div>
                </div>

                <div className="pt-2">
                  <Link href={ctaHref}
                    className="inline-flex items-center gap-2 px-7 py-3.5 rounded-xl bg-[#E8650A] text-[#16181D] hover:bg-[#B4500A] font-bold shadow-sm transition-all hover:shadow-md hover:scale-[1.01] text-sm">
                    Choose Your Frame
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                  <p className="text-[10px] text-neutral-400 mt-2 font-normal">
                    Choose and confirm your lens package and prescription again with your frame.
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>



      </div>
    </div>
  );
}

export default LensPricingWizard;

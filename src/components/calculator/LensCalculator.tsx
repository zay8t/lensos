"use client";

import { useState, useMemo, useCallback, type CSSProperties } from "react";
import { Sparkles, ChevronRight } from "lucide-react";
import { resolvePackagesWithRates } from "@/core/packages/catalog";
import { buildLensQuote } from "@/core/pricing/engine";
import { formatCurrency } from "@/core/pricing/currency";
import {
  SPH_ALL,
  CYL_ALL,
  AXIS_OPTIONS,
  formatDiopter,
  parseDiopter,
} from "@/core/prescription/options";
import type { EyeRx, ScannedRxPayload, VisionType } from "@/core/prescription/types";
import type { TenantConfig } from "@/core/tenant/types";
import Step1VisionType from "./Step1VisionType";
import Step2LensPackages from "./Step2LensPackages";
import Step3Prescription from "./Step3Prescription";
import Step4QuoteSummary from "./Step4QuoteSummary";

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

function StepBadge({ step, label }: { step: number; label: string }) {
  return (
    <div className="flex items-center gap-2 text-xs font-semibold text-[var(--lensos-accent)]">
      <span className="w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold bg-[var(--lensos-accent)] text-white shadow-xs">
        {step}
      </span>
      <span className="hidden sm:block">{label}</span>
    </div>
  );
}

export interface LensCalculatorProps {
  tenant: TenantConfig;
  /** Removes full-viewport height and outer page padding when rendered inside an iframe widget. */
  embedded?: boolean;
}

/**
 * Standalone, tenant-configurable LensOS calculator.
 * All pricing logic lives strictly in `src/core/pricing` and receives the tenant's rate sheet.
 */
export function LensCalculator({ tenant, embedded = false }: LensCalculatorProps) {
  const packages = useMemo(
    () => resolvePackagesWithRates(tenant.packages, tenant.rateSheet),
    [tenant.packages, tenant.rateSheet],
  );

  const [state, setState] = useState<WizardState>({
    visionType: "single_vision",
    age: "",
    selectedLensId: tenant.defaultPackageId,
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
    setState((p) => (p.addLinked ? { ...p, odAdd: v, osAdd: v } : { ...p, [`${which}Add`]: v }));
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

  const effOd = state.noRxFallback ? { sph: "+0.00", cyl: "+0.00", axis: "90" } : state.od;
  const effOs = state.noRxFallback ? { sph: "+0.00", cyl: "+0.00", axis: "90" } : state.os;
  const effOdAdd = state.noRxFallback ? "+1.50" : state.odAdd;
  const effOsAdd = state.noRxFallback ? "+1.50" : state.osAdd;

  const parsedOdAdd = parseDiopter(effOdAdd);
  const parsedOsAdd = parseDiopter(effOsAdd);
  const effectiveAdd = state.addLinked ? parsedOdAdd : (parsedOdAdd + parsedOsAdd) / 2;

  const selectedPackage = useMemo(
    () => packages.find((p) => p.id === state.selectedLensId) ?? packages[0],
    [packages, state.selectedLensId],
  );

  const quote = useMemo(
    () =>
      buildLensQuote({
        rateSheet: tenant.rateSheet,
        packageId: selectedPackage.id,
        packageName: selectedPackage.name,
        coatingDescription: selectedPackage.quoteCoatingLabel,
        vision: state.visionType,
        right: { sph: parseDiopter(effOd.sph), cyl: parseDiopter(effOd.cyl) },
        left: { sph: parseDiopter(effOs.sph), cyl: parseDiopter(effOs.cyl) },
        currency: tenant.currency,
        deliveryFee: tenant.delivery.fee,
      }),
    [
      tenant.rateSheet,
      tenant.currency,
      tenant.delivery.fee,
      selectedPackage,
      state.visionType,
      effOd.sph,
      effOd.cyl,
      effOs.sph,
      effOs.cyl,
    ],
  );

  const themeVars = {
    "--lensos-accent": tenant.branding.accentColor,
    "--lensos-accent-hover": tenant.branding.accentHoverColor,
  } as CSSProperties;

  const deliverySentence =
    tenant.delivery.fee !== null
      ? ` Frame prices are separate; ${formatCurrency(tenant.delivery.fee, {
          currency: tenant.currency,
          locale: tenant.locale,
          roundWhole: tenant.roundWholePrices,
        })} ${tenant.delivery.label ?? "delivery"} is added to your order.`
      : " Frame prices are separate.";

  return (
    <div
      style={themeVars}
      className={
        embedded
          ? "w-full bg-white py-4 px-2 sm:px-4 text-slate-900 font-sans"
          : "min-h-screen bg-gradient-to-b from-amber-50/30 via-white to-slate-50/60 py-10 sm:py-14 text-slate-900 font-sans"
      }
    >
      <div className={embedded ? "w-full max-w-[1100px] mx-auto space-y-6" : "max-w-[1100px] mx-auto px-4 sm:px-6 lg:px-8 space-y-8"}>
        <header className={embedded ? "text-center space-y-2.5 max-w-3xl mx-auto pb-5 border-b border-slate-200/70" : "text-center space-y-3 max-w-3xl mx-auto border-b border-slate-200/70 pb-7"}>
          <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-slate-500">
            {tenant.branding.businessName}
            <span className="text-slate-300">•</span>
            <span>{tenant.currency}</span>
          </div>
          <h1 className={embedded ? "text-2xl sm:text-3xl font-bold tracking-tight text-slate-900" : "text-3xl sm:text-5xl font-bold tracking-tight text-slate-900"}>
            {tenant.branding.headline}
          </h1>
          <p className="text-sm text-slate-500 leading-relaxed max-w-2xl mx-auto font-normal">
            Compare lens packages and calculate the price for the values you enter.
            {deliverySentence} This calculator does not choose a prescription for you.
          </p>
          {isProgressive && (
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-800 text-xs font-semibold shadow-xs">
              <Sparkles className="w-4 h-4 text-[var(--lensos-accent)]" />
              <span>All-in-One (Near &amp; Far) Mode Active</span>
            </div>
          )}
        </header>

        <nav
          aria-label="Calculator steps"
          className="flex items-center justify-center gap-2 sm:gap-4 overflow-x-auto pb-1"
        >
          <StepBadge step={1} label="Glasses Type" />
          <ChevronRight className="w-4 h-4 text-slate-300 flex-shrink-0" />
          <StepBadge step={2} label="Lens Choice" />
          <ChevronRight className="w-4 h-4 text-slate-300 flex-shrink-0" />
          <StepBadge step={3} label="Eye Numbers" />
          <ChevronRight className="w-4 h-4 text-slate-300 flex-shrink-0" />
          <StepBadge step={4} label="Lens Price" />
        </nav>

        <main className="bg-white border border-slate-200/80 rounded-2xl shadow-sm overflow-hidden">
          <Step1VisionType
            visionType={state.visionType}
            onChangeVisionType={(v) => set("visionType", v)}
            age={state.age}
            onChangeAge={(a) => set("age", a)}
          />

          <Step2LensPackages
            packages={packages}
            selectedLensId={state.selectedLensId}
            onSelectLensId={(id) => set("selectedLensId", id)}
            isProgressive={isProgressive}
            currency={tenant.currency}
            locale={tenant.locale}
            roundWholePrices={tenant.roundWholePrices}
          />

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
            onApplyScannedPrescription={handleApplyScannedPrescription}
          />

          <Step4QuoteSummary
            tenant={tenant}
            selectedPackage={selectedPackage}
            quote={quote}
            isProgressive={isProgressive}
            effectiveAdd={effectiveAdd}
          />
        </main>
      </div>
    </div>
  );
}

export default LensCalculator;

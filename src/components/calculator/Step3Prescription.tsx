"use client";

import { useState } from "react";
import { Calculator, Eye, Sparkles, Info, Link2, Unlink, Scan } from "lucide-react";
import {
  SPH_ALL,
  CYL_ALL,
  ADD_OPTIONS,
  AXIS_OPTIONS,
  formatDiopter,
  getDiopterSign,
  toggleDiopterSign,
} from "@/core/prescription/options";
import type { EyeRx, ScannedRxPayload } from "@/core/prescription/types";
import { cn } from "@/lib/utils";
import Button from "@/components/ui/Button";
import PrescriptionScanDialog from "@/components/scanner/PrescriptionScanDialog";
import type { ScannedPrescription } from "@/lib/optical/rxTextParser";

export interface Step3PrescriptionProps {
  od: EyeRx;
  os: EyeRx;
  odAdd: string;
  osAdd: string;
  addLinked: boolean;
  noRxFallback: boolean;
  isProgressive: boolean;
  effectiveAdd: number;
  onSetEye: (eye: "od" | "os", field: keyof EyeRx, value: string) => void;
  onSetAdd: (which: "od" | "os", value: string) => void;
  onToggleAddLinked: () => void;
  onApplyScannedPrescription?: (data: ScannedRxPayload) => void;
}

interface PrescriptionInputGroupProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: readonly string[];
  isAxis?: boolean;
  disabled?: boolean;
}

function PrescriptionInputGroup({
  id,
  label,
  value,
  onChange,
  options,
  isAxis = false,
  disabled = false,
}: PrescriptionInputGroupProps) {
  const sign = getDiopterSign(value);

  return (
    <div className={cn("space-y-2", disabled && "opacity-40 pointer-events-none")}>
      <div className="flex items-center justify-between min-h-[32px] gap-1">
        <label
          htmlFor={id}
          className="block text-xs font-semibold text-slate-700 tracking-wide uppercase truncate"
        >
          {label}
        </label>
        {!isAxis && (
          <div className="inline-flex rounded-xl p-0.5 sm:p-1 bg-slate-100 border border-slate-200/60 text-xs shadow-2xs shrink-0">
            {(["+", "-"] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => onChange(toggleDiopterSign(value, s))}
                aria-label={`Set ${label} sign to ${s === "+" ? "plus" : "minus"}`}
                className={cn(
                  "px-2.5 sm:px-3 py-1 rounded-lg font-bold text-xs transition-all cursor-pointer",
                  sign === s
                    ? "bg-[var(--lensos-accent)] text-white shadow-xs"
                    : "text-slate-500 hover:text-slate-900 font-medium",
                )}
              >
                {s}
              </button>
            ))}
          </div>
        )}
      </div>
      <select
        id={id}
        value={isAxis ? value : formatDiopter(value)}
        onChange={(e) => onChange(e.target.value)}
        className="w-full bg-slate-50/50 border border-slate-200 focus:border-[var(--lensos-accent)] focus:ring-2 focus:ring-amber-500/20 focus:bg-white rounded-xl px-3.5 sm:px-4 py-2.5 sm:py-3 text-slate-900 text-sm font-mono font-bold transition-all outline-none"
      >
        {isAxis ? (
          options.map((o) => (
            <option key={o} value={o}>
              {o}&deg;
            </option>
          ))
        ) : (
          <>
            <optgroup label="Minus (-) Diopters">
              {options
                .filter((o) => o.startsWith("-"))
                .map((o) => (
                  <option key={o} value={o}>
                    {o}
                  </option>
                ))}
            </optgroup>
            <optgroup label="Plano / Zero">
              <option value="+0.00">0.00 (Plano)</option>
            </optgroup>
            <optgroup label="Plus (+) Diopters">
              {options
                .filter((o) => o.startsWith("+") && o !== "+0.00")
                .map((o) => (
                  <option key={o} value={o}>
                    {o}
                  </option>
                ))}
            </optgroup>
          </>
        )}
      </select>
    </div>
  );
}

export function Step3Prescription({
  od,
  os,
  odAdd,
  osAdd,
  addLinked,
  noRxFallback,
  isProgressive,
  effectiveAdd,
  onSetEye,
  onSetAdd,
  onToggleAddLinked,
  onApplyScannedPrescription,
}: Step3PrescriptionProps) {
  const [scanOpen, setScanOpen] = useState(false);
  const [scanNote, setScanNote] = useState("");
  const [scanHighlighted, setScanHighlighted] = useState(false);

  const applyDeviceScan = (scan: ScannedPrescription) => {
    const eye = (value: ScannedPrescription["od"]) => ({
      sph: value.sph ?? undefined,
      cyl: value.cyl ?? undefined,
      axis: value.axis ?? undefined,
    });
    onApplyScannedPrescription?.({
      od: eye(scan.od),
      os: eye(scan.os),
      add: scan.add,
      pd: scan.pd,
    });
    setScanNote(
      "Numbers from your photo are filled in below. Check each one against your slip; the price updates as you change them.",
    );
    setScanHighlighted(true);
    setTimeout(() => setScanHighlighted(false), 2500);
  };

  return (
    <div className="p-6 sm:p-8 border-b border-slate-100">
      <div className="flex items-center justify-between mb-6 flex-wrap gap-4">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-amber-500/10 flex items-center justify-center border border-amber-500/20 flex-shrink-0">
            <Calculator className="w-4.5 h-4.5 text-[var(--lensos-accent)]" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900 tracking-tight">
              Step 3 — Enter Your Eye Numbers
            </h2>
            <p className="text-xs text-slate-500 font-normal mt-0.5">
              Enter values from your prescription to explore lens prices. Initial values are
              examples, not a confirmed prescription.
              {isProgressive ? " Reading number (ADD) required for all-in-one lenses." : ""}
            </p>
          </div>
        </div>
      </div>

      {/* On-device OCR slip scanner */}
      <div className="mb-6 flex flex-col gap-3 rounded-2xl bg-slate-100/80 border border-slate-200/70 p-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-slate-700 leading-relaxed">
          Have a printed slip? Scan it to fill in the numbers. The photo is read locally on your
          device and is never uploaded.
        </p>
        <Button variant="secondary" onClick={() => setScanOpen(true)} className="shrink-0">
          <Scan aria-hidden="true" className="w-4 h-4 text-[var(--lensos-accent)]" />
          Scan my slip
        </Button>
      </div>

      {scanNote && (
        <p role="status" className="mb-6 rounded-xl bg-amber-50 border border-amber-200/70 p-3 text-sm text-amber-900">
          {scanNote}
        </p>
      )}

      <PrescriptionScanDialog
        open={scanOpen}
        onClose={() => setScanOpen(false)}
        onApply={applyDeviceScan}
        progressive={isProgressive}
        switchesToProgressive
      />

      {noRxFallback && (
        <div className="mb-5 p-3.5 rounded-xl bg-amber-50/70 border border-amber-200/60 text-xs text-amber-900 flex items-start gap-2 font-medium">
          <Info className="w-4 h-4 text-[var(--lensos-accent)] flex-shrink-0 mt-0.5" />
          <span>
            <strong>Using estimated numbers:</strong>{" "}
            {isProgressive
              ? "Standard baseline applied with entry reading addition (+1.50)."
              : "Standard baseline applied (zero power)."}
          </span>
        </div>
      )}

      {isProgressive && (
        <div className="mb-5 p-4 rounded-xl bg-amber-50/50 border border-amber-200/60 text-xs text-amber-900 font-medium">
          <strong>Pupillary Distance (PD):</strong> Use the PD measurement supplied by your
          optician. Confirm before ordering if missing or unclear.
        </div>
      )}

      {/* OD & OS inputs */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div
          className={cn(
            "p-5 rounded-2xl border transition-all duration-500 space-y-4",
            scanHighlighted
              ? "border-emerald-400 ring-2 ring-emerald-500/50 bg-emerald-50/40"
              : "border-slate-200/80 bg-slate-50/30",
            noRxFallback && "opacity-50",
          )}
        >
          <div className="flex items-center justify-between border-b border-slate-200/60 pb-3">
            <div className="flex items-center gap-2">
              <Eye className="w-4 h-4 text-[var(--lensos-accent)]" />
              <span className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                Right Eye (OD)
              </span>
            </div>
            {scanHighlighted && (
              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full">
                <Sparkles className="w-3 h-3 text-emerald-600" /> Scanned
              </span>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
            <PrescriptionInputGroup
              id="od-sph"
              label="POWER (SPH)"
              value={od.sph}
              onChange={(v) => onSetEye("od", "sph", v)}
              options={SPH_ALL}
              disabled={noRxFallback}
            />
            <PrescriptionInputGroup
              id="od-cyl"
              label="CYLINDER (CYL)"
              value={od.cyl}
              onChange={(v) => onSetEye("od", "cyl", v)}
              options={CYL_ALL}
              disabled={noRxFallback}
            />
          </div>
          <PrescriptionInputGroup
            id="od-axis"
            label="AXIS"
            value={od.axis}
            onChange={(v) => onSetEye("od", "axis", v)}
            options={AXIS_OPTIONS}
            isAxis
            disabled={noRxFallback}
          />
        </div>

        <div
          className={cn(
            "p-5 rounded-2xl border transition-all duration-500 space-y-4",
            scanHighlighted
              ? "border-emerald-400 ring-2 ring-emerald-500/50 bg-emerald-50/40"
              : "border-slate-200/80 bg-slate-50/30",
            noRxFallback && "opacity-50",
          )}
        >
          <div className="flex items-center justify-between border-b border-slate-200/60 pb-3">
            <div className="flex items-center gap-2">
              <Eye className="w-4 h-4 text-[var(--lensos-accent)]" />
              <span className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                Left Eye (OS)
              </span>
            </div>
            {scanHighlighted && (
              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full">
                <Sparkles className="w-3 h-3 text-emerald-600" /> Scanned
              </span>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
            <PrescriptionInputGroup
              id="os-sph"
              label="POWER (SPH)"
              value={os.sph}
              onChange={(v) => onSetEye("os", "sph", v)}
              options={SPH_ALL}
              disabled={noRxFallback}
            />
            <PrescriptionInputGroup
              id="os-cyl"
              label="CYLINDER (CYL)"
              value={os.cyl}
              onChange={(v) => onSetEye("os", "cyl", v)}
              options={CYL_ALL}
              disabled={noRxFallback}
            />
          </div>
          <PrescriptionInputGroup
            id="os-axis"
            label="AXIS"
            value={os.axis}
            onChange={(v) => onSetEye("os", "axis", v)}
            options={AXIS_OPTIONS}
            isAxis
            disabled={noRxFallback}
          />
        </div>
      </div>

      {/* Progressive ADD */}
      {isProgressive && (
        <div
          className={cn(
            "mt-6 p-5 rounded-2xl border-2 border-amber-400/40 bg-amber-50/30 space-y-4 transition-all duration-500",
            scanHighlighted && "border-emerald-400 ring-2 ring-emerald-500/50 bg-emerald-50/40",
          )}
        >
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[var(--lensos-accent)]" />
              <span className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                Reading Number (ADD) — Progressive Only
              </span>
            </div>
            <button
              type="button"
              onClick={onToggleAddLinked}
              className={cn(
                "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-[11px] font-bold transition-all cursor-pointer",
                addLinked
                  ? "bg-emerald-50 border-emerald-300/70 text-emerald-700"
                  : "bg-white border-slate-200 text-slate-600 hover:border-slate-300",
              )}
            >
              {addLinked ? (
                <>
                  <Link2 className="w-3.5 h-3.5" /> Both Eyes Same
                </>
              ) : (
                <>
                  <Unlink className="w-3.5 h-3.5" /> Set Separately
                </>
              )}
            </button>
          </div>
          <p className="text-[11px] text-amber-800/80 font-normal leading-relaxed">
            Reading addition (+0.75 to +3.50). Usually the same for both eyes. Toggle{" "}
            <strong>Set Separately</strong> to adjust each eye independently if needed.
          </p>
          <div
            className={cn(
              "grid gap-4",
              addLinked ? "grid-cols-1 max-w-xs" : "grid-cols-1 sm:grid-cols-2",
            )}
          >
            <div className="space-y-2">
              <label
                htmlFor="od-add"
                className="block text-xs font-semibold text-slate-700 tracking-wide uppercase"
              >
                {addLinked ? "Reading Number (ADD)" : "Right Eye — Reading Number"}
              </label>
              <select
                id="od-add"
                value={noRxFallback ? "+1.50" : odAdd}
                onChange={(e) => onSetAdd("od", e.target.value)}
                disabled={noRxFallback}
                className={cn(
                  "w-full bg-white border border-amber-300/60 focus:border-[var(--lensos-accent)] focus:ring-2 focus:ring-amber-500/20 rounded-xl px-4 py-3 text-slate-900 text-sm font-bold font-mono transition-all outline-none",
                  noRxFallback && "opacity-50",
                )}
              >
                {ADD_OPTIONS.map((o) => (
                  <option key={o} value={o}>
                    {o}
                  </option>
                ))}
              </select>
            </div>
            {!addLinked && (
              <div className="space-y-2">
                <label
                  htmlFor="os-add"
                  className="block text-xs font-semibold text-slate-700 tracking-wide uppercase"
                >
                  Left Eye — Reading Number
                </label>
                <select
                  id="os-add"
                  value={noRxFallback ? "+1.50" : osAdd}
                  onChange={(e) => onSetAdd("os", e.target.value)}
                  disabled={noRxFallback}
                  className={cn(
                    "w-full bg-white border border-amber-300/60 focus:border-[var(--lensos-accent)] focus:ring-2 focus:ring-amber-500/20 rounded-xl px-4 py-3 text-slate-900 text-sm font-bold font-mono transition-all outline-none",
                    noRxFallback && "opacity-50",
                  )}
                >
                  {ADD_OPTIONS.map((o) => (
                    <option key={o} value={o}>
                      {o}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
          {!addLinked && (
            <p className="text-[10px] text-amber-800 font-medium">
              Average reading addition: <strong>+{effectiveAdd.toFixed(2)}</strong>
            </p>
          )}
        </div>
      )}
    </div>
  );
}

export default Step3Prescription;

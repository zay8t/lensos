"use client";

import {readLegacyJson} from '@/lib/api-json';

import React, { useState, useRef, useCallback } from "react";
import Image from "next/image";
import {
  Calculator,
  Eye,
  Sparkles,
  BookOpen,
  Info,
  Link2,
  Unlink,
  Upload,
  Camera,
  FileText,
  FileCheck2,
  RotateCcw,
  Trash2,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Scan,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { compressPrescriptionImage } from "@/lib/image-compression";
import PrescriptionScanDialog from "@/components/configurator/PrescriptionScanDialog";
import type { ScannedPrescription } from "@/lib/optical/rxTextParser";

export interface EyeRx {
  sph: string;
  cyl: string;
  axis: string;
}

export interface ScannedRxPayload {
  od?: { sph?: string; cyl?: string; axis?: string };
  os?: { sph?: string; cyl?: string; axis?: string };
  add?: string | null;
  pd?: string | null;
}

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
  onToggleNoRxFallback: () => void;
  onApplyScannedPrescription?: (data: ScannedRxPayload) => void;
}

export const SPH_MINUS = Array.from({ length: 64 }, (_, i) => (-16.0 + i * 0.25).toFixed(2)).reverse();
export const SPH_PLUS = Array.from({ length: 64 }, (_, i) => `+${(0.25 + i * 0.25).toFixed(2)}`);
export const SPH_ALL = [...SPH_MINUS, "+0.00", ...SPH_PLUS];
export const CYL_MINUS = Array.from({ length: 24 }, (_, i) => (-6.0 + i * 0.25).toFixed(2)).reverse();
export const CYL_PLUS = Array.from({ length: 24 }, (_, i) => `+${(0.25 + i * 0.25).toFixed(2)}`);
export const CYL_ALL = [...CYL_MINUS, "+0.00", ...CYL_PLUS];
export const ADD_OPTIONS = Array.from({ length: 12 }, (_, i) => `+${(0.75 + i * 0.25).toFixed(2)}`);
export const AXIS_OPTIONS = Array.from({ length: 180 }, (_, i) => String(i + 1));

export function formatDiopter(v: string): string {
  const n = parseFloat(v);
  if (isNaN(n) || n === 0) return "+0.00";
  return n > 0 ? `+${n.toFixed(2)}` : n.toFixed(2);
}

export function toggleSign(v: string, sign: "+" | "-"): string {
  return `${sign}${Math.abs(parseFloat(v) || 0).toFixed(2)}`;
}

export function getSign(v: string): "+" | "-" {
  return String(v || "").trim().startsWith("-") ? "-" : "+";
}

interface PrescriptionInputGroupProps {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: string[];
  isAxis?: boolean;
  disabled?: boolean;
}

export function PrescriptionInputGroup({
  label,
  value,
  onChange,
  options,
  isAxis = false,
  disabled = false,
}: PrescriptionInputGroupProps) {
  const sign = getSign(value);

  return (
    <div className={cn("space-y-2", disabled && "opacity-40 pointer-events-none")}>
      <div className="flex items-center justify-between min-h-[32px] gap-1">
        <label className="block text-xs font-semibold text-neutral-700 tracking-wide uppercase truncate">
          {label}
        </label>
        {!isAxis && (
          <div className="inline-flex rounded-xl p-0.5 sm:p-1 bg-neutral-100 border border-neutral-200/60 text-xs shadow-2xs shrink-0">
            {(["+", "-"] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => onChange(toggleSign(value, s))}
                className={cn(
                  "px-2.5 sm:px-3 py-1 rounded-lg font-bold text-xs transition-all cursor-pointer",
                  sign === s
                    ? "bg-amber-500 text-slate-950 shadow-xs"
                    : "text-neutral-500 hover:text-neutral-900 font-medium"
                )}
              >
                {s}
              </button>
            ))}
          </div>
        )}
      </div>
      <select
        value={isAxis ? value : formatDiopter(value)}
        onChange={(e) => onChange(e.target.value)}
        className="w-full bg-neutral-50/50 border border-neutral-200 focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 focus:bg-white rounded-xl px-3.5 sm:px-4 py-2.5 sm:py-3 text-neutral-900 text-sm font-mono font-bold transition-all outline-none"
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
  onToggleNoRxFallback,
  onApplyScannedPrescription,
}: Step3PrescriptionProps) {
  // Scanner state
  const [isExpandedScanner, setIsExpandedScanner] = useState(false);
  const [scanOpen, setScanOpen] = useState(false);
  const [scanNote, setScanNote] = useState("");
  const applyDeviceScan = (scan: ScannedPrescription) => {
    const eye = (value: ScannedPrescription["od"]) => ({sph: value.sph ?? undefined, cyl: value.cyl ?? undefined, axis: value.axis ?? undefined});
    onApplyScannedPrescription?.({od: eye(scan.od), os: eye(scan.os), add: scan.add, pd: scan.pd});
    setScanNote("Numbers from your photo are filled in below. Check each one against your slip; the price updates as you change them.");
  };
  const [isScanning, setIsScanning] = useState(false);
  const [scanStatus, setScanStatus] = useState<{ type: "idle" | "success" | "error"; message?: string }>({
    type: "idle",
  });
  const [scanHighlighted, setScanHighlighted] = useState(false);
  const [uploadedPreviewUrl, setUploadedPreviewUrl] = useState<string | null>(null);
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);

  const cameraInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // File processing & AI Scanner Execution
  const handleFileProcess = useCallback(
    async (rawFile: File) => {
      setFileError(null);
      setIsExpandedScanner(true);

      const MAX_SIZE = 10 * 1024 * 1024;
      if (rawFile.size > MAX_SIZE) {
        setFileError("File size exceeds 10MB limit. Please choose a smaller file.");
        return;
      }

      const isImg = rawFile.type.startsWith("image/");
      const isDoc = rawFile.type === "application/pdf";
      if (!isImg && !isDoc) {
        setFileError("Please upload an image (JPG, PNG, WEBP) or a PDF document.");
        return;
      }

      // Compress client-side for mobile efficiency
      const processedFile = isImg ? await compressPrescriptionImage(rawFile) : rawFile;
      setUploadedFileName(processedFile.name);
      const previewUrl = isImg ? URL.createObjectURL(processedFile) : null;
      setUploadedPreviewUrl(previewUrl);

      // Trigger Gemini AI API
      setIsScanning(true);
      setScanStatus({ type: "idle" });

      try {
        const formData = new FormData();
        formData.append("slip", processedFile);

        const res = await fetch("/api/prescription/scan", {
          method: "POST",
          body: formData,
        });

        const json = await readLegacyJson(res);

        if (res.ok && json.success && json.data) {
          if (onApplyScannedPrescription) {
            onApplyScannedPrescription(json.data);
          } else {
            // Fallback manual setter mapping if callback omitted
            const { od: sOd, os: sOs, add: sAdd } = json.data;
            if (sOd?.sph) onSetEye("od", "sph", sOd.sph);
            if (sOd?.cyl) onSetEye("od", "cyl", sOd.cyl);
            if (sOd?.axis) onSetEye("od", "axis", sOd.axis);
            if (sOs?.sph) onSetEye("os", "sph", sOs.sph);
            if (sOs?.cyl) onSetEye("os", "cyl", sOs.cyl);
            if (sOs?.axis) onSetEye("os", "axis", sOs.axis);
            if (sAdd) onSetAdd("od", sAdd);
          }

          setScanStatus({
            type: "success",
            message: "Prescription numbers applied automatically. Please review below.",
          });
          setScanHighlighted(true);
          setTimeout(() => setScanHighlighted(false), 2500);
        } else {
          setScanStatus({
            type: "error",
            message:
              json.error ||
              "Unable to read prescription clearly. Please enter values manually or upload a sharper image.",
          });
        }
      } catch (err) {
        console.warn("Prescription scanner network error:", err);
        setScanStatus({
          type: "error",
          message:
            "Unable to read prescription clearly. Please enter values manually or upload a sharper image.",
        });
      } finally {
        setIsScanning(false);
      }
    },
    [onApplyScannedPrescription, onSetEye, onSetAdd]
  );

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragging(false);
      const file = e.dataTransfer.files?.[0];
      if (file) handleFileProcess(file);
    },
    [handleFileProcess]
  );

  const clearUploadedSlip = () => {
    setUploadedPreviewUrl(null);
    setUploadedFileName(null);
    setScanStatus({ type: "idle" });
    setFileError(null);
    if (cameraInputRef.current) cameraInputRef.current.value = "";
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  return (
    <div className="p-6 sm:p-8 border-b border-neutral-100">
      {/* Manual prescription calculator inputs */}
      <div className="flex items-center justify-between mb-6 flex-wrap gap-4">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-amber-500/10 flex items-center justify-center border border-amber-500/20 flex-shrink-0">
            <Calculator className="w-4.5 h-4.5 text-amber-600" />
          </div>
          <div>
            <h2 className="text-base font-bold text-neutral-900 tracking-tight">
              Step 3 — Enter Your Eye Numbers
            </h2>
            <p className="text-xs text-neutral-500 font-normal mt-0.5">
              Enter values from your prescription to explore lens prices. Initial values are examples, not a confirmed prescription.
              {isProgressive ? " Reading number (ADD) required for all-in-one lenses." : ""}
            </p>
          </div>
        </div>

      </div>
      <div className="mb-6 flex flex-col gap-3 rounded-2xl bg-[var(--color-stone)] p-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-slate-700 leading-relaxed">Have a printed slip? Scan it to fill in the numbers. The photo is read on your device and isn&rsquo;t uploaded. This calculator is for information only and doesn&rsquo;t add anything to your bag.</p>
        <button type="button" onClick={() => setScanOpen(true)} className="me-btn me-btn-secondary shrink-0"><Scan aria-hidden="true" className="w-4 h-4 text-[var(--color-accent)]" />Scan my slip</button>
      </div>
      {scanNote && <p role="status" className="mb-6 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">{scanNote}</p>}
      <PrescriptionScanDialog open={scanOpen} onClose={() => setScanOpen(false)} onApply={applyDeviceScan} progressive={isProgressive} switchesToProgressive />
      {/* Fallback info notice */}
      {noRxFallback && (
        <div className="mb-5 p-3.5 rounded-xl bg-amber-50/70 border border-amber-200/60 text-xs text-amber-900 flex items-start gap-2 font-medium">
          <Info className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
          <span>
            <strong>Using estimated numbers:</strong>{" "}
            {isProgressive
              ? "Standard baseline applied with entry reading addition (+1.50). Your final price may adjust when you enter your slip."
              : "Standard baseline applied (zero power). Enter your actual slip numbers for your exact price."}
          </span>
        </div>
      )}

      {isProgressive && (
        <div className="mb-5 p-4 rounded-xl bg-amber-50/50 border border-amber-200/60 text-xs text-amber-900 font-medium">
          <strong>Pupillary Distance (PD):</strong> Use the PD measurement supplied by your optician. Ask support before ordering if it is missing or unclear; do not invent separate right and left values.
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════════════════
          OD & OS EYE INPUT CARDS (WITH EMERALD GLOW ON SCAN SUCCESS)
      ══════════════════════════════════════════════════════════════════════════ */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Right Eye (OD) */}
        <div
          className={cn(
            "p-5 rounded-2xl border transition-all duration-500 space-y-4",
            scanHighlighted
              ? "border-emerald-400 ring-2 ring-emerald-500/50 bg-emerald-50/40 shadow-md shadow-emerald-500/10"
              : "border-neutral-200/80 bg-neutral-50/30",
            noRxFallback && "opacity-50"
          )}
        >
          <div className="flex items-center justify-between border-b border-neutral-200/60 pb-3">
            <div className="flex items-center gap-2">
              <Eye className="w-4 h-4 text-amber-600" />
              <span className="text-xs font-bold text-neutral-900 uppercase tracking-wider">
                Right Eye (OD)
              </span>
            </div>
            {scanHighlighted && (
              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-100/90 px-2 py-0.5 rounded-full animate-bounce">
                <Sparkles className="w-3 h-3 text-emerald-600" /> AI Applied
              </span>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
            <PrescriptionInputGroup
              label="POWER (SPH)"
              value={od.sph}
              onChange={(v) => onSetEye("od", "sph", v)}
              options={SPH_ALL}
              disabled={noRxFallback}
            />
            <PrescriptionInputGroup
              label="CYLINDER (CYL)"
              value={od.cyl}
              onChange={(v) => onSetEye("od", "cyl", v)}
              options={CYL_ALL}
              disabled={noRxFallback}
            />
          </div>
          <PrescriptionInputGroup
            label="AXIS"
            value={od.axis}
            onChange={(v) => onSetEye("od", "axis", v)}
            options={AXIS_OPTIONS}
            isAxis
            disabled={noRxFallback}
          />
        </div>

        {/* Left Eye (OS) */}
        <div
          className={cn(
            "p-5 rounded-2xl border transition-all duration-500 space-y-4",
            scanHighlighted
              ? "border-emerald-400 ring-2 ring-emerald-500/50 bg-emerald-50/40 shadow-md shadow-emerald-500/10"
              : "border-neutral-200/80 bg-neutral-50/30",
            noRxFallback && "opacity-50"
          )}
        >
          <div className="flex items-center justify-between border-b border-neutral-200/60 pb-3">
            <div className="flex items-center gap-2">
              <Eye className="w-4 h-4 text-amber-600" />
              <span className="text-xs font-bold text-neutral-900 uppercase tracking-wider">
                Left Eye (OS)
              </span>
            </div>
            {scanHighlighted && (
              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-100/90 px-2 py-0.5 rounded-full animate-bounce">
                <Sparkles className="w-3 h-3 text-emerald-600" /> AI Applied
              </span>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
            <PrescriptionInputGroup
              label="POWER (SPH)"
              value={os.sph}
              onChange={(v) => onSetEye("os", "sph", v)}
              options={SPH_ALL}
              disabled={noRxFallback}
            />
            <PrescriptionInputGroup
              label="CYLINDER (CYL)"
              value={os.cyl}
              onChange={(v) => onSetEye("os", "cyl", v)}
              options={CYL_ALL}
              disabled={noRxFallback}
            />
          </div>
          <PrescriptionInputGroup
            label="AXIS"
            value={os.axis}
            onChange={(v) => onSetEye("os", "axis", v)}
            options={AXIS_OPTIONS}
            isAxis
            disabled={noRxFallback}
          />
        </div>
      </div>

      {/* Conditional ADD Block for Progressive / All-in-One */}
      {isProgressive && (
        <div
          className={cn(
            "mt-6 p-5 rounded-2xl border-2 border-amber-400/40 bg-amber-50/30 space-y-4 transition-all duration-500",
            scanHighlighted && "border-emerald-400 ring-2 ring-emerald-500/50 bg-emerald-50/40"
          )}
        >
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-600" />
              <span className="text-xs font-bold text-neutral-900 uppercase tracking-wider">
                Reading Number (ADD) — All-in-One Only
              </span>
            </div>
            <button
              type="button"
              onClick={onToggleAddLinked}
              className={cn(
                "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-[11px] font-bold transition-all cursor-pointer",
                addLinked
                  ? "bg-emerald-50 border-emerald-300/70 text-emerald-700"
                  : "bg-white border-neutral-200 text-neutral-600 hover:border-neutral-300"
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
          <p className="text-[11px] text-amber-800/70 font-normal leading-relaxed">
            Reading addition (+0.75 to +3.50). Usually the same for both eyes. Toggle{" "}
            <strong>Set Separately</strong> to adjust each eye independently if needed.
          </p>
          <div className={cn("grid gap-4", addLinked ? "grid-cols-1 max-w-xs" : "grid-cols-1 sm:grid-cols-2")}>
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-neutral-700 tracking-wide uppercase">
                {addLinked ? "Reading Number (ADD)" : "Right Eye — Reading Number"}
              </label>
              <select
                value={noRxFallback ? "+1.50" : odAdd}
                onChange={(e) => onSetAdd("od", e.target.value)}
                disabled={noRxFallback}
                className={cn(
                  "w-full bg-white border border-amber-300/60 focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 rounded-xl px-4 py-3 text-neutral-900 text-sm font-bold font-mono transition-all outline-none",
                  noRxFallback && "opacity-50"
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
                <label className="block text-xs font-semibold text-neutral-700 tracking-wide uppercase">
                  Left Eye — Reading Number
                </label>
                <select
                  value={noRxFallback ? "+1.50" : osAdd}
                  onChange={(e) => onSetAdd("os", e.target.value)}
                  disabled={noRxFallback}
                  className={cn(
                    "w-full bg-white border border-amber-300/60 focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 rounded-xl px-4 py-3 text-neutral-900 text-sm font-bold font-mono transition-all outline-none",
                    noRxFallback && "opacity-50"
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
            <p className="text-[10px] text-amber-700 font-medium">
              Average reading addition: <strong>+{effectiveAdd.toFixed(2)}</strong>
            </p>
          )}
        </div>
      )}
    </div>
  );
}

export default Step3Prescription;

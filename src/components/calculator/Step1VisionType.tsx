"use client";

import { Eye, Check, Info } from "lucide-react";
import type { VisionType } from "@/core/prescription/types";
import { cn } from "@/lib/utils";

export interface Step1VisionTypeProps {
  visionType: VisionType;
  onChangeVisionType: (type: VisionType) => void;
  age: string;
  onChangeAge: (age: string) => void;
}

export function Step1VisionType({
  visionType,
  onChangeVisionType,
  age,
  onChangeAge,
}: Step1VisionTypeProps) {
  const isProgressive = visionType === "progressive";
  const parsedAge = parseInt(age || "0", 10);
  const showAgeAdvisory = parsedAge >= 40 && !isProgressive;

  return (
    <div className="p-6 sm:p-8 border-b border-slate-100">
      <div className="flex items-center gap-3 mb-6">
        <div className="w-9 h-9 rounded-xl bg-amber-500/10 flex items-center justify-center border border-amber-500/20 flex-shrink-0">
          <Eye className="w-4.5 h-4.5 text-[var(--lensos-accent)]" />
        </div>
        <div>
          <h2 className="text-base font-bold text-slate-900 tracking-tight">
            Step 1 — What will you use these glasses for?
          </h2>
          <p className="text-xs text-slate-500 font-normal mt-0.5">
            Use the lens type specified for your prescription. Ask your optician if you are unsure.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <button
          type="button"
          onClick={() => onChangeVisionType("single_vision")}
          className={cn(
            "relative text-left p-5 rounded-2xl border-2 transition-all duration-200 cursor-pointer shadow-2xs hover:shadow-xs",
            !isProgressive
              ? "border-[var(--lensos-accent)] bg-amber-50/40 ring-2 ring-amber-500/15"
              : "border-slate-200 bg-white hover:border-slate-300",
          )}
        >
          {!isProgressive && (
            <span className="absolute top-3 right-3 w-5 h-5 rounded-full bg-[var(--lensos-accent)] flex items-center justify-center shadow-2xs">
              <Check className="w-3 h-3 text-white stroke-[3]" />
            </span>
          )}
          <div className="text-sm font-bold text-slate-900 mb-1.5 leading-snug tracking-tight">
            STANDARD VISION LENS (EVERYDAY SINGLE WEAR)
          </div>
          <p className="text-xs text-slate-500 font-normal leading-relaxed">
            For distance, reading, or screen use. One single power throughout the lens.
          </p>
          <span className="inline-block mt-3 text-[10px] font-bold uppercase tracking-wider text-slate-600 bg-slate-100 px-2.5 py-1 rounded-lg border border-slate-200/60">
            ONE FOCUS
          </span>
        </button>

        <button
          type="button"
          onClick={() => onChangeVisionType("progressive")}
          className={cn(
            "relative text-left p-5 rounded-2xl border-2 transition-all duration-200 cursor-pointer shadow-2xs hover:shadow-xs",
            isProgressive
              ? "border-[var(--lensos-accent)] bg-amber-50/40 ring-2 ring-amber-500/15"
              : "border-slate-200 bg-white hover:border-slate-300",
          )}
        >
          {isProgressive && (
            <span className="absolute top-3 right-3 w-5 h-5 rounded-full bg-[var(--lensos-accent)] flex items-center justify-center shadow-2xs">
              <Check className="w-3 h-3 text-white stroke-[3]" />
            </span>
          )}
          <div className="flex items-center gap-2 mb-1.5 flex-wrap">
            <span className="text-sm font-bold text-slate-900 leading-snug tracking-tight">
              PROGRESSIVE (TWO IN 1 NEAR AND FAR)
            </span>
            <span className="text-[10px] font-bold text-amber-800 bg-amber-100 px-2 py-0.5 rounded-full border border-amber-200">
              Near + distance
            </span>
          </div>
          <p className="text-xs text-slate-500 font-normal leading-relaxed">
            Progressive lenses combine distance and near zones. Use the ADD value from your prescription.
          </p>
          <span className="inline-block mt-3 text-[10px] font-bold uppercase tracking-wider text-amber-800 bg-amber-100 px-2.5 py-1 rounded-lg border border-amber-200/60">
            FAR + SCREEN + READING
          </span>
        </button>
      </div>

      <div className="mt-5 grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label
            htmlFor="lensos-age-input"
            className="block text-xs font-semibold text-slate-700 mb-2"
          >
            Your Age <span className="text-slate-400 font-normal">(optional)</span>
          </label>
          <input
            id="lensos-age-input"
            type="number"
            min="1"
            max="120"
            value={age}
            onChange={(e) => onChangeAge(e.target.value)}
            placeholder="e.g. 42"
            className="w-full bg-slate-50/50 border border-slate-200 focus:border-[var(--lensos-accent)] focus:ring-2 focus:ring-amber-500/20 focus:bg-white rounded-xl px-4 py-3 text-slate-900 text-sm font-bold transition-all outline-none"
          />
        </div>
        {showAgeAdvisory && (
          <div className="flex items-start gap-2.5 p-4 rounded-xl bg-amber-50 border border-amber-200/70 text-xs text-amber-900 self-end">
            <Info className="w-4 h-4 text-[var(--lensos-accent)] flex-shrink-0 mt-0.5" />
            <p className="leading-relaxed font-medium">
              <strong>Age {parsedAge}:</strong> Age alone does not determine lens type. Use your
              prescription or ask your optician before choosing.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

export default Step1VisionType;

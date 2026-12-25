"use client";

import { useEffect, useState, useRef } from "react";
import {
  Save,
  Download,
  Upload,
  RotateCcw,
  CheckCircle2,
  AlertCircle,
  Eye,
} from "lucide-react";
import type { DiopterRange, LensRateCell, LensRateSheet } from "@/core/pricing/types";
import { useDashboard } from "@/components/dashboard/DashboardContext";

interface VersionItem {
  id: string;
  version: string;
  isActive: boolean;
  notes: string | null;
  createdAt: string;
}

interface PackageOption {
  id: string;
  slug: string;
  name: string;
  code: string;
  isActive: boolean;
}

interface CsvPreviewState {
  ok: boolean;
  version: string;
  totalRows: number;
  summary: {
    packages: string[];
    singleVisionCount: number;
    progressiveCount: number;
    quoteCellCount: number;
    pricedCellCount: number;
  };
  errors: Array<{ rowNumber: number; column?: string; message: string; raw?: string }>;
  previewRows: Array<{
    rowNumber: number;
    packageSlug: string;
    vision: string;
    polarity: string;
    sphMin: number;
    sphMax: number;
    cylMin: number;
    cylMax: number;
    price: LensRateCell;
  }>;
  csvText: string;
}

function fmtRange(r: DiopterRange, sign = "") {
  if (r[0] === 0 && r[1] === 0) return "0.00";
  return `${sign}${r[0].toFixed(2)} to ${sign}${r[1].toFixed(2)}`;
}

export default function PricingPage() {
  const { activeStore, canEdit } = useDashboard();
  const [sheet, setSheet] = useState<(LensRateSheet & { id?: string; notes?: string | null }) | null>(null);
  const [packages, setPackages] = useState<PackageOption[]>([]);
  const [versions, setVersions] = useState<VersionItem[]>([]);
  const [selectedSlug, setSelectedSlug] = useState("");
  const [vision, setVision] = useState<"sv" | "pr">("sv");
  const [polarity, setPolarity] = useState<"minus" | "plus">("minus");
  const [versionLabel, setVersionLabel] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<{ type: "ok" | "err"; msg: string } | null>(null);
  const [csvPreview, setCsvPreview] = useState<CsvPreviewState | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const load = () => {
    setLoading(true);
    fetch(`/api/tenants/${activeStore.id}/rate-sheet`)
      .then((r) => r.json())
      .then((d) => {
        setSheet(d.rateSheet ?? null);
        const pkgs: PackageOption[] = d.packages ?? [];
        setPackages(pkgs);
        setVersions(d.versions ?? []);
        if (!selectedSlug && pkgs.length > 0) setSelectedSlug(pkgs[0]!.slug);
        setVersionLabel(`edit-${new Date().toISOString().slice(0, 10)}`);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    setSelectedSlug("");
    setCsvPreview(null);
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeStore.id]);

  const tableKey = `${selectedSlug}__${vision}`;
  const currentTable = sheet?.tables[tableKey];
  const sphRanges: readonly DiopterRange[] = !sheet
    ? []
    : polarity === "minus"
      ? sheet.sphRanges
      : vision === "pr"
        ? sheet.progressivePlusRanges
        : sheet.svPlusRanges;
  const matrix: readonly (readonly LensRateCell[])[] = currentTable?.[polarity] ?? [];

  function updateCell(rowIdx: number, colIdx: number, raw: string) {
    if (!sheet) return;
    const trimmed = raw.trim().toUpperCase();
    let nextVal: LensRateCell = "NA";
    if (trimmed === "" || trimmed === "NA" || trimmed === "QUOTE") {
      nextVal = "NA";
    } else {
      const n = Number(trimmed);
      if (!Number.isFinite(n) || n < 0) return;
      nextVal = n;
    }

    const baseTable = sheet.tables[tableKey] ?? {
      minus: sheet.sphRanges.map(() => sheet.cylRanges.map(() => "NA" as LensRateCell)),
      plus: (vision === "pr" ? sheet.progressivePlusRanges : sheet.svPlusRanges).map(() =>
        sheet.cylRanges.map(() => "NA" as LensRateCell),
      ),
    };

    const nextMatrix = baseTable[polarity].map((r, ri) =>
      ri === rowIdx ? r.map((c, ci) => (ci === colIdx ? nextVal : c)) : [...r],
    );

    setSheet({
      ...sheet,
      tables: {
        ...sheet.tables,
        [tableKey]: {
          ...baseTable,
          [polarity]: nextMatrix,
        },
      },
    });
  }

  async function saveSheet() {
    if (!sheet) return;
    setSaving(true);
    setStatus(null);
    try {
      const res = await fetch(`/api/tenants/${activeStore.id}/rate-sheet`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          version: versionLabel || `manual-${Date.now()}`,
          notes: "Saved from pricing matrix editor.",
          sphRanges: sheet.sphRanges,
          svPlusRanges: sheet.svPlusRanges,
          progressivePlusRanges: sheet.progressivePlusRanges,
          cylRanges: sheet.cylRanges,
          progressiveRules: sheet.progressiveRules,
          tables: sheet.tables,
        }),
      });
      const d = await res.json();
      if (!res.ok) {
        setStatus({ type: "err", msg: d.error || "Could not save rate sheet." });
      } else {
        setStatus({ type: "ok", msg: `Saved new active version "${d.rateSheet.version}". Previous version kept for rollback.` });
        load();
      }
    } catch {
      setStatus({ type: "err", msg: "Network error." });
    } finally {
      setSaving(false);
    }
  }

  async function handleCsvFile(file: File | undefined) {
    if (!file) return;
    setStatus(null);
    const csvText = await file.text();
    const res = await fetch(`/api/tenants/${activeStore.id}/rate-sheet/import/preview`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ csv: csvText, version: file.name.replace(/\.csv$/i, "").slice(0, 60) }),
    });
    const d = await res.json();
    if (!res.ok) {
      setStatus({ type: "err", msg: d.error || "CSV validation failed." });
      return;
    }
    setCsvPreview({ ...d, csvText });
    if (fileRef.current) fileRef.current.value = "";
  }

  async function applyCsvImport() {
    if (!csvPreview?.ok) return;
    setSaving(true);
    setStatus(null);
    try {
      const res = await fetch(`/api/tenants/${activeStore.id}/rate-sheet/import/apply`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ csv: csvPreview.csvText, version: csvPreview.version }),
      });
      const d = await res.json();
      if (!res.ok) {
        setStatus({ type: "err", msg: d.error || "CSV import rejected." });
      } else {
        setCsvPreview(null);
        setStatus({ type: "ok", msg: `CSV imported as active version "${d.version}".` });
        load();
      }
    } catch {
      setStatus({ type: "err", msg: "Network error." });
    } finally {
      setSaving(false);
    }
  }

  async function rollbackTo(versionId: string, label: string) {
    if (!window.confirm(`Restore rate sheet version "${label}" as active?`)) return;
    setStatus(null);
    const res = await fetch(`/api/tenants/${activeStore.id}/rate-sheet/rollback`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ versionId }),
    });
    const d = await res.json();
    if (!res.ok) setStatus({ type: "err", msg: d.error || "Rollback failed." });
    else {
      setStatus({ type: "ok", msg: `Restored "${d.version}" as the active rate sheet.` });
      load();
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Pricing management</h1>
          <p className="text-sm text-slate-500 mt-1">
            Edit SPH × CYL matrices in <strong>{activeStore.currency}</strong>. Use{" "}
            <code className="bg-slate-100 px-1 rounded font-mono text-xs">NA</code> for special lab quote cells — never guessed prices.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <a
            href={`/api/tenants/${activeStore.id}/rate-sheet/export`}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </a>
          {canEdit && (
            <>
              <input
                ref={fileRef}
                type="file"
                accept=".csv,text/csv"
                className="sr-only"
                onChange={(e) => handleCsvFile(e.target.files?.[0])}
              />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                Import CSV
              </button>
            </>
          )}
        </div>
      </div>

      {status && (
        <div
          role="status"
          className={`flex items-center gap-2 rounded-xl p-3 text-xs border ${
            status.type === "ok"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-rose-50 border-rose-200 text-rose-800"
          }`}
        >
          {status.type === "ok" ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
          <span>{status.msg}</span>
        </div>
      )}

      {/* CSV Preview Modal / Panel */}
      {csvPreview && (
        <div className={`rounded-2xl border-2 p-5 space-y-4 bg-white ${csvPreview.ok ? "border-emerald-300" : "border-rose-300"}`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                CSV Import Preview — {csvPreview.ok ? "Ready to apply" : "Validation failed (nothing saved)"}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {csvPreview.totalRows} rows • {csvPreview.summary.pricedCellCount} priced • {csvPreview.summary.quoteCellCount} special lab quotes (NA)
              </p>
            </div>
            <button type="button" onClick={() => setCsvPreview(null)} className="text-xs font-semibold text-slate-500 hover:text-slate-900 cursor-pointer">
              Dismiss
            </button>
          </div>

          {csvPreview.errors.length > 0 && (
            <div className="rounded-xl bg-rose-50 border border-rose-200 p-3 max-h-48 overflow-y-auto space-y-1">
              {csvPreview.errors.map((err, i) => (
                <div key={i} className="text-xs text-rose-800">
                  <strong>Row {err.rowNumber}</strong>
                  {err.column ? ` (${err.column})` : ""}: {err.message}
                  {err.raw ? <code className="ml-1 bg-white px-1 rounded">{err.raw}</code> : null}
                </div>
              ))}
            </div>
          )}

          {csvPreview.ok && (
            <>
              <div className="overflow-x-auto border border-slate-200 rounded-xl">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 text-slate-600">
                    <tr>
                      <th className="p-2">Package</th>
                      <th className="p-2">Vision</th>
                      <th className="p-2">Polarity</th>
                      <th className="p-2">SPH</th>
                      <th className="p-2">CYL</th>
                      <th className="p-2">Price</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-mono">
                    {csvPreview.previewRows.map((r, i) => (
                      <tr key={i}>
                        <td className="p-2">{r.packageSlug}</td>
                        <td className="p-2">{r.vision}</td>
                        <td className="p-2">{r.polarity}</td>
                        <td className="p-2">{r.sphMin}–{r.sphMax}</td>
                        <td className="p-2">{r.cylMin}–{r.cylMax}</td>
                        <td className="p-2 font-bold">{r.price}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  disabled={saving}
                  onClick={applyCsvImport}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white px-4 py-2 text-xs font-semibold cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5" />
                  Apply imported rate sheet
                </button>
                <span className="text-[11px] text-slate-500">Previous version stays archived for instant rollback.</span>
              </div>
            </>
          )}
        </div>
      )}

      {loading || !sheet ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-6 text-sm text-slate-500">
          {loading ? "Loading rate sheet…" : "No active rate sheet found."}
        </div>
      ) : (
        <>
          {/* Controls */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                  Package
                </label>
                <select
                  value={selectedSlug}
                  onChange={(e) => setSelectedSlug(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold"
                >
                  {packages.map((p) => (
                    <option key={p.slug} value={p.slug}>
                      {p.code} — {p.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                  Vision Type
                </label>
                <div className="grid grid-cols-2 rounded-xl bg-slate-100 p-1 text-xs font-semibold">
                  <button type="button" onClick={() => setVision("sv")} className={`py-1.5 rounded-lg cursor-pointer ${vision === "sv" ? "bg-white shadow-xs text-slate-900" : "text-slate-500"}`}>Single Vision</button>
                  <button type="button" onClick={() => setVision("pr")} className={`py-1.5 rounded-lg cursor-pointer ${vision === "pr" ? "bg-white shadow-xs text-slate-900" : "text-slate-500"}`}>Progressive</button>
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                  SPH Sign
                </label>
                <div className="grid grid-cols-2 rounded-xl bg-slate-100 p-1 text-xs font-semibold">
                  <button type="button" onClick={() => setPolarity("minus")} className={`py-1.5 rounded-lg cursor-pointer ${polarity === "minus" ? "bg-white shadow-xs text-slate-900" : "text-slate-500"}`}>Minus (− / 0.00)</button>
                  <button type="button" onClick={() => setPolarity("plus")} className={`py-1.5 rounded-lg cursor-pointer ${polarity === "plus" ? "bg-white shadow-xs text-slate-900" : "text-slate-500"}`}>Plus (+)</button>
                </div>
              </div>
            </div>

            {/* Matrix Table */}
            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full text-xs border-collapse">
                <thead className="bg-slate-50 text-slate-600">
                  <tr>
                    <th className="p-2.5 text-left font-bold border-b border-r border-slate-200 whitespace-nowrap">
                      SPH \ CYL
                    </th>
                    {sheet.cylRanges.map((cr, ci) => (
                      <th key={ci} className="p-2.5 font-mono font-bold border-b border-slate-200 whitespace-nowrap">
                        {fmtRange(cr)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {sphRanges.map((sr, ri) => (
                    <tr key={ri}>
                      <th scope="row" className="p-2.5 text-left font-mono font-semibold text-slate-700 bg-slate-50/50 border-r border-slate-200 whitespace-nowrap">
                        {fmtRange(sr, polarity === "plus" ? "+" : sr[0] === 0 && sr[1] === 0 ? "" : "−")}
                      </th>
                      {sheet.cylRanges.map((_, ci) => {
                        const cell = matrix[ri]?.[ci] ?? "NA";
                        const isQuote = cell === "NA";
                        return (
                          <td key={ci} className="p-1.5">
                            <input
                              type="text"
                              disabled={!canEdit}
                              defaultValue={String(cell)}
                              key={`${tableKey}-${polarity}-${ri}-${ci}-${cell}`}
                              onBlur={(e) => updateCell(ri, ci, e.target.value)}
                              className={`w-24 rounded-lg border px-2 py-1.5 text-center font-mono text-xs font-semibold outline-none focus:border-amber-600 ${
                                isQuote
                                  ? "bg-amber-50 border-amber-200 text-amber-800"
                                  : "bg-white border-slate-200 text-slate-900"
                              }`}
                            />
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {canEdit && (
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
                <div className="flex items-center gap-2">
                  <label htmlFor="ver-label" className="text-xs font-semibold text-slate-600">Version label:</label>
                  <input
                    id="ver-label"
                    value={versionLabel}
                    onChange={(e) => setVersionLabel(e.target.value)}
                    className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-mono"
                  />
                </div>
                <button
                  type="button"
                  disabled={saving}
                  onClick={saveSheet}
                  className="inline-flex items-center gap-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white px-5 py-2.5 text-xs font-semibold disabled:opacity-50 cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  {saving ? "Saving…" : "Save new version"}
                </button>
              </div>
            )}
          </div>

          {/* Version History & Rollback */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
            <h2 className="text-sm font-bold text-slate-900">Version History &amp; Rollback</h2>
            <div className="divide-y divide-slate-100">
              {versions.map((v) => (
                <div key={v.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5 text-xs">
                  <div>
                    <span className="font-mono font-bold text-slate-900">{v.version}</span>
                    {v.isActive && (
                      <span className="ml-2 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 px-2 py-0.5 text-[10px] font-bold">
                        ACTIVE
                      </span>
                    )}
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      {v.notes || "Rate sheet revision"} • {new Date(v.createdAt).toLocaleString()}
                    </div>
                  </div>
                  {canEdit && !v.isActive && (
                    <button
                      type="button"
                      onClick={() => rollbackTo(v.id, v.version)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1 font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                      Restore
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Save, CheckCircle2, AlertCircle } from "lucide-react";
import { useDashboard } from "@/components/dashboard/DashboardContext";

export default function BrandingPage() {
  const { activeStore, canEdit } = useDashboard();
  const [businessName, setBusinessName] = useState("");
  const [headline, setHeadline] = useState("");
  const [logoUrl, setLogoUrl] = useState("");
  const [accentColor, setAccentColor] = useState("#d97706");
  const [accentHoverColor, setAccentHoverColor] = useState("#b45309");
  const [supportNote, setSupportNote] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<{ type: "ok" | "err"; msg: string } | null>(null);

  useEffect(() => {
    setLoading(true);
    setStatus(null);
    fetch(`/api/tenants/${activeStore.id}/branding`)
      .then((r) => r.json())
      .then((d) => {
        const b = d.branding;
        if (b) {
          setBusinessName(b.businessName);
          setHeadline(b.headline);
          setLogoUrl(b.logoUrl ?? "");
          setAccentColor(b.accentColor);
          setAccentHoverColor(b.accentHoverColor);
          setSupportNote(b.supportNote);
        }
      })
      .finally(() => setLoading(false));
  }, [activeStore.id]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setStatus(null);
    try {
      const res = await fetch(`/api/tenants/${activeStore.id}/branding`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          businessName,
          headline,
          logoUrl: logoUrl || null,
          accentColor,
          accentHoverColor,
          supportNote,
        }),
      });
      const data = await res.json();
      if (!res.ok) setStatus({ type: "err", msg: data.error || "Could not save branding." });
      else setStatus({ type: "ok", msg: "Branding updated. Your embedded widget reflects this immediately." });
    } catch {
      setStatus({ type: "err", msg: "Network error." });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Branding</h1>
        <p className="text-sm text-slate-500 mt-1">
          Match the calculator colors and copy to your optical business identity.
        </p>
      </div>

      {loading ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-6 text-sm text-slate-500">Loading branding…</div>
      ) : (
        <form onSubmit={onSubmit} className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
          {status && (
            <div
              role="status"
              className={`flex items-center gap-2 rounded-xl p-3 text-xs border ${
                status.type === "ok"
                  ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                  : "bg-rose-50 border-rose-200 text-rose-800"
              }`}
            >
              {status.type === "ok" ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
              {status.msg}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="b-name" className="block text-xs font-semibold text-slate-700">
                Displayed business name
              </label>
              <input
                id="b-name"
                required
                disabled={!canEdit}
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-amber-600 disabled:bg-slate-50"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="b-headline" className="block text-xs font-semibold text-slate-700">
                Calculator headline
              </label>
              <input
                id="b-headline"
                required
                disabled={!canEdit}
                value={headline}
                onChange={(e) => setHeadline(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-amber-600 disabled:bg-slate-50"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="b-logo" className="block text-xs font-semibold text-slate-700">
              Logo URL <span className="text-slate-400 font-normal">(optional, https://…)</span>
            </label>
            <input
              id="b-logo"
              disabled={!canEdit}
              value={logoUrl}
              onChange={(e) => setLogoUrl(e.target.value)}
              placeholder="https://yourstore.com/logo.png"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-amber-600 disabled:bg-slate-50"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="b-accent" className="block text-xs font-semibold text-slate-700">
                Primary accent color
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  disabled={!canEdit}
                  value={accentColor}
                  onChange={(e) => setAccentColor(e.target.value)}
                  className="h-10 w-12 rounded-lg border border-slate-300 p-1 cursor-pointer"
                />
                <input
                  id="b-accent"
                  disabled={!canEdit}
                  value={accentColor}
                  onChange={(e) => setAccentColor(e.target.value)}
                  className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono outline-none focus:border-amber-600 disabled:bg-slate-50"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="b-hover" className="block text-xs font-semibold text-slate-700">
                Hover / darker accent shade
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  disabled={!canEdit}
                  value={accentHoverColor}
                  onChange={(e) => setAccentHoverColor(e.target.value)}
                  className="h-10 w-12 rounded-lg border border-slate-300 p-1 cursor-pointer"
                />
                <input
                  id="b-hover"
                  disabled={!canEdit}
                  value={accentHoverColor}
                  onChange={(e) => setAccentHoverColor(e.target.value)}
                  className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono outline-none focus:border-amber-600 disabled:bg-slate-50"
                />
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="b-note" className="block text-xs font-semibold text-slate-700">
              Quote summary support note
            </label>
            <textarea
              id="b-note"
              rows={2}
              required
              disabled={!canEdit}
              value={supportNote}
              onChange={(e) => setSupportNote(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-amber-600 disabled:bg-slate-50"
            />
          </div>

          {/* Live Color Preview */}
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 flex items-center justify-between gap-4 flex-wrap">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Preview</div>
              <div className="text-base font-bold text-slate-900">{headline || "Lens Guide & Price Calculator"}</div>
              <div className="text-xs text-slate-500">{businessName}</div>
            </div>
            <span
              className="inline-flex items-center rounded-full px-4 py-2 text-xs font-bold text-white"
              style={{ backgroundColor: accentColor }}
            >
              Sample Accent Pill
            </span>
          </div>

          {canEdit && (
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white px-5 py-2.5 text-sm font-semibold disabled:opacity-50 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              {saving ? "Saving…" : "Save branding"}
            </button>
          )}
        </form>
      )}
    </div>
  );
}

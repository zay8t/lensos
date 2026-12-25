"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Save, CheckCircle2, AlertCircle } from "lucide-react";
import { useDashboard } from "@/components/dashboard/DashboardContext";

export default function StoreProfilePage() {
  const { activeStore, canEdit } = useDashboard();
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [ctaLabel, setCtaLabel] = useState("");
  const [ctaHref, setCtaHref] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<{ type: "ok" | "err"; msg: string } | null>(null);

  useEffect(() => {
    setLoading(true);
    setStatus(null);
    fetch(`/api/tenants/${activeStore.id}/profile`)
      .then((r) => r.json())
      .then((d) => {
        setName(d.name ?? "");
        setSlug(d.slug ?? "");
        setCtaLabel(d.ctaLabel ?? "");
        setCtaHref(d.ctaHref ?? "");
      })
      .finally(() => setLoading(false));
  }, [activeStore.id]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setStatus(null);
    try {
      const res = await fetch(`/api/tenants/${activeStore.id}/profile`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          ctaLabel: ctaLabel || null,
          ctaHref: ctaHref || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) setStatus({ type: "err", msg: data.error || "Could not save profile." });
      else setStatus({ type: "ok", msg: "Store profile saved." });
    } catch {
      setStatus({ type: "err", msg: "Network error." });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Store profile</h1>
        <p className="text-sm text-slate-500 mt-1">
          Basic details and optional post-quote button shown inside your calculator.
        </p>
      </div>

      {loading ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-6 text-sm text-slate-500">Loading store profile…</div>
      ) : (
        <form onSubmit={onSubmit} className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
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

          <div className="space-y-1.5">
            <label htmlFor="store-name" className="block text-xs font-semibold text-slate-700">
              Store name
            </label>
            <input
              id="store-name"
              required
              disabled={!canEdit}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-amber-600 disabled:bg-slate-50"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-700">Store slug (read-only)</label>
            <input
              readOnly
              value={slug}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-mono text-slate-600"
            />
          </div>

          <div className="border-t border-slate-100 pt-4 space-y-3">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Optional Action Button
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label htmlFor="cta-label" className="block text-xs font-semibold text-slate-700">
                  Button label
                </label>
                <input
                  id="cta-label"
                  disabled={!canEdit}
                  value={ctaLabel}
                  onChange={(e) => setCtaLabel(e.target.value)}
                  placeholder="e.g. Browse Frames"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-amber-600 disabled:bg-slate-50"
                />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="cta-href" className="block text-xs font-semibold text-slate-700">
                  Button link (https://…)
                </label>
                <input
                  id="cta-href"
                  disabled={!canEdit}
                  value={ctaHref}
                  onChange={(e) => setCtaHref(e.target.value)}
                  placeholder="https://yourstore.com/frames"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-amber-600 disabled:bg-slate-50"
                />
              </div>
            </div>
          </div>

          {canEdit && (
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white px-5 py-2.5 text-sm font-semibold disabled:opacity-50 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              {saving ? "Saving…" : "Save changes"}
            </button>
          )}
        </form>
      )}
    </div>
  );
}

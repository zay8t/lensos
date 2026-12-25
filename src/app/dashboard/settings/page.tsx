"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Save, CheckCircle2, AlertCircle } from "lucide-react";
import { SUPPORTED_CURRENCIES, formatCurrency } from "@/core/pricing/currency";
import { useDashboard } from "@/components/dashboard/DashboardContext";

export default function SettingsPage() {
  const { activeStore, canEdit } = useDashboard();
  const [currency, setCurrency] = useState("PKR");
  const [locale, setLocale] = useState("en-PK");
  const [roundWholePrices, setRoundWholePrices] = useState(true);
  const [deliveryFee, setDeliveryFee] = useState<string>("");
  const [deliveryLabel, setDeliveryLabel] = useState("delivery");
  const [defaultPackageSlug, setDefaultPackageSlug] = useState("sv-156-bluecut");
  const [packages, setPackages] = useState<Array<{ slug: string; name: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<{ type: "ok" | "err"; msg: string } | null>(null);

  useEffect(() => {
    setLoading(true);
    setStatus(null);
    fetch(`/api/tenants/${activeStore.id}/settings`)
      .then((r) => r.json())
      .then((d) => {
        if (d.settings) {
          setCurrency(d.settings.currency);
          setLocale(d.settings.locale);
          setRoundWholePrices(Boolean(d.settings.roundWholePrices));
          setDeliveryFee(d.settings.deliveryFee === null ? "" : String(d.settings.deliveryFee));
          setDeliveryLabel(d.settings.deliveryLabel ?? "delivery");
          setDefaultPackageSlug(d.settings.defaultPackageSlug);
        }
        setPackages(d.packages ?? []);
      })
      .finally(() => setLoading(false));
  }, [activeStore.id]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setStatus(null);
    const parsedFee = deliveryFee.trim() === "" ? null : Number(deliveryFee);
    try {
      const res = await fetch(`/api/tenants/${activeStore.id}/settings`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currency: currency.toUpperCase(),
          locale,
          roundWholePrices,
          deliveryFee: parsedFee,
          deliveryLabel,
          defaultPackageSlug,
        }),
      });
      const data = await res.json();
      if (!res.ok) setStatus({ type: "err", msg: data.error || "Could not save settings." });
      else setStatus({ type: "ok", msg: "Currency & locale settings saved." });
    } catch {
      setStatus({ type: "err", msg: "Network error." });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Currency &amp; locale</h1>
        <p className="text-sm text-slate-500 mt-1">
          Control how prices, rounding, and delivery fees appear in your calculator.
          Changing currency does not automatically convert existing numeric rates.
        </p>
      </div>

      {loading ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-6 text-sm text-slate-500">Loading settings…</div>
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
              <label htmlFor="s-currency" className="block text-xs font-semibold text-slate-700">
                Currency (ISO 4217)
              </label>
              <select
                id="s-currency"
                disabled={!canEdit}
                value={currency}
                onChange={(e) => {
                  const code = e.target.value;
                  setCurrency(code);
                  const known = SUPPORTED_CURRENCIES[code];
                  if (known) {
                    setLocale(known.defaultLocale);
                    setRoundWholePrices(known.maximumFractionDigits === 0);
                  }
                }}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-amber-600 disabled:bg-slate-50"
              >
                {Object.values(SUPPORTED_CURRENCIES).map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.code} — {c.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="s-locale" className="block text-xs font-semibold text-slate-700">
                Formatting locale
              </label>
              <input
                id="s-locale"
                disabled={!canEdit}
                value={locale}
                onChange={(e) => setLocale(e.target.value)}
                placeholder="en-PK"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-mono outline-none focus:border-amber-600 disabled:bg-slate-50"
              />
            </div>
          </div>

          <label className="flex items-center gap-2.5 text-sm text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              disabled={!canEdit}
              checked={roundWholePrices}
              onChange={(e) => setRoundWholePrices(e.target.checked)}
              className="rounded border-slate-300"
            />
            Display whole numbers without decimals (e.g. PKR 1,650 instead of PKR 1,650.00)
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="s-delivery" className="block text-xs font-semibold text-slate-700">
                Delivery fee <span className="text-slate-400 font-normal">(blank = hide)</span>
              </label>
              <input
                id="s-delivery"
                type="number"
                min="0"
                step="0.01"
                disabled={!canEdit}
                value={deliveryFee}
                onChange={(e) => setDeliveryFee(e.target.value)}
                placeholder="e.g. 250"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-amber-600 disabled:bg-slate-50"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="s-dlabel" className="block text-xs font-semibold text-slate-700">
                Delivery label
              </label>
              <input
                id="s-dlabel"
                disabled={!canEdit}
                value={deliveryLabel}
                onChange={(e) => setDeliveryLabel(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-amber-600 disabled:bg-slate-50"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="s-pkg" className="block text-xs font-semibold text-slate-700">
              Default pre-selected lens package
            </label>
            <select
              id="s-pkg"
              disabled={!canEdit}
              value={defaultPackageSlug}
              onChange={(e) => setDefaultPackageSlug(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-amber-600 disabled:bg-slate-50"
            >
              {packages.map((p) => (
                <option key={p.slug} value={p.slug}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 text-xs text-slate-600">
            Sample price preview:{" "}
            <strong className="text-slate-900 font-mono">
              {formatCurrency(1650, { currency, locale, roundWhole: roundWholePrices })}
            </strong>
          </div>

          {canEdit && (
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white px-5 py-2.5 text-sm font-semibold disabled:opacity-50 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              {saving ? "Saving…" : "Save settings"}
            </button>
          )}
        </form>
      )}
    </div>
  );
}

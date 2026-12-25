"use client";

import { useEffect, useState } from "react";
import { Copy, Check, RotateCw, Ban, AlertTriangle, Plus } from "lucide-react";
import {
  buildHtmlSnippet,
  buildNextJsSnippet,
  buildReactSnippet,
  getWidgetOrigin,
} from "@/lib/widget-snippets";
import { useDashboard } from "@/components/dashboard/DashboardContext";

interface WidgetRow {
  id: string;
  label: string;
  publicKey: string;
  status: "ACTIVE" | "REVOKED";
  minHeight: number;
  title: string;
  revokedAt: string | null;
  createdAt: string;
}

const TABS = ["Custom HTML", "WordPress", "WooCommerce", "Shopify", "React", "Next.js"] as const;

export default function WidgetInstallPage() {
  const { activeStore, canEdit } = useDashboard();
  const [widgets, setWidgets] = useState<WidgetRow[]>([]);
  const [tab, setTab] = useState<(typeof TABS)[number]>("Custom HTML");
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState<string | null>(null);

  const { origin: widgetOrigin, isLocalDev } = getWidgetOrigin();

  const load = () => {
    setLoading(true);
    fetch(`/api/tenants/${activeStore.id}/widgets`)
      .then((r) => r.json())
      .then((d) => setWidgets(d.widgets ?? []))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeStore.id]);

  const activeWidget = widgets.find((w) => w.status === "ACTIVE") ?? null;

  const snippet = !activeWidget
    ? ""
    : tab === "React"
      ? buildReactSnippet(widgetOrigin, activeWidget.publicKey)
      : tab === "Next.js"
        ? buildNextJsSnippet(widgetOrigin, activeWidget.publicKey)
        : buildHtmlSnippet({
            widgetOrigin,
            publicKey: activeWidget.publicKey,
            minHeight: activeWidget.minHeight,
            title: activeWidget.title,
          });

  async function copy(text: string) {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  async function regenerate(id: string) {
    if (!window.confirm("Regenerate widget key? The old key will be revoked immediately and existing embeds using it will stop working.")) return;
    const res = await fetch(`/api/tenants/${activeStore.id}/widgets/${id}/regenerate`, { method: "POST" });
    if (res.ok) {
      setMsg("New public widget key generated. Old key revoked.");
      load();
    }
  }

  async function revoke(id: string) {
    if (!window.confirm("Revoke this public widget key? Embedded calculators using it will stop loading immediately.")) return;
    const res = await fetch(`/api/tenants/${activeStore.id}/widgets/${id}/revoke`, { method: "POST" });
    if (res.ok) {
      setMsg("Widget key revoked.");
      load();
    }
  }

  async function createWidget() {
    const res = await fetch(`/api/tenants/${activeStore.id}/widgets`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        label: "Primary Website Widget",
        title: `${activeStore.name} — Lens Price Calculator`,
        minHeight: 640,
      }),
    });
    if (res.ok) {
      setMsg("Created a new active public widget key.");
      load();
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Widget installation</h1>
          <p className="text-sm text-slate-500 mt-1">
            Copy and paste your store-specific embed snippet. No source code access required.
          </p>
        </div>
        {canEdit && (
          <button
            type="button"
            onClick={createWidget}
            className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white px-4 py-2 text-xs font-semibold cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            New widget key
          </button>
        )}
      </div>

      {isLocalDev && (
        <div className="flex items-start gap-2.5 rounded-xl bg-amber-50 border border-amber-200 p-4 text-xs text-amber-900">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
          <div>
            <strong>Local development mode:</strong> Snippets below point to{" "}
            <code className="font-mono bg-white px-1 rounded">{widgetOrigin}</code>. Set{" "}
            <code className="font-mono bg-white px-1 rounded">NEXT_PUBLIC_WIDGET_ORIGIN</code> to your HTTPS production domain before giving snippets to customers.
          </div>
        </div>
      )}

      {msg && (
        <div role="status" className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-xs text-emerald-800">
          {msg}
        </div>
      )}

      {loading ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-6 text-sm text-slate-500">Loading widgets…</div>
      ) : (
        <>
          {activeWidget && (
            <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-bold uppercase tracking-wider text-slate-400">Active Public Key</div>
                  <div className="font-mono text-sm font-bold text-slate-900 mt-0.5">{activeWidget.publicKey}</div>
                </div>
                <button
                  type="button"
                  onClick={() => copy(snippet)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white px-4 py-2 text-xs font-semibold cursor-pointer"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  {copied ? "Copied!" : "Copy snippet"}
                </button>
              </div>

              {/* Platform Tabs */}
              <div className="flex flex-wrap gap-1.5 border-b border-slate-100 pb-3">
                {TABS.map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTab(t)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                      tab === t
                        ? "bg-amber-100 text-amber-900"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>

              <div className="text-xs text-slate-600">
                {tab === "Custom HTML" && "Working now — paste directly into any HTML page."}
                {tab === "WordPress" && "Working now — paste inside a Gutenberg Custom HTML block or Elementor HTML widget."}
                {tab === "WooCommerce" && "Working now as a standalone lens pricing calculator embed. Native cart sync is planned for a future release."}
                {tab === "Shopify" && "Working now — paste into Online Store → Themes → Customize → Custom Liquid section. Native checkout sync is planned."}
                {tab === "React" && "Working now — Client component wrapping window.LensOS.mount / unmount."}
                {tab === "Next.js" && "Working now — Client component using next/script (afterInteractive)."}
              </div>

              <pre className="overflow-x-auto rounded-xl bg-slate-950 p-4 text-xs font-mono text-teal-200">
                <code>{snippet}</code>
              </pre>
            </div>
          )}

          {/* Key List */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
            <h2 className="text-sm font-bold text-slate-900">All Widget Keys</h2>
            <div className="divide-y divide-slate-100">
              {widgets.map((w) => (
                <div key={w.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs">
                  <div>
                    <span className="font-semibold text-slate-900">{w.label}</span>
                    <span className={`ml-2 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      w.status === "ACTIVE" ? "bg-emerald-50 text-emerald-700 border border-emerald-200" : "bg-rose-50 text-rose-700 border border-rose-200"
                    }`}>
                      {w.status}
                    </span>
                    <div className="font-mono text-slate-500 mt-0.5">{w.publicKey}</div>
                  </div>
                  {canEdit && w.status === "ACTIVE" && (
                    <div className="flex items-center gap-2">
                      <button type="button" onClick={() => regenerate(w.id)} className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1 font-semibold hover:bg-slate-50 cursor-pointer">
                        <RotateCw className="w-3 h-3" /> Regenerate
                      </button>
                      <button type="button" onClick={() => revoke(w.id)} className="inline-flex items-center gap-1 rounded-lg border border-rose-200 text-rose-700 px-2.5 py-1 font-semibold hover:bg-rose-50 cursor-pointer">
                        <Ban className="w-3 h-3" /> Revoke
                      </button>
                    </div>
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

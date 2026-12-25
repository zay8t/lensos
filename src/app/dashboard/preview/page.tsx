"use client";

import { useEffect, useState } from "react";
import { Monitor, Smartphone } from "lucide-react";
import { useDashboard } from "@/components/dashboard/DashboardContext";

export default function WidgetPreviewPage() {
  const { activeStore } = useDashboard();
  const [publicKey, setPublicKey] = useState<string | null>(null);
  const [viewport, setViewport] = useState<"desktop" | "mobile">("desktop");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    fetch(`/api/tenants/${activeStore.id}/widgets`)
      .then((r) => r.json())
      .then((d) => {
        const list = (d.widgets ?? []) as Array<{ publicKey: string; status: string }>;
        setPublicKey(list.find((w) => w.status === "ACTIVE")?.publicKey ?? null);
      })
      .finally(() => setLoading(false));
  }, [activeStore.id]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Widget preview</h1>
          <p className="text-sm text-slate-500 mt-1">
            Live embedded preview loading your real database configuration inside an isolated iframe.
          </p>
        </div>
        <div className="inline-flex rounded-xl bg-slate-200/70 p-1 text-xs font-semibold">
          <button
            type="button"
            onClick={() => setViewport("desktop")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 cursor-pointer ${
              viewport === "desktop" ? "bg-white shadow-xs text-slate-900" : "text-slate-600"
            }`}
          >
            <Monitor className="w-3.5 h-3.5" /> Desktop
          </button>
          <button
            type="button"
            onClick={() => setViewport("mobile")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 cursor-pointer ${
              viewport === "mobile" ? "bg-white shadow-xs text-slate-900" : "text-slate-600"
            }`}
          >
            <Smartphone className="w-3.5 h-3.5" /> Mobile (390px)
          </button>
        </div>
      </div>

      {loading ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-6 text-sm text-slate-500">Loading preview…</div>
      ) : !publicKey ? (
        <div className="bg-white border border-dashed border-slate-300 rounded-2xl p-8 text-center text-sm text-slate-500">
          No active widget key exists for this store. Generate one under <strong>Widget installation</strong>.
        </div>
      ) : (
        <div className="flex justify-center">
          <div
            className={`bg-white border-2 border-dashed border-slate-300 rounded-2xl overflow-hidden shadow-sm transition-all ${
              viewport === "mobile" ? "w-[390px] max-w-full" : "w-full"
            }`}
          >
            <iframe
              key={publicKey}
              src={`/embed?key=${encodeURIComponent(publicKey)}&instanceId=dashboard-preview`}
              title="Live LensOS widget preview"
              className="w-full h-[980px] border-0 block"
            />
          </div>
        </div>
      )}
    </div>
  );
}

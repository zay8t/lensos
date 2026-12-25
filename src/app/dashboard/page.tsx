"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Circle,
  Layers,
  ShieldCheck,
  Code2,
  Table2,
  ArrowRight,
  Palette,
} from "lucide-react";
import { useDashboard } from "@/components/dashboard/DashboardContext";

interface OverviewStats {
  activePackages: number;
  verifiedDomains: number;
  pendingDomains: number;
  activeWidgets: number;
  rateVersion: string | null;
  currency: string;
}

export default function DashboardOverviewPage() {
  const { activeStore } = useDashboard();
  const [stats, setStats] = useState<OverviewStats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    Promise.all([
      fetch(`/api/tenants/${activeStore.id}/packages`).then((r) => r.json()),
      fetch(`/api/tenants/${activeStore.id}/domains`).then((r) => r.json()),
      fetch(`/api/tenants/${activeStore.id}/widgets`).then((r) => r.json()),
      fetch(`/api/tenants/${activeStore.id}/rate-sheet`).then((r) => r.json()),
      fetch(`/api/tenants/${activeStore.id}/settings`).then((r) => r.json()),
    ])
      .then(([pkgs, doms, wigs, rates, setts]) => {
        if (cancelled) return;
        const pkgList = (pkgs.packages ?? []) as Array<{ isActive: boolean }>;
        const domList = (doms.domains ?? []) as Array<{ status: string }>;
        const wigList = (wigs.widgets ?? []) as Array<{ status: string }>;
        setStats({
          activePackages: pkgList.filter((p) => p.isActive).length,
          verifiedDomains: domList.filter((d) => d.status === "VERIFIED").length,
          pendingDomains: domList.filter((d) => d.status === "PENDING").length,
          activeWidgets: wigList.filter((w) => w.status === "ACTIVE").length,
          rateVersion: rates.rateSheet?.version ?? null,
          currency: setts.settings?.currency ?? activeStore.currency,
        });
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeStore.id, activeStore.currency]);

  const checklist = [
    {
      label: "Configure store branding & headline",
      done: true,
      href: "/dashboard/branding",
    },
    {
      label: "Review active lens packages",
      done: (stats?.activePackages ?? 0) > 0,
      href: "/dashboard/packages",
    },
    {
      label: "Review or import your lens pricing sheet",
      done: Boolean(stats?.rateVersion),
      href: "/dashboard/pricing",
    },
    {
      label: "Add & verify your website domain",
      done: (stats?.verifiedDomains ?? 0) > 0,
      href: "/dashboard/domains",
    },
    {
      label: "Copy & install your widget snippet",
      done: (stats?.activeWidgets ?? 0) > 0,
      href: "/dashboard/widget",
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Overview</h1>
        <p className="text-sm text-slate-500 mt-1">
          Welcome back. Here is the live status of <strong>{activeStore.name}</strong>.
        </p>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Active Packages</span>
            <Layers className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-3xl font-bold text-slate-900 mt-2 tabular-nums">
            {loading ? "—" : (stats?.activePackages ?? 0)}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Rate Sheet Version</span>
            <Table2 className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-sm font-bold text-slate-900 mt-3 truncate">
            {loading ? "—" : (stats?.rateVersion ?? "None")}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">{stats?.currency ?? activeStore.currency}</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Verified Domains</span>
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-3xl font-bold text-slate-900 mt-2 tabular-nums">
            {loading ? "—" : (stats?.verifiedDomains ?? 0)}
          </div>
          {stats && stats.pendingDomains > 0 && (
            <div className="text-[11px] text-amber-700 mt-0.5">{stats.pendingDomains} pending verification</div>
          )}
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Active Widgets</span>
            <Code2 className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-3xl font-bold text-slate-900 mt-2 tabular-nums">
            {loading ? "—" : (stats?.activeWidgets ?? 0)}
          </div>
        </div>
      </div>

      {/* Onboarding Checklist */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
        <div>
          <h2 className="text-base font-bold text-slate-900">Launch Checklist</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Complete these steps to embed your lens calculator on your website without developer help.
          </p>
        </div>

        <div className="divide-y divide-slate-100">
          {checklist.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="flex items-center justify-between gap-3 py-3 hover:bg-slate-50 -mx-2 px-2 rounded-xl transition-colors"
            >
              <div className="flex items-center gap-3 text-sm">
                {item.done ? (
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                ) : (
                  <Circle className="w-5 h-5 text-slate-300 shrink-0" />
                )}
                <span className={item.done ? "text-slate-700 font-medium" : "text-slate-900 font-semibold"}>
                  {item.label}
                </span>
              </div>
              <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
            </Link>
          ))}
        </div>
      </div>

      {/* Quick Actions */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Link href="/dashboard/pricing" className="bg-white border border-slate-200 hover:border-amber-400 rounded-2xl p-5 transition-colors space-y-1.5">
          <Table2 className="w-5 h-5 text-amber-600" />
          <div className="text-sm font-bold text-slate-900">Edit prices or import CSV</div>
          <p className="text-xs text-slate-500">Update SPH/CYL matrices with full preview and rollback history.</p>
        </Link>
        <Link href="/dashboard/branding" className="bg-white border border-slate-200 hover:border-amber-400 rounded-2xl p-5 transition-colors space-y-1.5">
          <Palette className="w-5 h-5 text-amber-600" />
          <div className="text-sm font-bold text-slate-900">Match your store colors</div>
          <p className="text-xs text-slate-500">Customize headline, accent color, logo, and support note.</p>
        </Link>
        <Link href="/dashboard/widget" className="bg-white border border-slate-200 hover:border-amber-400 rounded-2xl p-5 transition-colors space-y-1.5">
          <Code2 className="w-5 h-5 text-amber-600" />
          <div className="text-sm font-bold text-slate-900">Get install snippet</div>
          <p className="text-xs text-slate-500">Copy-paste code for HTML, WordPress, Shopify, React, and Next.js.</p>
        </Link>
      </div>
    </div>
  );
}

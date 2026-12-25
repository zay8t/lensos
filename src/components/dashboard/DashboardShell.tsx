"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Store,
  Palette,
  Globe2,
  Layers,
  Table2,
  ShieldCheck,
  Code2,
  Eye,
  UserCog,
  LogOut,
  Menu,
  X,
  Glasses,
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  DashboardProvider,
  useDashboard,
  type DashboardStoreSummary,
  type DashboardUserSummary,
} from "./DashboardContext";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
  { href: "/dashboard/store", label: "Store profile", icon: Store },
  { href: "/dashboard/branding", label: "Branding", icon: Palette },
  { href: "/dashboard/settings", label: "Currency & locale", icon: Globe2 },
  { href: "/dashboard/packages", label: "Lens packages", icon: Layers },
  { href: "/dashboard/pricing", label: "Pricing management", icon: Table2 },
  { href: "/dashboard/domains", label: "Website domains", icon: ShieldCheck },
  { href: "/dashboard/widget", label: "Widget installation", icon: Code2 },
  { href: "/dashboard/preview", label: "Widget preview", icon: Eye },
  { href: "/dashboard/account", label: "Account settings", icon: UserCog },
];

function ShellChrome({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, stores, activeStore, setActiveStoreId } = useDashboard();
  const [mobileOpen, setMobileOpen] = useState(false);

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  const navContent = (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between px-4 py-4 border-b border-slate-200">
        <Link href="/dashboard" className="flex items-center gap-2 font-bold text-slate-900">
          <span className="w-8 h-8 rounded-lg bg-amber-600 text-white flex items-center justify-center">
            <Glasses className="w-4 h-4" />
          </span>
          <span>LensOS</span>
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="lg:hidden p-1.5 rounded-lg hover:bg-slate-100"
          aria-label="Close navigation"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Store Switcher */}
      <div className="px-3 py-3 border-b border-slate-100">
        <label htmlFor="store-switcher" className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 px-1 mb-1">
          Active Optical Store
        </label>
        <select
          id="store-switcher"
          value={activeStore.id}
          onChange={(e) => setActiveStoreId(e.target.value)}
          className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-semibold text-slate-800 outline-none focus:border-amber-600"
        >
          {stores.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name} ({s.currency})
            </option>
          ))}
        </select>
        <div className="flex items-center justify-between px-1 mt-1.5 text-[10px] text-slate-500">
          <span>Role: <strong className="text-slate-700">{activeStore.role}</strong></span>
          {activeStore.isDemo && (
            <span className="rounded bg-amber-100 px-1.5 py-0.5 font-bold text-amber-800">
              DEMO
            </span>
          )}
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto px-2 py-3 space-y-0.5" aria-label="Dashboard navigation">
        {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
          const active = pathname === href;
          return (
            <Link
              key={href}
              href={href}
              onClick={() => setMobileOpen(false)}
              className={cn(
                "flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium transition-colors",
                active
                  ? "bg-amber-50 text-amber-900 font-semibold border border-amber-200/70"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900",
              )}
            >
              <Icon className={cn("w-4 h-4 shrink-0", active ? "text-amber-600" : "text-slate-400")} />
              <span className="truncate">{label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-slate-200 p-3 space-y-2">
        <div className="px-2">
          <div className="text-xs font-semibold text-slate-800 truncate">{user.name}</div>
          <div className="text-[11px] text-slate-500 truncate">{user.email}</div>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="w-full flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          Sign out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 bg-white border-r border-slate-200 sticky top-0 h-screen">
        {navContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-900/40" onClick={() => setMobileOpen(false)} />
          <aside className="relative w-64 max-w-[85vw] bg-white h-full shadow-xl">
            {navContent}
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 bg-white/90 backdrop-blur border-b border-slate-200 px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 -ml-2 rounded-lg hover:bg-slate-100"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="text-sm font-semibold text-slate-900 truncate">
              {activeStore.name}
            </div>
          </div>
          <Link
            href="/dashboard/preview"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-slate-400 shrink-0"
          >
            <Eye className="w-3.5 h-3.5 text-amber-600" />
            Preview widget
          </Link>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}

export default function DashboardShell({
  user,
  stores,
  children,
}: {
  user: DashboardUserSummary;
  stores: DashboardStoreSummary[];
  children: ReactNode;
}) {
  return (
    <DashboardProvider user={user} stores={stores}>
      <ShellChrome>{children}</ShellChrome>
    </DashboardProvider>
  );
}

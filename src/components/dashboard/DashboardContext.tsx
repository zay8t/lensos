"use client";

import { createContext, useContext, useState, useEffect, type ReactNode } from "react";
import type { MembershipRole } from "@prisma/client";

export interface DashboardStoreSummary {
  id: string;
  slug: string;
  name: string;
  role: MembershipRole;
  isDemo: boolean;
  currency: string;
}

export interface DashboardUserSummary {
  id: string;
  name: string;
  email: string;
}

interface DashboardContextValue {
  user: DashboardUserSummary;
  stores: DashboardStoreSummary[];
  activeStore: DashboardStoreSummary;
  setActiveStoreId: (id: string) => void;
  canEdit: boolean;
}

const DashboardContext = createContext<DashboardContextValue | null>(null);

export function DashboardProvider({
  user,
  stores,
  children,
}: {
  user: DashboardUserSummary;
  stores: DashboardStoreSummary[];
  children: ReactNode;
}) {
  const [activeStoreId, setActiveStoreIdState] = useState(stores[0]?.id ?? "");

  useEffect(() => {
    try {
      const saved = window.sessionStorage.getItem("lensos_active_store");
      if (saved && stores.some((s) => s.id === saved)) {
        setActiveStoreIdState(saved);
      }
    } catch {
      // ignore storage errors
    }
  }, [stores]);

  const setActiveStoreId = (id: string) => {
    setActiveStoreIdState(id);
    try {
      window.sessionStorage.setItem("lensos_active_store", id);
    } catch {
      // ignore
    }
  };

  const activeStore = stores.find((s) => s.id === activeStoreId) ?? stores[0]!;
  const canEdit = activeStore.role === "OWNER" || activeStore.role === "ADMIN";

  return (
    <DashboardContext.Provider
      value={{ user, stores, activeStore, setActiveStoreId, canEdit }}
    >
      {children}
    </DashboardContext.Provider>
  );
}

export function useDashboard() {
  const ctx = useContext(DashboardContext);
  if (!ctx) {
    throw new Error("useDashboard must be used within DashboardProvider.");
  }
  return ctx;
}

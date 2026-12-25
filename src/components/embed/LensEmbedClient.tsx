"use client";

import { useEffect, useRef } from "react";
import LensCalculator from "@/components/calculator/LensCalculator";
import type { TenantConfig } from "@/core/tenant/types";

export interface LensEmbedClientProps {
  tenant: TenantConfig;
  /** Server-validated parent origin permitted for postMessage. Null disables postMessage. */
  targetOrigin: string | null;
  /** Unique identifier assigned by widget.js so multiple instances never collide. */
  instanceId: string;
}

/**
 * Embedded widget shell that wraps LensCalculator and reports its exact rendered height
 * to the host loader strictly via origin-validated postMessage (never "*").
 */
export default function LensEmbedClient({
  tenant,
  targetOrigin,
  instanceId,
}: LensEmbedClientProps) {
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const node = rootRef.current;
    if (!node || !targetOrigin || window.parent === window) return;

    let lastHeight = 0;

    const sendHeight = (type: "lensos:ready" | "lensos:resize") => {
      const measured = Math.ceil(node.getBoundingClientRect().height);
      if (measured <= 0) return;
      if (type === "lensos:resize" && Math.abs(measured - lastHeight) < 2) return;
      lastHeight = measured;
      window.parent.postMessage(
        {
          type,
          instanceId,
          height: measured,
          widgetKey: tenant.slug,
        },
        targetOrigin,
      );
    };

    sendHeight("lensos:ready");

    const observer =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(() => sendHeight("lensos:resize"))
        : null;
    observer?.observe(node);

    const onWindowResize = () => sendHeight("lensos:resize");
    window.addEventListener("resize", onWindowResize);

    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", onWindowResize);
    };
  }, [targetOrigin, instanceId, tenant.slug]);

  return (
    <div ref={rootRef} className="w-full bg-white" data-lensos-instance={instanceId}>
      <LensCalculator tenant={tenant} embedded />
      <footer className="border-t border-slate-100 px-4 py-2.5 text-center text-[11px] text-slate-400">
        Powered by <span className="font-semibold text-slate-600">LensOS</span>
      </footer>
    </div>
  );
}

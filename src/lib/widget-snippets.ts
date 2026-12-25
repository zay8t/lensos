export function getWidgetOrigin(): { origin: string; isLocalDev: boolean } {
  const configured =
    process.env.NEXT_PUBLIC_WIDGET_ORIGIN?.trim() ||
    process.env.NEXT_PUBLIC_APP_URL?.trim() ||
    "";

  if (configured) {
    try {
      const parsed = new URL(configured);
      const isLocal =
        parsed.hostname === "localhost" ||
        parsed.hostname === "127.0.0.1" ||
        parsed.hostname === "[::1]";
      return { origin: parsed.origin, isLocalDev: isLocal };
    } catch {
      // fall through
    }
  }

  return { origin: "https://YOUR_LENSOS_DOMAIN", isLocalDev: false };
}

export function buildHtmlSnippet(options: {
  widgetOrigin: string;
  publicKey: string;
  containerId?: string;
  minHeight?: number;
  title?: string;
}): string {
  const containerId = options.containerId ?? "lensos-calculator";
  const attrs = [
    `  src="${options.widgetOrigin}/widget.js"`,
    `  data-lensos-key="${options.publicKey}"`,
    `  data-container="#${containerId}"`,
  ];
  if (options.minHeight && options.minHeight !== 640) {
    attrs.push(`  data-min-height="${options.minHeight}"`);
  }
  if (options.title) {
    attrs.push(`  data-title="${options.title.replace(/"/g, "&quot;")}"`);
  }

  return `<div id="${containerId}"></div>\n\n<script\n${attrs.join("\n")}>\n</script>`;
}

export function buildReactSnippet(widgetOrigin: string, publicKey: string): string {
  return `"use client";

import { useEffect, useRef } from "react";

export function LensOSCalculator() {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const widgetSrc = "${widgetOrigin}/widget.js";
    let instanceId: string | null = null;

    const mount = () => {
      const api = (window as unknown as { LensOS?: { mount: (o: Record<string, unknown>) => string | null; unmount: (id: string) => void } }).LensOS;
      if (api && containerRef.current) {
        instanceId = api.mount({
          key: "${publicKey}",
          container: containerRef.current,
          widgetSrc,
        });
      }
    };

    if ((window as unknown as { LensOS?: unknown }).LensOS) {
      mount();
    } else {
      const script = document.createElement("script");
      script.src = widgetSrc;
      script.async = true;
      script.addEventListener("load", mount, { once: true });
      document.head.appendChild(script);
    }

    return () => {
      const api = (window as unknown as { LensOS?: { unmount: (id: string) => void } }).LensOS;
      if (instanceId && api) api.unmount(instanceId);
    };
  }, []);

  return <div ref={containerRef} />;
}`;
}

export function buildNextJsSnippet(widgetOrigin: string, publicKey: string): string {
  return `"use client";

import Script from "next/script";
import { useEffect, useRef } from "react";

export function LensOSCalculator() {
  const containerRef = useRef<HTMLDivElement>(null);
  const instanceRef = useRef<string | null>(null);

  const tryMount = () => {
    const api = (window as unknown as { LensOS?: { mount: (o: Record<string, unknown>) => string | null; unmount: (id: string) => void } }).LensOS;
    if (!containerRef.current || !api || instanceRef.current) return;
    instanceRef.current = api.mount({
      key: "${publicKey}",
      container: containerRef.current,
      widgetSrc: "${widgetOrigin}/widget.js",
    });
  };

  useEffect(() => {
    tryMount();
    return () => {
      const api = (window as unknown as { LensOS?: { unmount: (id: string) => void } }).LensOS;
      if (instanceRef.current && api) {
        api.unmount(instanceRef.current);
        instanceRef.current = null;
      }
    };
  }, []);

  return (
    <>
      <div ref={containerRef} />
      <Script
        src="${widgetOrigin}/widget.js"
        strategy="afterInteractive"
        onLoad={tryMount}
      />
    </>
  );
}`;
}

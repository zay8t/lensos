"use client";

import { useEffect, useRef } from "react";

export interface EmbedScriptLoaderProps {
  /** Public widget key passed as data-lensos-key. */
  widgetKey: string;
  /** Target container selector passed as data-container. */
  containerSelector: string;
  /** Script URL (defaults to same-origin /widget.js for local demo). */
  scriptSrc?: string;
  /** Optional iframe title. */
  title?: string;
}

/**
 * Injects the real `public/widget.js` script tag into the DOM so the demo storefront
 * executes the exact same embed path an external HTML / WordPress / Shopify site uses.
 */
export default function EmbedScriptLoader({
  widgetKey,
  containerSelector,
  scriptSrc = "/widget.js",
  title,
}: EmbedScriptLoaderProps) {
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const holder = hostRef.current;
    if (!holder) return;

    const script = document.createElement("script");
    script.src = scriptSrc;
    script.async = true;
    script.setAttribute("data-lensos-key", widgetKey);
    script.setAttribute("data-container", containerSelector);
    if (title) script.setAttribute("data-title", title);

    holder.appendChild(script);

    return () => {
      // Clean up on unmount / StrictMode remount so repeated dev renders stay crisp.
      if (script.parentNode === holder) holder.removeChild(script);
      const container = document.querySelector<HTMLElement>(containerSelector);
      const mountedId = container?.getAttribute("data-lensos-mounted");
      const api = (window as unknown as { LensOS?: { unmount?: (id: string) => void } }).LensOS;
      if (mountedId && api?.unmount) {
        api.unmount(mountedId);
      } else if (container) {
        container.innerHTML = "";
        container.removeAttribute("data-lensos-mounted");
      }
    };
  }, [widgetKey, containerSelector, scriptSrc, title]);

  return <div ref={hostRef} className="hidden" aria-hidden="true" />;
}

# LensOS Widget Installation Guides

> **Current Status (Phase 1.5):** The embeddable iframe loader (`widget.js`), `/embed` route, origin-validated `postMessage` height resizing, and public demo keys (`demo_public_key`, `demo_usd_key`) work locally. Production domain hosting, a tenant database, self-serve key issuance, and e-commerce cart syncing are **planned for Phase 2+**.

Replace `http://localhost:3000` with your production LensOS domain once deployed, and replace `demo_public_key` with your tenant's public widget key.

---

## Integration Status Matrix

| Platform | Basic Embed (Price Calculator) | Native Store / Cart Sync |
| --- | --- | --- |
| Custom HTML | Working now | N/A |
| WordPress | Working now | N/A |
| WooCommerce | Working now | Planned |
| Shopify | Working now | Planned |
| React | Working now | Planned (SDK wrapper) |
| Next.js | Working now | Planned (SDK wrapper) |

---

## 1. Custom HTML — *Working now*

Paste this snippet wherever you want the calculator to appear:

```html
<div id="lensos-calculator"></div>

<script
  src="http://localhost:3000/widget.js"
  data-lensos-key="demo_public_key"
  data-container="#lensos-calculator">
</script>
```

### Optional attributes
| Attribute | Default | Purpose |
| --- | --- | --- |
| `data-lensos-key` | *(required)* | Public tenant widget identifier (`4–64` alphanumeric, `_`, `-`). |
| `data-container` | `#lensos-calculator` | CSS selector of the host element to mount into. |
| `data-min-height` | `640` | Initial iframe height in pixels before auto-resize fires. |
| `data-title` | `LensOS Lens Pricing Calculator` | Accessible `title` attribute for screen readers. |

### Multiple calculators on one page
Use distinct container IDs and script tags:

```html
<div id="calc-one"></div>
<script src="http://localhost:3000/widget.js" data-lensos-key="demo_public_key" data-container="#calc-one"></script>

<div id="calc-two"></div>
<script src="http://localhost:3000/widget.js" data-lensos-key="demo_usd_key" data-container="#calc-two"></script>
```

---

## 2. WordPress — *Working now*

1. Edit the page or post in the WordPress Block Editor (Gutenberg).
2. Add a **Custom HTML** block.
3. Paste the installation snippet above.
4. Preview and publish. Your theme's CSS will not affect the calculator because it renders inside an isolated iframe.

*Classic Editor / Elementor / Divi:* use the **HTML** widget or **Code** module and paste the same snippet.

---

## 3. WooCommerce — *Working now (standalone embed)*

**Working now:** Embed the calculator on a dedicated "Lens Pricing Guide" page, or inside a product description/tab using a **Custom HTML** block (or Elementor HTML widget).

**Planned:** Official WooCommerce plugin to pass the selected frame ID, add calculated lens fees directly to the WooCommerce cart, and attach prescription details to orders.

---

## 4. Shopify — *Working now (standalone embed)*

**Working now:**
1. Go to **Online Store → Themes → Customize**.
2. Open the page where you want the calculator (e.g., a new "Lens Pricing" page template).
3. Click **Add section → Custom Liquid**.
4. Paste the installation snippet and click **Save**.

**Planned:** Shopify App / Theme App Extension to link frame variants and attach calculated lens charges and prescriptions directly to Shopify checkout.

---

## 5. React — *Working now (script loader + programmatic API)*

Use the lightweight `window.LensOS.mount` / `unmount` API inside `useEffect` so React StrictMode and client-side route transitions clean up properly:

```tsx
import { useEffect, useRef } from "react";

declare global {
  interface Window {
    LensOS?: {
      mount: (options: {
        key: string;
        container: HTMLElement | string;
        minHeight?: number;
        title?: string;
        widgetSrc?: string;
      }) => string | null;
      unmount: (instanceId: string) => void;
    };
  }
}

export function LensOSWidget({ widgetKey }: { widgetKey: string }) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const scriptSrc = "http://localhost:3000/widget.js";
    let instanceId: string | null = null;

    const mountNow = () => {
      if (window.LensOS && containerRef.current) {
        instanceId = window.LensOS.mount({
          key: widgetKey,
          container: containerRef.current,
          widgetSrc,
        });
      }
    };

    if (window.LensOS) {
      mountNow();
    } else {
      const script = document.createElement("script");
      script.src = scriptSrc;
      script.async = true;
      script.addEventListener("load", mountNow, { once: true });
      document.head.appendChild(script);
    }

    return () => {
      if (instanceId) window.LensOS?.unmount(instanceId);
    };
  }, [widgetKey]);

  return <div ref={containerRef} />;
}
```

**Planned:** Published `@lensos/react` npm package with TypeScript types and quote callback hooks.

---

## 6. Next.js — *Working now (Client Component)*

Mark the wrapper component with `"use client"` and reuse the React pattern above, or load the script with `next/script` (`strategy="afterInteractive"`).

```tsx
"use client";

import Script from "next/script";
import { useEffect, useRef } from "react";

export function LensOSEmbed({ widgetKey }: { widgetKey: string }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const instanceRef = useRef<string | null>(null);

  const tryMount = () => {
    if (!containerRef.current || !window.LensOS || instanceRef.current) return;
    instanceRef.current = window.LensOS.mount({
      key: widgetKey,
      container: containerRef.current,
      widgetSrc: "http://localhost:3000/widget.js",
    });
  };

  useEffect(() => {
    tryMount();
    return () => {
      if (instanceRef.current) {
        window.LensOS?.unmount(instanceRef.current);
        instanceRef.current = null;
      }
    };
  }, [widgetKey]);

  return (
    <>
      <div ref={containerRef} />
      <Script
        src="http://localhost:3000/widget.js"
        strategy="afterInteractive"
        onLoad={tryMount}
      />
    </>
  );
}
```

**Planned:** Official `@lensos/nextjs` wrapper with Server Component metadata helpers and quote events.

---

## Security Notes

- Only **public** widget keys (`data-lensos-key`) go into client HTML. Never put secret API keys or database credentials in the embed snippet.
- In Phase 1.5, the local demo allows only `http://localhost:3000` and `http://127.0.0.1:3000` in the `postMessage` origin allowlist (`src/core/tenant/widget-registry.ts`).
- `widget.js` validates `event.origin`, `event.source === iframe.contentWindow`, `instanceId`, message `type`, and clamps height to `180–8000` px.
- `/embed` rejects missing, malformed, or unknown keys without falling back to another tenant.
- Prescription slip photos are scanned locally in the browser using Tesseract.js and are **not** uploaded or persisted.

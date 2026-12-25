import { DEFAULT_LENS_PACKAGES } from "@/core/packages/catalog";
import { DEFAULT_TENANT_CONFIG } from "./default-tenant";
import type { TenantConfig } from "./types";

/** Strict public widget key pattern: alphanumeric, underscores, hyphens, 4–64 chars. */
export const WIDGET_KEY_PATTERN = /^[a-zA-Z0-9_-]{4,64}$/;

export interface WidgetRegistryEntry {
  publicKey: string;
  /** Whether this entry is a synthetic local demo tenant rather than a production DB record. */
  isDemo: boolean;
  /** Allowed host origins permitted to embed this widget. Empty array = disallowed; "*" = unrestricted demo only. */
  allowedOrigins: readonly string[];
  /** Strictly public tenant configuration (never include secrets, API keys, or internal tokens). */
  tenant: TenantConfig;
}

/**
 * Secondary synthetic USD demo configuration solely to demonstrate multi-instance /
 * multi-tenant isolation in local development. Does NOT alter the preserved PKR lab rate sheet.
 */
const DEMO_USD_TENANT_CONFIG: TenantConfig = {
  id: "demo-northstar-usd",
  slug: "northstar-demo-usd",
  currency: "USD",
  locale: "en-US",
  roundWholePrices: false,
  defaultPackageId: "sv-156-bluecut",
  branding: {
    businessName: "Northstar Optical (Sample USD Demo)",
    headline: "Prescription Lens Estimator",
    accentColor: "#0f766e",
    accentHoverColor: "#115e59",
    supportNote: "Demo sample rates only — confirm final order quotes with your optician.",
  },
  delivery: {
    fee: 12,
    label: "shipping",
  },
  packages: DEFAULT_LENS_PACKAGES,
  rateSheet: {
    version: "demo-usd-sample-v1",
    sphRanges: [
      [0, 0],
      [0.25, 2],
      [2.25, 4],
      [4.25, 6],
      [6.25, 8],
    ],
    svPlusRanges: [
      [0.25, 2],
      [2.25, 4],
      [4.25, 6],
      [6.25, 8],
    ],
    progressivePlusRanges: [
      [0.25, 2.5],
      [2.75, 6],
    ],
    cylRanges: [
      [0, 0],
      [0.25, 2],
      [2.25, 4],
    ],
    progressiveRules: {
      ultraThinOnlyBeyondSph: -8,
      ultraThinFromSph: -4.25,
      ultraThinPackageId: "sv-167-shmc",
      clearPackageId: "progressive-freeform",
    },
    tables: {
      "progressive-freeform__sv": {
        minus: [
          [49, 49, 69],
          [49, 49, 69],
          [59, 59, 79],
          [79, 79, 99],
          [99, 99, 129],
        ],
        plus: [
          [49, 49, 69],
          [59, 59, 79],
          [79, 79, 99],
          [99, 99, 129],
        ],
      },
      "progressive-freeform__pr": {
        minus: [
          [139, 159, 189],
          [139, 159, 189],
          [159, 179, 209],
          [179, 199, 229],
          [199, 219, "NA"],
        ],
        plus: [
          [139, 159, 189],
          [169, 189, 219],
        ],
      },
      "sv-156-bluecut__sv": {
        minus: [
          [69, 69, 89],
          [69, 69, 89],
          [79, 79, 99],
          [99, 99, 119],
          [119, 119, 149],
        ],
        plus: [
          [69, 69, 89],
          [79, 79, 99],
          [99, 99, 119],
          [119, 119, 149],
        ],
      },
      "sv-156-bluecut__pr": {
        minus: [
          [159, 179, 209],
          [159, 179, 209],
          [179, 199, 229],
          [199, 219, 249],
          [219, 239, "NA"],
        ],
        plus: [
          [159, 179, 209],
          [189, 209, 239],
        ],
      },
      "sv-156-photogrey__sv": {
        minus: [
          [79, 79, 99],
          [79, 79, 99],
          [89, 89, 109],
          [109, 109, 129],
          [129, 129, 159],
        ],
        plus: [
          [79, 79, 99],
          [89, 89, 109],
          [109, 109, 129],
          [129, 129, 159],
        ],
      },
      "sv-156-photogrey__pr": {
        minus: [
          [169, 189, 219],
          [169, 189, 219],
          [189, 209, 239],
          [209, 229, 259],
          [229, 249, "NA"],
        ],
        plus: [
          [169, 189, 219],
          [199, 219, 249],
        ],
      },
      "sv-156-photogrey-bluecut__sv": {
        minus: [
          [99, 99, 119],
          [99, 99, 119],
          [109, 109, 129],
          [129, 129, 149],
          [149, 149, "NA"],
        ],
        plus: [
          [99, 99, 119],
          [109, 109, 129],
          [129, 129, 149],
          [149, 149, "NA"],
        ],
      },
      "sv-156-photogrey-bluecut__pr": {
        minus: [
          [189, 209, 239],
          [189, 209, 239],
          [209, 229, 259],
          [229, 249, 279],
          [249, 269, "NA"],
        ],
        plus: [
          [189, 209, 239],
          [219, 239, 269],
        ],
      },
      "sv-167-shmc__sv": {
        minus: [
          ["NA", "NA", "NA"],
          ["NA", "NA", "NA"],
          ["NA", "NA", "NA"],
          [119, 129, 159],
          [139, 149, 179],
        ],
        plus: [
          ["NA", "NA", "NA"],
          ["NA", "NA", "NA"],
          [119, 129, 159],
          [139, 149, 179],
        ],
      },
      "sv-167-shmc__pr": {
        minus: [
          ["NA", "NA", "NA"],
          ["NA", "NA", "NA"],
          ["NA", "NA", "NA"],
          [219, 239, 269],
          [249, 269, 299],
        ],
        plus: [
          ["NA", "NA", "NA"],
          ["NA", "NA", "NA"],
        ],
      },
    },
  },
};

/**
 * Local static allowlist of public demo widgets.
 *
 * NOTE: This is NOT a production multi-tenant API or database. In Phase 2, these
 * entries will be loaded server-side from the tenant database using the public key
 * and enforced with per-tenant CSP `frame-ancestors` headers.
 */
const DEMO_WIDGET_REGISTRY: Readonly<Record<string, WidgetRegistryEntry>> = {
  demo_public_key: {
    publicKey: "demo_public_key",
    isDemo: true,
    // Local dev demo allows localhost/127.0.0.1 origins only (no wildcard).
    allowedOrigins: ["http://localhost:3000", "http://127.0.0.1:3000"],
    tenant: {
      ...DEFAULT_TENANT_CONFIG,
      branding: {
        ...DEFAULT_TENANT_CONFIG.branding,
        businessName: "LensOS Demo Optical",
      },
    },
  },
  demo_usd_key: {
    publicKey: "demo_usd_key",
    isDemo: true,
    allowedOrigins: ["http://localhost:3000", "http://127.0.0.1:3000"],
    tenant: DEMO_USD_TENANT_CONFIG,
  },
};

/** Validates format of a public widget key before lookup. */
export function isValidWidgetKeyFormat(key: string | null | undefined): key is string {
  return typeof key === "string" && WIDGET_KEY_PATTERN.test(key);
}

/**
 * Looks up a public widget entry by its public key.
 * Returns null for missing, malformed, or unknown keys (never falls back to another tenant).
 */
export function resolveWidgetEntry(key: string | null | undefined): WidgetRegistryEntry | null {
  if (!isValidWidgetKeyFormat(key)) return null;
  // Use Object.hasOwn so prototype keys like "constructor" or "__proto__" are rejected.
  if (!Object.hasOwn(DEMO_WIDGET_REGISTRY, key)) return null;
  return DEMO_WIDGET_REGISTRY[key];
}

/** Validates an http/https origin string and verifies it is permitted by the entry's allowlist. */
export function validateHostOrigin(
  candidateOrigin: string | null | undefined,
  allowedOrigins: readonly string[],
): string | null {
  if (!candidateOrigin || typeof candidateOrigin !== "string") return null;
  let normalized: string;
  try {
    const parsed = new URL(candidateOrigin);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
    normalized = parsed.origin;
  } catch {
    return null;
  }

  if (allowedOrigins.includes(normalized)) return normalized;
  return null;
}

/** Lists known demo widget keys for developer diagnostics and automated tests. */
export function listDemoWidgetKeys(): readonly string[] {
  return Object.keys(DEMO_WIDGET_REGISTRY);
}

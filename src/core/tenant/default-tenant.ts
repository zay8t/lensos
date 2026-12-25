import { DEFAULT_LENS_PACKAGES } from "@/core/packages/catalog";
import { DEFAULT_LENS_RATE_SHEET } from "@/core/pricing/rate-sheet";
import type { TenantConfig } from "./types";

/**
 * Default neutral LensOS tenant configuration.
 *
 * Uses the exact preserved lab rate sheet (lab-rates-2026-12-06) in PKR with no
 * storefront branding, checkout routes, or invented prices. Future tenants can
 * supply their own currency, locale, delivery fee, branding, packages, and rate sheet.
 */
export const DEFAULT_TENANT_CONFIG: TenantConfig = {
  id: "lensos-default",
  slug: "default",
  currency: "PKR",
  locale: "en-PK",
  roundWholePrices: true,
  defaultPackageId: "sv-156-bluecut",
  branding: {
    businessName: "LensOS",
    headline: "Lens Guide & Price Calculator",
    accentColor: "#d97706",
    accentHoverColor: "#b45309",
    supportNote: "Your optical lab confirms special quotes and order arrangements before lenses are made.",
  },
  delivery: {
    fee: 250,
    label: "delivery",
  },
  packages: DEFAULT_LENS_PACKAGES,
  rateSheet: DEFAULT_LENS_RATE_SHEET,
};

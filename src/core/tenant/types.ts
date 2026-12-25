import type { LensPackageDefinition } from "@/core/packages/types";
import type { LensRateSheet } from "@/core/pricing/types";

export interface TenantBranding {
  /** Optical business display name shown in the calculator shell. */
  businessName: string;
  /** Calculator heading. */
  headline: string;
  /** Optional business logo URL. */
  logoUrl?: string;
  /** Primary brand accent hex color (injected via CSS custom property). */
  accentColor: string;
  /** Darker hover/text-safe accent shade. */
  accentHoverColor: string;
  /** Optional storefront support message shown in the quote summary. */
  supportNote: string;
}

export interface TenantDeliveryConfig {
  /** Fixed delivery charge in the tenant's currency. Set `null` to omit delivery messaging. */
  fee: number | null;
  /** Optional label (e.g., "Standard shipping"). */
  label?: string;
}

export interface TenantCtaConfig {
  /** Label for the optional next-step action button. */
  label: string;
  /** Optional target URL template. If omitted, no external storefront link is rendered. */
  href?: string;
}

export interface TenantConfig {
  /** Unique tenant identifier (used for future multi-tenant DB lookup). */
  id: string;
  /** URL slug for future subdomain/path routing. */
  slug: string;
  /** ISO 4217 currency code (e.g. PKR, USD, EUR, GBP, AED). */
  currency: string;
  /** BCP 47 formatting locale (e.g. en-PK, en-US, en-GB, de-DE). */
  locale: string;
  /** Round formatted prices to whole units (e.g. true for PKR, false for USD/EUR/GBP). */
  roundWholePrices?: boolean;
  /** Default package ID selected on first load. */
  defaultPackageId: string;
  /** Business branding & theme tokens. */
  branding: TenantBranding;
  /** Delivery charge configuration. */
  delivery: TenantDeliveryConfig;
  /** Optional call-to-action configuration (null/undefined keeps calculator standalone). */
  cta?: TenantCtaConfig;
  /** Tenant-specific lens packages. */
  packages: readonly LensPackageDefinition[];
  /** Tenant-specific rate sheet matrices and progressive rules. */
  rateSheet: LensRateSheet;
}

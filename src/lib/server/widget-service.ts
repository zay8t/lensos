import type { LensPackageDefinition } from "@/core/packages/types";
import type { DiopterRange, LensRateSheet, LensRateTable } from "@/core/pricing/types";
import type { TenantConfig } from "@/core/tenant/types";
import { isValidWidgetKeyFormat } from "@/core/tenant/widget-registry";
import { prisma } from "./db";

export interface PublicWidgetResolution {
  widgetId: string;
  publicKey: string;
  title: string;
  minHeight: number;
  isDemo: boolean;
  /** Verified origin strings permitted to frame this widget (e.g. "https://shop.example.com"). */
  allowedOrigins: string[];
  /** Strictly public minimal config required to render LensCalculator. Zero private fields! */
  config: TenantConfig;
}

/** Converts a Prisma LensRateSheet row back into the pure core `LensRateSheet` interface. */
export function mapRateSheetRow(row: {
  version: string;
  sphRangesJson: unknown;
  svPlusRangesJson: unknown;
  progressivePlusRangesJson: unknown;
  cylRangesJson: unknown;
  progressiveRulesJson: unknown;
  tablesJson: unknown;
}): LensRateSheet {
  return {
    version: row.version,
    sphRanges: row.sphRangesJson as readonly DiopterRange[],
    svPlusRanges: row.svPlusRangesJson as readonly DiopterRange[],
    progressivePlusRanges: row.progressivePlusRangesJson as readonly DiopterRange[],
    cylRanges: row.cylRangesJson as readonly DiopterRange[],
    progressiveRules: row.progressiveRulesJson as LensRateSheet["progressiveRules"],
    tables: row.tablesJson as Readonly<Record<string, LensRateTable>>,
  };
}

/**
 * Database-backed public widget resolver.
 *
 * Security invariants:
 * - Rejects malformed, unknown, or revoked widget keys (returns null — never falls back).
 * - Rejects suspended tenants.
 * - Exposes ONLY minimal public fields required for the calculator.
 * - Only returns VERIFIED domains (or explicitly flagged demo localhost entries when
 *   ALLOW_DEMO_LOCALHOST_ORIGINS="true" in development).
 */
export async function resolvePublicWidgetByKey(
  key: string | null | undefined,
): Promise<PublicWidgetResolution | null> {
  if (!isValidWidgetKeyFormat(key)) return null;

  const widget = await prisma.widget.findUnique({
    where: { publicKey: key },
    select: {
      id: true,
      publicKey: true,
      status: true,
      title: true,
      minHeight: true,
      tenant: {
        select: {
          id: true,
          slug: true,
          name: true,
          status: true,
          isDemo: true,
          branding: {
            select: {
              businessName: true,
              headline: true,
              logoUrl: true,
              accentColor: true,
              accentHoverColor: true,
              supportNote: true,
            },
          },
          settings: {
            select: {
              currency: true,
              locale: true,
              roundWholePrices: true,
              deliveryFee: true,
              deliveryLabel: true,
              defaultPackageSlug: true,
              ctaLabel: true,
              ctaHref: true,
            },
          },
          packages: {
            where: { isActive: true },
            orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
            select: {
              slug: true,
              code: true,
              name: true,
              indexLabel: true,
              indexNumber: true,
              badge: true,
              description: true,
              idealRange: true,
              coating: true,
              quoteCoatingLabel: true,
              features: true,
            },
          },
          rateSheets: {
            where: { isActive: true },
            orderBy: { createdAt: "desc" },
            take: 1,
            select: {
              version: true,
              sphRangesJson: true,
              svPlusRangesJson: true,
              progressivePlusRangesJson: true,
              cylRangesJson: true,
              progressiveRulesJson: true,
              tablesJson: true,
            },
          },
          allowedDomains: {
            where: { status: "VERIFIED" },
            select: {
              hostname: true,
              scheme: true,
              isDemoAllowed: true,
            },
          },
        },
      },
    },
  });

  if (!widget || widget.status !== "ACTIVE") return null;
  if (widget.tenant.status !== "ACTIVE") return null;

  const branding = widget.tenant.branding;
  const settings = widget.tenant.settings;
  const activeSheet = widget.tenant.rateSheets[0];
  if (!branding || !settings || !activeSheet || widget.tenant.packages.length === 0) {
    return null;
  }

  const allowDemoLocal = process.env.ALLOW_DEMO_LOCALHOST_ORIGINS === "true";
  const allowedOrigins = widget.tenant.allowedDomains
    .filter((d) => !d.isDemoAllowed || (widget.tenant.isDemo && allowDemoLocal))
    .map((d) => `${d.scheme}://${d.hostname}`);

  const packages: LensPackageDefinition[] = widget.tenant.packages.map((p) => ({
    id: p.slug,
    code: p.code,
    name: p.name,
    index: p.indexLabel,
    indexNumber: p.indexNumber,
    badge: p.badge,
    description: p.description,
    idealRange: p.idealRange,
    coating: p.coating,
    quoteCoatingLabel: p.quoteCoatingLabel,
    features: p.features,
  }));

  const defaultPackageId = packages.some((p) => p.id === settings.defaultPackageSlug)
    ? settings.defaultPackageSlug
    : packages[0]!.id;

  return {
    widgetId: widget.id,
    publicKey: widget.publicKey,
    title: widget.title,
    minHeight: widget.minHeight,
    isDemo: widget.tenant.isDemo,
    allowedOrigins,
    config: {
      id: widget.tenant.slug, // Use slug publicly, never expose internal DB PKs unnecessarily.
      slug: widget.tenant.slug,
      currency: settings.currency,
      locale: settings.locale,
      roundWholePrices: settings.roundWholePrices,
      defaultPackageId,
      branding: {
        businessName: branding.businessName,
        headline: branding.headline,
        logoUrl: branding.logoUrl ?? undefined,
        accentColor: branding.accentColor,
        accentHoverColor: branding.accentHoverColor,
        supportNote: branding.supportNote,
      },
      delivery: {
        fee: settings.deliveryFee !== null ? Number(settings.deliveryFee) : null,
        label: settings.deliveryLabel,
      },
      cta:
        settings.ctaLabel && settings.ctaHref
          ? { label: settings.ctaLabel, href: settings.ctaHref }
          : undefined,
      packages,
      rateSheet: mapRateSheetRow(activeSheet),
    },
  };
}

/**
 * Builds a strict Content-Security-Policy `frame-ancestors` directive value.
 * Always allows `'self'` (for the tenant's own dashboard preview) and ONLY verified domains.
 */
export function buildFrameAncestorsCsp(allowedOrigins: readonly string[]): string {
  const safeOrigins = allowedOrigins.filter((origin) => /^https?:\/\/[a-z0-9.:-]+$/i.test(origin));
  const sources = ["'self'", ...new Set(safeOrigins)];
  return `frame-ancestors ${sources.join(" ")};`;
}

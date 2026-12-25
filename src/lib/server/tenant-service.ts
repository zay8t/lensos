import type { Prisma } from "@prisma/client";
import { DEFAULT_LENS_PACKAGES } from "@/core/packages/catalog";
import { SUPPORTED_CURRENCIES } from "@/core/pricing/currency";
import { DEFAULT_LENS_RATE_SHEET } from "@/core/pricing/rate-sheet";
import { prisma } from "./db";
import { generatePublicWidgetKey, makeSlug } from "./security";

export interface ProvisionTenantOptions {
  ownerUserId: string;
  storeName: string;
  currency: string;
  locale?: string;
  seedStarterRates?: boolean;
}

/**
 * Provisioning runs many statements, so Prisma's default 5s limit is too short
 * when the database is in another region.
 */
export const PROVISION_TX_OPTIONS = { maxWait: 10_000, timeout: 30_000 } as const;

/**
 * Atomically provisions a new isolated optical store (tenant) with:
 * - OWNER membership for the creator
 * - TenantBranding & TenantSettings
 * - Starter lens packages
 * - Optional cloned starter rate sheet (NEVER modifies the original constant)
 * - Initial unique active public Widget key
 */
export async function provisionOpticalStore(opts: ProvisionTenantOptions) {
  return prisma.$transaction((tx) => createOpticalStore(tx, opts), PROVISION_TX_OPTIONS);
}

/** Same as `provisionOpticalStore`, inside a transaction the caller already owns. */
export async function createOpticalStore(
  tx: Prisma.TransactionClient,
  opts: ProvisionTenantOptions,
) {
  const currency = opts.currency.toUpperCase();
  const known = SUPPORTED_CURRENCIES[currency];
  const locale = opts.locale ?? known?.defaultLocale ?? "en-US";
  const roundWholePrices = known ? known.maximumFractionDigits === 0 : false;

  const baseSlug = makeSlug(opts.storeName);
  let slug = baseSlug;
  let suffix = 1;
  while (await tx.opticalStore.findUnique({ where: { slug }, select: { id: true } })) {
    suffix += 1;
    slug = `${baseSlug}-${suffix}`;
  }

  const publicKey = generatePublicWidgetKey();
  const useStarterRates = opts.seedStarterRates !== false;

  const store = await tx.opticalStore.create({
    data: {
      slug,
      name: opts.storeName,
      status: "ACTIVE",
      isDemo: false,
      memberships: {
        create: {
          userId: opts.ownerUserId,
          role: "OWNER",
        },
      },
      branding: {
        create: {
          businessName: opts.storeName,
          headline: "Lens Guide & Price Calculator",
          accentColor: "#d97706",
          accentHoverColor: "#b45309",
          supportNote:
            "Special lab quotes are confirmed by our opticians before lenses are made.",
        },
      },
      settings: {
        create: {
          currency,
          locale,
          roundWholePrices,
          deliveryFee: null,
          deliveryLabel: "delivery",
          defaultPackageSlug: DEFAULT_LENS_PACKAGES[1]?.id ?? DEFAULT_LENS_PACKAGES[0]!.id,
        },
      },
      packages: {
        create: DEFAULT_LENS_PACKAGES.map((pkg, index) => ({
          slug: pkg.id,
          code: pkg.code,
          name: pkg.name,
          indexLabel: pkg.index,
          indexNumber: pkg.indexNumber,
          badge: pkg.badge,
          description: pkg.description,
          idealRange: pkg.idealRange,
          coating: pkg.coating,
          quoteCoatingLabel: pkg.quoteCoatingLabel,
          features: [...pkg.features],
          isActive: true,
          sortOrder: index,
        })),
      },
      rateSheets: {
        create: {
          version: useStarterRates
            ? `starter-${new Date().toISOString().slice(0, 10)}`
            : `empty-${new Date().toISOString().slice(0, 10)}`,
          isActive: true,
          notes: useStarterRates
            ? "Initial starter rate sheet cloned on signup. Edit prices or import your CSV."
            : "Empty starter sheet (all powers set to special lab quote until configured).",
          sphRangesJson: DEFAULT_LENS_RATE_SHEET.sphRanges as unknown as Prisma.InputJsonValue,
          svPlusRangesJson:
            DEFAULT_LENS_RATE_SHEET.svPlusRanges as unknown as Prisma.InputJsonValue,
          progressivePlusRangesJson:
            DEFAULT_LENS_RATE_SHEET.progressivePlusRanges as unknown as Prisma.InputJsonValue,
          cylRangesJson: DEFAULT_LENS_RATE_SHEET.cylRanges as unknown as Prisma.InputJsonValue,
          progressiveRulesJson:
            DEFAULT_LENS_RATE_SHEET.progressiveRules as unknown as Prisma.InputJsonValue,
          tablesJson: (useStarterRates
            ? structuredClone(DEFAULT_LENS_RATE_SHEET.tables)
            : Object.fromEntries(
                Object.entries(DEFAULT_LENS_RATE_SHEET.tables).map(([k, t]) => [
                  k,
                  {
                    minus: t.minus.map((row) => row.map(() => "NA")),
                    plus: t.plus.map((row) => row.map(() => "NA")),
                  },
                ]),
              )) as unknown as Prisma.InputJsonValue,
        },
      },
      widgets: {
        create: {
          label: "Primary Website Widget",
          publicKey,
          status: "ACTIVE",
          minHeight: 640,
          title: `${opts.storeName} — Lens Price Calculator`,
        },
      },
    },
    include: {
      branding: true,
      settings: true,
      widgets: true,
    },
  });

  return store;
}

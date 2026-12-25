import bcrypt from "bcryptjs";
import crypto from "node:crypto";
import { PrismaClient, type Prisma } from "@prisma/client";
import { DEFAULT_LENS_PACKAGES } from "../src/core/packages/catalog";
import { DEFAULT_LENS_RATE_SHEET } from "../src/core/pricing/rate-sheet";
import { DEMO_USD_SEED_TENANT } from "../src/core/tenant/demo-usd-seed";

const prisma = new PrismaClient();

async function upsertDemoTenant(opts: {
  slug: string;
  name: string;
  publicKey: string;
  currency: string;
  locale: string;
  roundWholePrices: boolean;
  deliveryFee: number | null;
  deliveryLabel: string;
  businessName: string;
  headline: string;
  accentColor: string;
  accentHoverColor: string;
  supportNote: string;
  rateSheet: typeof DEFAULT_LENS_RATE_SHEET;
  ownerUserId: string;
}) {
  const existing = await prisma.opticalStore.findUnique({ where: { slug: opts.slug } });

  const store =
    existing ??
    (await prisma.opticalStore.create({
      data: {
        slug: opts.slug,
        name: opts.name,
        status: "ACTIVE",
        isDemo: true,
        memberships: {
          create: { userId: opts.ownerUserId, role: "OWNER" },
        },
        branding: {
          create: {
            businessName: opts.businessName,
            headline: opts.headline,
            accentColor: opts.accentColor,
            accentHoverColor: opts.accentHoverColor,
            supportNote: opts.supportNote,
          },
        },
        settings: {
          create: {
            currency: opts.currency,
            locale: opts.locale,
            roundWholePrices: opts.roundWholePrices,
            deliveryFee: opts.deliveryFee,
            deliveryLabel: opts.deliveryLabel,
            defaultPackageSlug: "sv-156-bluecut",
          },
        },
        packages: {
          create: DEFAULT_LENS_PACKAGES.map((pkg, idx) => ({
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
            sortOrder: idx,
          })),
        },
        rateSheets: {
          create: {
            version: opts.rateSheet.version,
            isActive: true,
            notes: "Seeded demo rate sheet (exact preserved reference data).",
            sphRangesJson: opts.rateSheet.sphRanges as unknown as Prisma.InputJsonValue,
            svPlusRangesJson: opts.rateSheet.svPlusRanges as unknown as Prisma.InputJsonValue,
            progressivePlusRangesJson:
              opts.rateSheet.progressivePlusRanges as unknown as Prisma.InputJsonValue,
            cylRangesJson: opts.rateSheet.cylRanges as unknown as Prisma.InputJsonValue,
            progressiveRulesJson:
              opts.rateSheet.progressiveRules as unknown as Prisma.InputJsonValue,
            tablesJson: opts.rateSheet.tables as unknown as Prisma.InputJsonValue,
          },
        },
        widgets: {
          create: {
            label: `${opts.name} Demo Widget`,
            publicKey: opts.publicKey,
            status: "ACTIVE",
            minHeight: 640,
            title: `${opts.businessName} — Lens Price Calculator`,
          },
        },
        allowedDomains: {
          create: [
            {
              hostname: "localhost:3000",
              scheme: "http",
              status: "VERIFIED",
              isDemoAllowed: true,
              verifiedAt: new Date(),
            },
            {
              hostname: "127.0.0.1:3000",
              scheme: "http",
              status: "VERIFIED",
              isDemoAllowed: true,
              verifiedAt: new Date(),
            },
          ],
        },
      },
    }));

  // Ensure membership exists if tenant already seeded
  await prisma.tenantMembership.upsert({
    where: { userId_tenantId: { userId: opts.ownerUserId, tenantId: store.id } },
    create: { userId: opts.ownerUserId, tenantId: store.id, role: "OWNER" },
    update: {},
  });

  // Ensure demo widget key exists and stays active only if missing
  await prisma.widget.upsert({
    where: { publicKey: opts.publicKey },
    create: {
      tenantId: store.id,
      label: `${opts.name} Demo Widget`,
      publicKey: opts.publicKey,
      status: "ACTIVE",
      minHeight: 640,
      title: `${opts.businessName} — Lens Price Calculator`,
    },
    update: {},
  });

  return store;
}

async function main() {
  const demoEmail = (process.env.SEED_DEMO_EMAIL ?? "demo@lensos.local").toLowerCase().trim();
  const providedPassword = process.env.SEED_DEMO_PASSWORD;
  const generatedPassword = providedPassword || crypto.randomBytes(12).toString("base64url");

  let demoUser = await prisma.user.findUnique({ where: { email: demoEmail } });
  if (!demoUser) {
    const passwordHash = await bcrypt.hash(generatedPassword, 12);
    demoUser = await prisma.user.create({
      data: {
        email: demoEmail,
        name: "LensOS Demo Owner",
        passwordHash,
      },
    });
    console.log(`Created demo owner user: ${demoEmail}`);
    if (!providedPassword && process.env.VERCEL) {
      console.log("Demo sign-in is disabled: set SEED_DEMO_PASSWORD before the first deploy to enable it.");
    } else if (!providedPassword) {
      console.log(`Generated one-time demo password (save it now): ${generatedPassword}`);
    }
  } else {
    console.log(`Demo owner user already exists: ${demoEmail}`);
  }

  // 1. Primary preserved PKR demo tenant (exact lab-rates-2026-12-06 rates)
  await upsertDemoTenant({
    slug: "lensos-demo-pkr",
    name: "LensOS Demo Optical (PKR)",
    publicKey: "demo_public_key",
    currency: "PKR",
    locale: "en-PK",
    roundWholePrices: true,
    deliveryFee: 250,
    deliveryLabel: "delivery",
    businessName: "LensOS Demo Optical",
    headline: "Lens Guide & Price Calculator",
    accentColor: "#d97706",
    accentHoverColor: "#b45309",
    supportNote: "Your optical lab confirms special quotes and order arrangements before lenses are made.",
    rateSheet: DEFAULT_LENS_RATE_SHEET,
    ownerUserId: demoUser.id,
  });

  // 2. Secondary synthetic USD demo tenant (multi-tenant / multi-instance showcase)
  await upsertDemoTenant({
    slug: "northstar-demo-usd",
    name: "Northstar Optical (Sample USD Demo)",
    publicKey: "demo_usd_key",
    currency: "USD",
    locale: "en-US",
    roundWholePrices: false,
    deliveryFee: 12,
    deliveryLabel: "shipping",
    businessName: "Northstar Optical (Sample USD Demo)",
    headline: "Prescription Lens Estimator",
    accentColor: "#0f766e",
    accentHoverColor: "#115e59",
    supportNote: "Demo sample rates only — confirm final order quotes with your optician.",
    rateSheet: DEMO_USD_SEED_TENANT,
    ownerUserId: demoUser.id,
  });

  console.log("Seed completed: demo_public_key (PKR exact lab rates) and demo_usd_key (sample USD).");
}

main()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

import { z } from "zod";

const hexColorSchema = z
  .string()
  .trim()
  .regex(/^#[0-9a-fA-F]{6}$/, "Enter a valid 6-digit hex color (e.g. #d97706).");

const optionalHttpUrlSchema = z
  .string()
  .trim()
  .max(500)
  .refine(
    (v) => v === "" || /^https?:\/\/.+/.test(v),
    "URL must start with http:// or https://.",
  )
  .nullable()
  .optional();

export const registerSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters.").max(80),
  email: z.string().trim().toLowerCase().email("Enter a valid email address.").max(160),
  password: z.string().min(8, "Password must be at least 8 characters.").max(128),
  storeName: z.string().trim().min(2, "Store name must be at least 2 characters.").max(100),
  currency: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{3}$/, "Use a 3-letter ISO currency code (e.g. PKR, USD, EUR, GBP).")
    .default("PKR"),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address."),
  password: z.string().min(1, "Enter your password.").max(128),
});

export const accountUpdateSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters.").max(80),
});

export const passwordChangeSchema = z.object({
  currentPassword: z.string().min(1, "Enter your current password.").max(128),
  newPassword: z.string().min(8, "New password must be at least 8 characters.").max(128),
});

export const createTenantSchema = z.object({
  name: z.string().trim().min(2).max(100),
  currency: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{3}$/)
    .default("PKR"),
  locale: z.string().trim().min(2).max(20).optional(),
  seedStarterRates: z.boolean().default(true),
});

export const storeProfileSchema = z.object({
  name: z.string().trim().min(2, "Store name must be at least 2 characters.").max(100),
  ctaLabel: z.string().trim().max(60).nullable().optional(),
  ctaHref: optionalHttpUrlSchema,
});

export const brandingSchema = z.object({
  businessName: z.string().trim().min(2).max(100),
  headline: z.string().trim().min(2).max(120),
  logoUrl: optionalHttpUrlSchema,
  accentColor: hexColorSchema,
  accentHoverColor: hexColorSchema,
  supportNote: z.string().trim().min(2).max(280),
});

export const settingsSchema = z.object({
  currency: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{3}$/, "Use a 3-letter ISO currency code."),
  locale: z
    .string()
    .trim()
    .regex(/^[a-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$/, "Use a valid BCP 47 locale (e.g. en-PK, en-US)."),
  roundWholePrices: z.boolean(),
  deliveryFee: z
    .number()
    .finite()
    .min(0, "Delivery fee cannot be negative.")
    .max(1_000_000)
    .nullable(),
  deliveryLabel: z.string().trim().min(1).max(40),
  defaultPackageSlug: z.string().trim().min(1).max(64),
});

export const lensPackageCreateSchema = z.object({
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9][a-z0-9-]{1,62}$/, "Use lowercase letters, numbers, and hyphens only."),
  code: z.string().trim().min(1).max(12),
  name: z.string().trim().min(2).max(100),
  indexLabel: z.string().trim().min(1).max(12),
  indexNumber: z.number().finite().min(1.4).max(2.0),
  badge: z.string().trim().min(1).max(40),
  description: z.string().trim().min(2).max(280),
  idealRange: z.string().trim().min(1).max(60),
  coating: z.string().trim().min(1).max(60),
  quoteCoatingLabel: z.string().trim().min(1).max(60),
  features: z.array(z.string().trim().min(1).max(140)).min(1).max(6),
  isActive: z.boolean().default(true),
  sortOrder: z.number().int().min(0).max(999).default(0),
});

export const lensPackageUpdateSchema = lensPackageCreateSchema.partial().omit({ slug: true });

const rangeTupleSchema = z.tuple([z.number().finite().min(0), z.number().finite().min(0)]);
const rateCellSchema = z.union([z.number().finite().min(0).max(10_000_000), z.literal("NA")]);
const rateMatrixSchema = z.array(z.array(rateCellSchema));

export const rateSheetSaveSchema = z.object({
  version: z.string().trim().min(1).max(80),
  notes: z.string().trim().max(300).nullable().optional(),
  sphRanges: z.array(rangeTupleSchema).min(1).max(40),
  svPlusRanges: z.array(rangeTupleSchema).max(40),
  progressivePlusRanges: z.array(rangeTupleSchema).max(40),
  cylRanges: z.array(rangeTupleSchema).min(1).max(20),
  progressiveRules: z.object({
    ultraThinOnlyBeyondSph: z.number().finite().max(0),
    ultraThinFromSph: z.number().finite().max(0),
    ultraThinPackageId: z.string().trim().min(1).max(64),
    clearPackageId: z.string().trim().min(1).max(64),
  }),
  tables: z.record(
    z.string().regex(/^[a-z0-9-]+__(sv|pr)$/),
    z.object({
      minus: rateMatrixSchema,
      plus: rateMatrixSchema,
    }),
  ),
});

export const domainCreateSchema = z.object({
  domain: z.string().trim().min(3, "Enter a valid website domain.").max(255),
  method: z.enum(["DNS_TXT", "WELL_KNOWN_FILE"]).default("DNS_TXT"),
});

export const widgetCreateSchema = z.object({
  label: z.string().trim().min(2).max(80).default("Primary Website Widget"),
  title: z.string().trim().min(2).max(120).default("Lens Price Calculator"),
  minHeight: z.number().int().min(300).max(2000).default(640),
});

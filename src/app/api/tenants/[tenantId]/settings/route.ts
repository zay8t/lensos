import { NextResponse, type NextRequest } from "next/server";
import { authorizeTenantAccess } from "@/lib/server/auth";
import { prisma } from "@/lib/server/db";
import { jsonError, readBoundedText, verifyCsrfOrigin } from "@/lib/server/security";
import { settingsSchema } from "@/lib/server/validation";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ tenantId: string }> },
) {
  const { tenantId } = await context.params;
  const access = await authorizeTenantAccess(tenantId, "MEMBER");
  if (!access) return jsonError(403, "Forbidden: you do not have access to this store.");

  const settings = await prisma.tenantSettings.findUnique({
    where: { tenantId: access.tenantId },
    select: {
      currency: true,
      locale: true,
      roundWholePrices: true,
      deliveryFee: true,
      deliveryLabel: true,
      defaultPackageSlug: true,
      updatedAt: true,
    },
  });

  const packages = await prisma.lensPackage.findMany({
    where: { tenantId: access.tenantId, isActive: true },
    orderBy: { sortOrder: "asc" },
    select: { slug: true, name: true },
  });

  return NextResponse.json({
    settings: settings
      ? {
          ...settings,
          deliveryFee: settings.deliveryFee !== null ? Number(settings.deliveryFee) : null,
        }
      : null,
    packages,
    role: access.role,
  });
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ tenantId: string }> },
) {
  if (!verifyCsrfOrigin(request)) return jsonError(403, "Invalid request origin.");
  const { tenantId } = await context.params;
  const access = await authorizeTenantAccess(tenantId, "ADMIN");
  if (!access) return jsonError(403, "Forbidden: admin or owner role required.");

  const raw = await readBoundedText(request, 8_192);
  if (raw === null) return jsonError(413, "Request payload is too large.");
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return jsonError(400, "Invalid JSON payload.");
  }

  const parsed = settingsSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(400, parsed.error.issues[0]?.message ?? "Invalid settings.");
  }

  const pkgExists = await prisma.lensPackage.findUnique({
    where: { tenantId_slug: { tenantId: access.tenantId, slug: parsed.data.defaultPackageSlug } },
    select: { id: true },
  });
  if (!pkgExists) {
    return jsonError(400, "Selected default package does not exist for this store.");
  }

  const updated = await prisma.tenantSettings.update({
    where: { tenantId: access.tenantId },
    data: {
      currency: parsed.data.currency,
      locale: parsed.data.locale,
      roundWholePrices: parsed.data.roundWholePrices,
      deliveryFee: parsed.data.deliveryFee,
      deliveryLabel: parsed.data.deliveryLabel,
      defaultPackageSlug: parsed.data.defaultPackageSlug,
    },
  });

  return NextResponse.json({
    settings: {
      ...updated,
      deliveryFee: updated.deliveryFee !== null ? Number(updated.deliveryFee) : null,
    },
  });
}

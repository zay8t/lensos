import { NextResponse, type NextRequest } from "next/server";
import { authorizeTenantAccess } from "@/lib/server/auth";
import { prisma } from "@/lib/server/db";
import { jsonError, readBoundedText, verifyCsrfOrigin } from "@/lib/server/security";
import { lensPackageUpdateSchema } from "@/lib/server/validation";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ tenantId: string; packageId: string }> },
) {
  if (!verifyCsrfOrigin(request)) return jsonError(403, "Invalid request origin.");
  const { tenantId, packageId } = await context.params;
  const access = await authorizeTenantAccess(tenantId, "ADMIN");
  if (!access) return jsonError(403, "Forbidden: admin or owner role required.");

  // Enforce tenant scoping on packageId so Tenant A can never mutate Tenant B's package.
  const existing = await prisma.lensPackage.findFirst({
    where: { id: packageId, tenantId: access.tenantId },
  });
  if (!existing) return jsonError(404, "Lens package not found.");

  const raw = await readBoundedText(request, 16_384);
  if (raw === null) return jsonError(413, "Request payload is too large.");
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return jsonError(400, "Invalid JSON payload.");
  }

  const parsed = lensPackageUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(400, parsed.error.issues[0]?.message ?? "Invalid package update.");
  }

  // Prevent disabling the last active package.
  if (parsed.data.isActive === false && existing.isActive) {
    const activeCount = await prisma.lensPackage.count({
      where: { tenantId: access.tenantId, isActive: true },
    });
    if (activeCount <= 1) {
      return jsonError(400, "At least one lens package must remain active.");
    }
  }

  const updated = await prisma.lensPackage.update({
    where: { id: existing.id },
    data: parsed.data,
  });

  return NextResponse.json({ package: updated });
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ tenantId: string; packageId: string }> },
) {
  if (!verifyCsrfOrigin(request)) return jsonError(403, "Invalid request origin.");
  const { tenantId, packageId } = await context.params;
  const access = await authorizeTenantAccess(tenantId, "ADMIN");
  if (!access) return jsonError(403, "Forbidden: admin or owner role required.");

  const existing = await prisma.lensPackage.findFirst({
    where: { id: packageId, tenantId: access.tenantId },
  });
  if (!existing) return jsonError(404, "Lens package not found.");

  const count = await prisma.lensPackage.count({ where: { tenantId: access.tenantId } });
  if (count <= 1) {
    return jsonError(400, "Cannot delete the only remaining lens package.");
  }

  await prisma.lensPackage.delete({ where: { id: existing.id } });
  return NextResponse.json({ ok: true });
}

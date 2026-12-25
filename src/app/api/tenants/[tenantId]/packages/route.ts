import { NextResponse, type NextRequest } from "next/server";
import { authorizeTenantAccess } from "@/lib/server/auth";
import { prisma } from "@/lib/server/db";
import { jsonError, readBoundedText, verifyCsrfOrigin } from "@/lib/server/security";
import { lensPackageCreateSchema } from "@/lib/server/validation";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ tenantId: string }> },
) {
  const { tenantId } = await context.params;
  const access = await authorizeTenantAccess(tenantId, "MEMBER");
  if (!access) return jsonError(403, "Forbidden: you do not have access to this store.");

  const packages = await prisma.lensPackage.findMany({
    where: { tenantId: access.tenantId },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
  });

  return NextResponse.json({ packages, role: access.role });
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ tenantId: string }> },
) {
  if (!verifyCsrfOrigin(request)) return jsonError(403, "Invalid request origin.");
  const { tenantId } = await context.params;
  const access = await authorizeTenantAccess(tenantId, "ADMIN");
  if (!access) return jsonError(403, "Forbidden: admin or owner role required.");

  const raw = await readBoundedText(request, 16_384);
  if (raw === null) return jsonError(413, "Request payload is too large.");
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return jsonError(400, "Invalid JSON payload.");
  }

  const parsed = lensPackageCreateSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(400, parsed.error.issues[0]?.message ?? "Invalid lens package.");
  }

  const dup = await prisma.lensPackage.findUnique({
    where: { tenantId_slug: { tenantId: access.tenantId, slug: parsed.data.slug } },
    select: { id: true },
  });
  if (dup) {
    return jsonError(409, `A package with slug "${parsed.data.slug}" already exists.`);
  }

  const created = await prisma.lensPackage.create({
    data: {
      tenantId: access.tenantId,
      ...parsed.data,
    },
  });

  return NextResponse.json({ package: created }, { status: 201 });
}

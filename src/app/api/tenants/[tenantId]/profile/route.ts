import { NextResponse, type NextRequest } from "next/server";
import { authorizeTenantAccess } from "@/lib/server/auth";
import { prisma } from "@/lib/server/db";
import { jsonError, readBoundedText, verifyCsrfOrigin } from "@/lib/server/security";
import { storeProfileSchema } from "@/lib/server/validation";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ tenantId: string }> },
) {
  const { tenantId } = await context.params;
  const access = await authorizeTenantAccess(tenantId, "MEMBER");
  if (!access) return jsonError(403, "Forbidden: you do not have access to this store.");

  const store = await prisma.opticalStore.findUnique({
    where: { id: access.tenantId },
    select: {
      id: true,
      slug: true,
      name: true,
      status: true,
      isDemo: true,
      settings: { select: { ctaLabel: true, ctaHref: true } },
    },
  });
  if (!store) return jsonError(404, "Store not found.");

  return NextResponse.json({
    id: store.id,
    slug: store.slug,
    name: store.name,
    status: store.status,
    isDemo: store.isDemo,
    ctaLabel: store.settings?.ctaLabel ?? "",
    ctaHref: store.settings?.ctaHref ?? "",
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

  const parsed = storeProfileSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(400, parsed.error.issues[0]?.message ?? "Invalid profile data.");
  }

  const updated = await prisma.$transaction(async (tx) => {
    const store = await tx.opticalStore.update({
      where: { id: access.tenantId },
      data: { name: parsed.data.name },
      select: { id: true, slug: true, name: true },
    });
    const settings = await tx.tenantSettings.update({
      where: { tenantId: access.tenantId },
      data: {
        ctaLabel: parsed.data.ctaLabel ? parsed.data.ctaLabel : null,
        ctaHref: parsed.data.ctaHref ? parsed.data.ctaHref : null,
      },
      select: { ctaLabel: true, ctaHref: true },
    });
    return { ...store, ...settings };
  });

  return NextResponse.json({ profile: updated });
}

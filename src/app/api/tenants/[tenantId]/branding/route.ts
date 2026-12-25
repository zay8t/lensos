import { NextResponse, type NextRequest } from "next/server";
import { authorizeTenantAccess } from "@/lib/server/auth";
import { prisma } from "@/lib/server/db";
import { jsonError, readBoundedText, verifyCsrfOrigin } from "@/lib/server/security";
import { brandingSchema } from "@/lib/server/validation";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ tenantId: string }> },
) {
  const { tenantId } = await context.params;
  const access = await authorizeTenantAccess(tenantId, "MEMBER");
  if (!access) return jsonError(403, "Forbidden: you do not have access to this store.");

  const branding = await prisma.tenantBranding.findUnique({
    where: { tenantId: access.tenantId },
    select: {
      businessName: true,
      headline: true,
      logoUrl: true,
      accentColor: true,
      accentHoverColor: true,
      supportNote: true,
      updatedAt: true,
    },
  });
  return NextResponse.json({ branding, role: access.role });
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

  const parsed = brandingSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(400, parsed.error.issues[0]?.message ?? "Invalid branding settings.");
  }

  const branding = await prisma.tenantBranding.upsert({
    where: { tenantId: access.tenantId },
    create: {
      tenantId: access.tenantId,
      businessName: parsed.data.businessName,
      headline: parsed.data.headline,
      logoUrl: parsed.data.logoUrl || null,
      accentColor: parsed.data.accentColor,
      accentHoverColor: parsed.data.accentHoverColor,
      supportNote: parsed.data.supportNote,
    },
    update: {
      businessName: parsed.data.businessName,
      headline: parsed.data.headline,
      logoUrl: parsed.data.logoUrl || null,
      accentColor: parsed.data.accentColor,
      accentHoverColor: parsed.data.accentHoverColor,
      supportNote: parsed.data.supportNote,
    },
  });

  return NextResponse.json({ branding });
}

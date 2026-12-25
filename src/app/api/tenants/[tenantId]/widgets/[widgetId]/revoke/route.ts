import { NextResponse, type NextRequest } from "next/server";
import { authorizeTenantAccess } from "@/lib/server/auth";
import { prisma } from "@/lib/server/db";
import { jsonError, verifyCsrfOrigin } from "@/lib/server/security";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ tenantId: string; widgetId: string }> },
) {
  if (!verifyCsrfOrigin(request)) return jsonError(403, "Invalid request origin.");
  const { tenantId, widgetId } = await context.params;
  const access = await authorizeTenantAccess(tenantId, "ADMIN");
  if (!access) return jsonError(403, "Forbidden: admin or owner role required.");

  const existing = await prisma.widget.findFirst({
    where: { id: widgetId, tenantId: access.tenantId },
    select: { id: true },
  });
  if (!existing) return jsonError(404, "Widget not found.");

  const revoked = await prisma.widget.update({
    where: { id: existing.id },
    data: { status: "REVOKED", revokedAt: new Date() },
  });

  return NextResponse.json({ widget: revoked });
}

import { NextResponse, type NextRequest } from "next/server";
import { authorizeTenantAccess } from "@/lib/server/auth";
import { prisma } from "@/lib/server/db";
import { generatePublicWidgetKey, jsonError, verifyCsrfOrigin } from "@/lib/server/security";

/**
 * Atomically revokes the old public widget key and creates a replacement active key
 * preserving the widget's label, title, and minHeight.
 */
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
  });
  if (!existing) return jsonError(404, "Widget not found.");

  const replacement = await prisma.$transaction(async (tx) => {
    await tx.widget.update({
      where: { id: existing.id },
      data: { status: "REVOKED", revokedAt: new Date() },
    });
    return tx.widget.create({
      data: {
        tenantId: access.tenantId,
        label: existing.label,
        title: existing.title,
        minHeight: existing.minHeight,
        publicKey: generatePublicWidgetKey(),
        status: "ACTIVE",
      },
    });
  });

  return NextResponse.json({ widget: replacement, revokedWidgetId: existing.id });
}

import { NextResponse, type NextRequest } from "next/server";
import { authorizeTenantAccess } from "@/lib/server/auth";
import { prisma } from "@/lib/server/db";
import {
  generatePublicWidgetKey,
  jsonError,
  readBoundedText,
  verifyCsrfOrigin,
} from "@/lib/server/security";
import { widgetCreateSchema } from "@/lib/server/validation";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ tenantId: string }> },
) {
  const { tenantId } = await context.params;
  const access = await authorizeTenantAccess(tenantId, "MEMBER");
  if (!access) return jsonError(403, "Forbidden: you do not have access to this store.");

  const widgets = await prisma.widget.findMany({
    where: { tenantId: access.tenantId },
    orderBy: [{ status: "asc" }, { createdAt: "desc" }],
  });

  return NextResponse.json({ widgets, role: access.role });
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ tenantId: string }> },
) {
  if (!verifyCsrfOrigin(request)) return jsonError(403, "Invalid request origin.");
  const { tenantId } = await context.params;
  const access = await authorizeTenantAccess(tenantId, "ADMIN");
  if (!access) return jsonError(403, "Forbidden: admin or owner role required.");

  const raw = await readBoundedText(request, 4_096);
  if (raw === null) return jsonError(413, "Request payload is too large.");
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return jsonError(400, "Invalid JSON payload.");
  }

  const parsed = widgetCreateSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(400, parsed.error.issues[0]?.message ?? "Invalid widget settings.");
  }

  const widget = await prisma.widget.create({
    data: {
      tenantId: access.tenantId,
      label: parsed.data.label,
      title: parsed.data.title,
      minHeight: parsed.data.minHeight,
      publicKey: generatePublicWidgetKey(),
      status: "ACTIVE",
    },
  });

  return NextResponse.json({ widget }, { status: 201 });
}

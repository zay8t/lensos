import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { authorizeTenantAccess } from "@/lib/server/auth";
import { prisma } from "@/lib/server/db";
import { jsonError, readBoundedText, verifyCsrfOrigin } from "@/lib/server/security";

const rollbackSchema = z.object({
  versionId: z.string().min(1),
});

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

  const parsed = rollbackSchema.safeParse(body);
  if (!parsed.success) return jsonError(400, "Select a valid version to restore.");

  // Enforce tenant scoping on versionId!
  const target = await prisma.lensRateSheet.findFirst({
    where: { id: parsed.data.versionId, tenantId: access.tenantId },
  });
  if (!target) return jsonError(404, "Rate sheet version not found.");

  await prisma.$transaction(async (tx) => {
    await tx.lensRateSheet.updateMany({
      where: { tenantId: access.tenantId, isActive: true },
      data: { isActive: false },
    });
    await tx.lensRateSheet.update({
      where: { id: target.id },
      data: { isActive: true },
    });
  });

  return NextResponse.json({ ok: true, activeVersionId: target.id, version: target.version });
}

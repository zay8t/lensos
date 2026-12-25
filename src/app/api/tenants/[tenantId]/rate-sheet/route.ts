import { NextResponse, type NextRequest } from "next/server";
import type { Prisma } from "@prisma/client";
import { authorizeTenantAccess } from "@/lib/server/auth";
import { prisma } from "@/lib/server/db";
import { jsonError, readBoundedText, verifyCsrfOrigin } from "@/lib/server/security";
import { rateSheetSaveSchema } from "@/lib/server/validation";
import { mapRateSheetRow } from "@/lib/server/widget-service";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ tenantId: string }> },
) {
  const { tenantId } = await context.params;
  const access = await authorizeTenantAccess(tenantId, "MEMBER");
  if (!access) return jsonError(403, "Forbidden: you do not have access to this store.");

  const active = await prisma.lensRateSheet.findFirst({
    where: { tenantId: access.tenantId, isActive: true },
    orderBy: { createdAt: "desc" },
  });

  const packages = await prisma.lensPackage.findMany({
    where: { tenantId: access.tenantId },
    orderBy: { sortOrder: "asc" },
    select: { id: true, slug: true, name: true, code: true, isActive: true },
  });

  const versions = await prisma.lensRateSheet.findMany({
    where: { tenantId: access.tenantId },
    orderBy: { createdAt: "desc" },
    take: 20,
    select: { id: true, version: true, isActive: true, notes: true, createdAt: true },
  });

  return NextResponse.json({
    rateSheet: active ? { id: active.id, notes: active.notes, ...mapRateSheetRow(active) } : null,
    packages,
    versions,
    role: access.role,
  });
}

/**
 * Saves a new versioned active rate sheet atomically inside a transaction.
 * Previous versions stay preserved (`isActive: false`) so store owners can roll back anytime.
 */
export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ tenantId: string }> },
) {
  if (!verifyCsrfOrigin(request)) return jsonError(403, "Invalid request origin.");
  const { tenantId } = await context.params;
  const access = await authorizeTenantAccess(tenantId, "ADMIN");
  if (!access) return jsonError(403, "Forbidden: admin or owner role required.");

  const raw = await readBoundedText(request, 512_000);
  if (raw === null) return jsonError(413, "Rate sheet payload exceeds 500 KB limit.");

  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return jsonError(400, "Invalid JSON payload.");
  }

  const parsed = rateSheetSaveSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(400, parsed.error.issues[0]?.message ?? "Invalid rate sheet data.", parsed.error.flatten());
  }

  const data = parsed.data;

  // Validate matrix dimensions match declared SPH/CYL ranges.
  for (const [key, table] of Object.entries(data.tables)) {
    const isProgressive = key.endsWith("__pr");
    const expectedPlusRows = isProgressive
      ? data.progressivePlusRanges.length
      : data.svPlusRanges.length;

    if (table.minus.length !== data.sphRanges.length) {
      return jsonError(400, `Table "${key}" minus rows (${table.minus.length}) do not match SPH ranges (${data.sphRanges.length}).`);
    }
    if (table.plus.length !== expectedPlusRows) {
      return jsonError(400, `Table "${key}" plus rows (${table.plus.length}) do not match expected ranges (${expectedPlusRows}).`);
    }
    for (const row of [...table.minus, ...table.plus]) {
      if (row.length !== data.cylRanges.length) {
        return jsonError(400, `Table "${key}" contains a row whose column count does not match CYL ranges (${data.cylRanges.length}).`);
      }
    }
  }

  const saved = await prisma.$transaction(async (tx) => {
    await tx.lensRateSheet.updateMany({
      where: { tenantId: access.tenantId, isActive: true },
      data: { isActive: false },
    });
    return tx.lensRateSheet.create({
      data: {
        tenantId: access.tenantId,
        version: data.version,
        isActive: true,
        notes: data.notes ?? "Updated via pricing editor.",
        sphRangesJson: data.sphRanges as unknown as Prisma.InputJsonValue,
        svPlusRangesJson: data.svPlusRanges as unknown as Prisma.InputJsonValue,
        progressivePlusRangesJson: data.progressivePlusRanges as unknown as Prisma.InputJsonValue,
        cylRangesJson: data.cylRanges as unknown as Prisma.InputJsonValue,
        progressiveRulesJson: data.progressiveRules as unknown as Prisma.InputJsonValue,
        tablesJson: data.tables as unknown as Prisma.InputJsonValue,
      },
    });
  });

  return NextResponse.json({
    rateSheet: { id: saved.id, notes: saved.notes, ...mapRateSheetRow(saved) },
  });
}

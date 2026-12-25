import { NextResponse, type NextRequest } from "next/server";
import type { Prisma } from "@prisma/client";
import { parseAndValidateRateSheetCsv } from "@/lib/csv/rate-sheet-csv";
import { authorizeTenantAccess } from "@/lib/server/auth";
import { prisma } from "@/lib/server/db";
import { jsonError, readBoundedText, verifyCsrfOrigin } from "@/lib/server/security";
import { mapRateSheetRow } from "@/lib/server/widget-service";

/**
 * Re-validates the complete CSV server-side and applies it atomically as a new active version.
 * Never partially saves invalid imports; keeps previous version archived for rollback.
 */
export async function POST(
  request: NextRequest,
  context: { params: Promise<{ tenantId: string }> },
) {
  if (!verifyCsrfOrigin(request)) return jsonError(403, "Invalid request origin.");
  const { tenantId } = await context.params;
  const access = await authorizeTenantAccess(tenantId, "ADMIN");
  if (!access) return jsonError(403, "Forbidden: admin or owner role required.");

  const raw = await readBoundedText(request, 1_048_576);
  if (raw === null) return jsonError(413, "CSV upload exceeds 1 MB limit.");

  let csvText = "";
  let version = `csv-${new Date().toISOString().slice(0, 19).replace("T", "-")}`;
  try {
    const parsed = JSON.parse(raw) as { csv?: string; version?: string };
    csvText = String(parsed.csv ?? "");
    if (parsed.version?.trim()) version = parsed.version.trim().slice(0, 80);
  } catch {
    return jsonError(400, "Invalid JSON payload.");
  }

  const packages = await prisma.lensPackage.findMany({
    where: { tenantId: access.tenantId },
    select: { slug: true },
  });
  const active = await prisma.lensRateSheet.findFirst({
    where: { tenantId: access.tenantId, isActive: true },
    orderBy: { createdAt: "desc" },
  });

  const result = parseAndValidateRateSheetCsv(csvText, {
    version,
    allowedPackageSlugs: packages.map((p) => p.slug),
    baseProgressiveRules: active ? mapRateSheetRow(active).progressiveRules : undefined,
  });

  if (!result.ok || !result.rateSheet) {
    return jsonError(400, "CSV import rejected due to validation errors. Nothing was saved.", {
      errors: result.errors.slice(0, 100),
    });
  }

  const sheet = result.rateSheet;
  const created = await prisma.$transaction(async (tx) => {
    await tx.lensRateSheet.updateMany({
      where: { tenantId: access.tenantId, isActive: true },
      data: { isActive: false },
    });
    return tx.lensRateSheet.create({
      data: {
        tenantId: access.tenantId,
        version: sheet.version,
        isActive: true,
        notes: `Imported from CSV (${result.totalRows} rows).`,
        sphRangesJson: sheet.sphRanges as unknown as Prisma.InputJsonValue,
        svPlusRangesJson: sheet.svPlusRanges as unknown as Prisma.InputJsonValue,
        progressivePlusRangesJson: sheet.progressivePlusRanges as unknown as Prisma.InputJsonValue,
        cylRangesJson: sheet.cylRanges as unknown as Prisma.InputJsonValue,
        progressiveRulesJson: sheet.progressiveRules as unknown as Prisma.InputJsonValue,
        tablesJson: sheet.tables as unknown as Prisma.InputJsonValue,
      },
    });
  });

  return NextResponse.json({
    ok: true,
    versionId: created.id,
    version: created.version,
    summary: result.summary,
  });
}

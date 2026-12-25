import { NextResponse, type NextRequest } from "next/server";
import { parseAndValidateRateSheetCsv } from "@/lib/csv/rate-sheet-csv";
import { authorizeTenantAccess } from "@/lib/server/auth";
import { prisma } from "@/lib/server/db";
import { jsonError, readBoundedText, verifyCsrfOrigin } from "@/lib/server/security";
import { mapRateSheetRow } from "@/lib/server/widget-service";

/** Validates an uploaded CSV rate sheet and returns a full preview WITHOUT saving anything. */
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

  let csvText = raw;
  let version = `csv-${new Date().toISOString().slice(0, 10)}`;
  if (request.headers.get("content-type")?.includes("application/json")) {
    try {
      const parsed = JSON.parse(raw) as { csv?: string; version?: string };
      csvText = String(parsed.csv ?? "");
      if (parsed.version?.trim()) version = parsed.version.trim().slice(0, 80);
    } catch {
      return jsonError(400, "Invalid JSON payload.");
    }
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

  return NextResponse.json({
    ok: result.ok,
    totalRows: result.totalRows,
    summary: result.summary,
    errors: result.errors.slice(0, 100),
    previewRows: result.validRows.slice(0, 25),
    version,
  });
}

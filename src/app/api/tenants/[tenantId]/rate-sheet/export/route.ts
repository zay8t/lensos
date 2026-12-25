import { NextResponse, type NextRequest } from "next/server";
import { exportRateSheetToCsv } from "@/lib/csv/rate-sheet-csv";
import { authorizeTenantAccess } from "@/lib/server/auth";
import { prisma } from "@/lib/server/db";
import { jsonError } from "@/lib/server/security";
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
  if (!active) return jsonError(404, "No active rate sheet found.");

  const csv = exportRateSheetToCsv(mapRateSheetRow(active));
  const safeSlug = access.tenantSlug.replace(/[^a-z0-9-]/g, "");

  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="lensos-rates-${safeSlug}-${active.version.replace(/[^a-zA-Z0-9._-]/g, "_")}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}

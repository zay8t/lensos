import { NextResponse } from "next/server";
import { isDatabaseConfigured, prisma } from "@/lib/server/db";

export async function GET() {
  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      { ok: false, database: "unconfigured" },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }

  try {
    await prisma.$queryRaw`SELECT 1`;
    const [row] = await prisma.$queryRaw<{ migrated: boolean }[]>`
      SELECT to_regclass('"User"') IS NOT NULL AS migrated
    `;
    if (!row?.migrated) {
      return NextResponse.json(
        { ok: false, database: "not_migrated", fix: "Run: npm run db:setup" },
        { status: 503, headers: { "Cache-Control": "no-store" } },
      );
    }
    return NextResponse.json(
      { ok: true, database: "connected" },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return NextResponse.json(
      { ok: false, database: "unreachable" },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}

import { NextResponse, type NextRequest } from "next/server";
import { destroySession } from "@/lib/server/auth";
import { jsonError, verifyCsrfOrigin } from "@/lib/server/security";

export async function POST(request: NextRequest) {
  if (!verifyCsrfOrigin(request)) {
    return jsonError(403, "Invalid request origin.");
  }
  await destroySession();
  return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}

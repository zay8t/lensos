import { NextResponse, type NextRequest } from "next/server";
import { getSessionUser } from "@/lib/server/auth";
import { prisma } from "@/lib/server/db";
import { jsonError, readBoundedText, verifyCsrfOrigin } from "@/lib/server/security";
import { accountUpdateSchema } from "@/lib/server/validation";

export async function PATCH(request: NextRequest) {
  if (!verifyCsrfOrigin(request)) return jsonError(403, "Invalid request origin.");
  const user = await getSessionUser();
  if (!user) return jsonError(401, "Authentication required.");

  const raw = await readBoundedText(request, 4_096);
  if (raw === null) return jsonError(413, "Request payload is too large.");
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return jsonError(400, "Invalid JSON payload.");
  }

  const parsed = accountUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(400, parsed.error.issues[0]?.message ?? "Invalid account details.");
  }

  const updated = await prisma.user.update({
    where: { id: user.id },
    data: { name: parsed.data.name },
    select: { id: true, email: true, name: true },
  });

  return NextResponse.json({ user: updated }, { headers: { "Cache-Control": "no-store" } });
}

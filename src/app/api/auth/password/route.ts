import { NextResponse, type NextRequest } from "next/server";
import { createSession, getSessionUser, hashPassword, verifyPassword } from "@/lib/server/auth";
import { prisma } from "@/lib/server/db";
import { jsonError, readBoundedText, verifyCsrfOrigin } from "@/lib/server/security";
import { passwordChangeSchema } from "@/lib/server/validation";

export async function POST(request: NextRequest) {
  if (!verifyCsrfOrigin(request)) return jsonError(403, "Invalid request origin.");
  const sessionUser = await getSessionUser();
  if (!sessionUser) return jsonError(401, "Authentication required.");

  const raw = await readBoundedText(request, 4_096);
  if (raw === null) return jsonError(413, "Request payload is too large.");
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return jsonError(400, "Invalid JSON payload.");
  }

  const parsed = passwordChangeSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(400, parsed.error.issues[0]?.message ?? "Invalid password payload.");
  }

  const dbUser = await prisma.user.findUnique({
    where: { id: sessionUser.id },
    select: { id: true, passwordHash: true },
  });
  if (!dbUser) return jsonError(404, "User not found.");

  const ok = await verifyPassword(parsed.data.currentPassword, dbUser.passwordHash);
  if (!ok) return jsonError(400, "Current password is incorrect.");

  const newHash = await hashPassword(parsed.data.newPassword);
  // Sign out every device, then keep this one signed in with a fresh session.
  await prisma.$transaction([
    prisma.user.update({ where: { id: dbUser.id }, data: { passwordHash: newHash } }),
    prisma.session.deleteMany({ where: { userId: dbUser.id } }),
  ]);
  await createSession(dbUser.id);

  return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}

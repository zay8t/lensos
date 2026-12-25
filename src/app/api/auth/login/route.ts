import { NextResponse, type NextRequest } from "next/server";
import { createSession, verifyPassword } from "@/lib/server/auth";
import { isDatabaseConfigured, prisma } from "@/lib/server/db";
import { rateLimitHeaders } from "@/lib/server/rate-limit";
import {
  getClientIp,
  jsonError,
  readBoundedText,
  verifyCsrfOrigin,
} from "@/lib/server/security";
import { checkSharedRateLimit } from "@/lib/server/shared-rate-limit";
import { loginSchema } from "@/lib/server/validation";

const LOGIN_LIMIT = 20;
const LOGIN_WINDOW_MS = 15 * 60_000;

export async function POST(request: NextRequest) {
  if (!verifyCsrfOrigin(request)) {
    return jsonError(403, "Invalid request origin.");
  }
  if (!isDatabaseConfigured()) {
    return jsonError(503, "Database is not configured. Set DATABASE_URL in .env.local to sign in.");
  }
  const ip = getClientIp(request);
  const rl = await checkSharedRateLimit(`auth-login:${ip}`, LOGIN_LIMIT, LOGIN_WINDOW_MS);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many login attempts. Please wait and try again." },
      { status: 429, headers: rateLimitHeaders(rl, LOGIN_LIMIT) },
    );
  }

  const raw = await readBoundedText(request, 8_192);
  if (raw === null) return jsonError(413, "Request payload is too large.");

  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return jsonError(400, "Invalid JSON payload.");
  }

  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(400, parsed.error.issues[0]?.message ?? "Invalid email or password.");
  }

  try {
    const user = await prisma.user.findUnique({
      where: { email: parsed.data.email },
      select: { id: true, email: true, name: true, passwordHash: true },
    });

    // Constant generic error prevents account enumeration.
    if (!user) {
      return jsonError(401, "Invalid email or password.");
    }

    const ok = await verifyPassword(parsed.data.password, user.passwordHash);
    if (!ok) {
      return jsonError(401, "Invalid email or password.");
    }

    await createSession(user.id);

    return NextResponse.json(
      { user: { id: user.id, email: user.email, name: user.name } },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("Login failed:", error);
    return jsonError(500, "Could not sign in. Please try again shortly.");
  }
}

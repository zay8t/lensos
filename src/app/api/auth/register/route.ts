import { NextResponse, type NextRequest } from "next/server";
import { Prisma } from "@prisma/client";
import { createSession, hashPassword } from "@/lib/server/auth";
import { isDatabaseConfigured, prisma } from "@/lib/server/db";
import { rateLimitHeaders } from "@/lib/server/rate-limit";
import {
  getClientIp,
  jsonError,
  readBoundedText,
  verifyCsrfOrigin,
} from "@/lib/server/security";
import { checkSharedRateLimit } from "@/lib/server/shared-rate-limit";
import { createOpticalStore, PROVISION_TX_OPTIONS } from "@/lib/server/tenant-service";
import { registerSchema } from "@/lib/server/validation";

const REGISTER_LIMIT = 10;
const REGISTER_WINDOW_MS = 15 * 60_000;

export async function POST(request: NextRequest) {
  if (!verifyCsrfOrigin(request)) {
    return jsonError(403, "Invalid request origin.");
  }
  if (!isDatabaseConfigured()) {
    return jsonError(503, "Database is not configured. Set DATABASE_URL in .env.local to enable accounts.");
  }
  const ip = getClientIp(request);
  const rl = await checkSharedRateLimit(`auth-register:${ip}`, REGISTER_LIMIT, REGISTER_WINDOW_MS);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many registration attempts. Please try again later." },
      { status: 429, headers: rateLimitHeaders(rl, REGISTER_LIMIT) },
    );
  }

  const raw = await readBoundedText(request, 16_384);
  if (raw === null) return jsonError(413, "Request payload is too large.");

  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return jsonError(400, "Invalid JSON payload.");
  }

  const parsed = registerSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(400, parsed.error.issues[0]?.message ?? "Invalid registration details.", parsed.error.flatten());
  }

  const { name, email, password, storeName, currency } = parsed.data;

  try {
    const existing = await prisma.user.findUnique({ where: { email }, select: { id: true } });
    if (existing) {
      return jsonError(409, "An account with this email already exists.");
    }

    const passwordHash = await hashPassword(password);
    // One transaction: a failed store setup must not leave an account that blocks retrying.
    const { user, store } = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: { name, email, passwordHash },
        select: { id: true, email: true, name: true },
      });
      const store = await createOpticalStore(tx, {
        ownerUserId: user.id,
        storeName,
        currency,
        seedStarterRates: true,
      });
      return { user, store };
    }, PROVISION_TX_OPTIONS);

    await createSession(user.id);

    return NextResponse.json(
      {
        user,
        tenant: {
          id: store.id,
          slug: store.slug,
          name: store.name,
          publicKey: store.widgets[0]?.publicKey ?? null,
        },
      },
      { status: 201, headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002" &&
      JSON.stringify(error.meta?.target ?? "").includes("email")
    ) {
      return jsonError(409, "An account with this email already exists.");
    }
    console.error("Registration failed:", error);
    return jsonError(500, "Could not create account. Please try again shortly.");
  }
}

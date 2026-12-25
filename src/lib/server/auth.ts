import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import type { MembershipRole } from "@prisma/client";
import { prisma } from "./db";
import { generateSecureToken, sha256Hex } from "./security";

export const SESSION_COOKIE_NAME = "lensos_session";
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 14; // 14 days
const BCRYPT_ROUNDS = 12;

export const ROLE_RANK: Readonly<Record<MembershipRole, number>> = {
  MEMBER: 1,
  ADMIN: 2,
  OWNER: 3,
};

export interface AuthenticatedUser {
  id: string;
  email: string;
  name: string;
  createdAt: Date;
}

export interface TenantAccess {
  user: AuthenticatedUser;
  tenantId: string;
  role: MembershipRole;
  tenantSlug: string;
  tenantName: string;
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, BCRYPT_ROUNDS);
}

export async function verifyPassword(password: string, passwordHash: string): Promise<boolean> {
  return bcrypt.compare(password, passwordHash);
}

export function shouldUseSecureCookie(): boolean {
  if (process.env.COOKIE_SECURE === "true") return true;
  if (process.env.COOKIE_SECURE === "false") return false;
  return process.env.NODE_ENV === "production";
}

/**
 * Creates a persistent database session storing only the SHA-256 hash of the token,
 * and sets an HttpOnly, SameSite=Lax session cookie.
 */
export async function createSession(userId: string): Promise<{ expiresAt: Date }> {
  const rawToken = generateSecureToken(32);
  const tokenHash = sha256Hex(rawToken);
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);

  await prisma.session.create({
    data: { tokenHash, userId, expiresAt },
  });

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, rawToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: shouldUseSecureCookie(),
    path: "/",
    expires: expiresAt,
  });

  return { expiresAt };
}

/** Deletes the current session row from PostgreSQL and clears the cookie. */
export async function destroySession(): Promise<void> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (rawToken) {
    const tokenHash = sha256Hex(rawToken);
    await prisma.session.deleteMany({ where: { tokenHash } }).catch(() => {});
  }
  cookieStore.delete(SESSION_COOKIE_NAME);
}

/**
 * Resolves the currently authenticated user from the HttpOnly session cookie.
 * Returns null if missing, expired, invalid, or if the database is unavailable.
 */
export async function getSessionUser(): Promise<AuthenticatedUser | null> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!rawToken || rawToken.length < 20) return null;

  const tokenHash = sha256Hex(rawToken);
  const session = await prisma.session.findUnique({
    where: { tokenHash },
    include: {
      user: {
        select: { id: true, email: true, name: true, createdAt: true },
      },
    },
  });

  if (!session) return null;
  if (session.expiresAt.getTime() <= Date.now()) {
    await prisma.session.delete({ where: { id: session.id } }).catch(() => {});
    return null;
  }

  return session.user;
}

/**
 * Verifies the user is authenticated AND holds a membership on `tenantId`
 * with at least `minRole`. Returns null otherwise (fail closed).
 */
export async function authorizeTenantAccess(
  tenantId: string,
  minRole: MembershipRole = "MEMBER",
): Promise<TenantAccess | null> {
  const user = await getSessionUser();
  if (!user) return null;

  const membership = await prisma.tenantMembership.findUnique({
    where: { userId_tenantId: { userId: user.id, tenantId } },
    include: {
      tenant: { select: { id: true, slug: true, name: true, status: true } },
    },
  });

  if (!membership || membership.tenant.status !== "ACTIVE") return null;
  if (ROLE_RANK[membership.role] < ROLE_RANK[minRole]) return null;

  return {
    user,
    tenantId: membership.tenant.id,
    role: membership.role,
    tenantSlug: membership.tenant.slug,
    tenantName: membership.tenant.name,
  };
}

/** Pure RBAC role checker reusable in unit tests and API handlers. */
export function hasRequiredRole(role: MembershipRole, minRole: MembershipRole): boolean {
  return ROLE_RANK[role] >= ROLE_RANK[minRole];
}

/** Lists all active stores the current user belongs to, ordered by creation. */
export async function listUserTenants(userId: string) {
  return prisma.tenantMembership.findMany({
    where: { userId, tenant: { status: "ACTIVE" } },
    include: {
      tenant: {
        include: {
          branding: true,
          settings: true,
          _count: {
            select: {
              packages: true,
              allowedDomains: true,
              widgets: true,
            },
          },
        },
      },
    },
    orderBy: { createdAt: "asc" },
  });
}

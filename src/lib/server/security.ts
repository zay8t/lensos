import crypto from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";

/**
 * Generates a cryptographically strong opaque token (default 32 bytes = 256 bits).
 */
export function generateSecureToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString("base64url");
}

/**
 * SHA-256 hex digest for storing session tokens / verification lookups without plaintext persistence.
 */
export function sha256Hex(value: string): string {
  return crypto.createHash("sha256").update(value, "utf8").digest("hex");
}

/**
 * Generates a unique public widget key safe for client HTML embeds.
 * Prefix `los_pub_` clearly marks it as non-secret public identifier.
 */
export function generatePublicWidgetKey(): string {
  return `los_pub_${crypto.randomBytes(12).toString("hex")}`;
}

/**
 * Generates a DNS/file domain ownership verification token.
 */
export function generateDomainVerificationToken(): string {
  return crypto.randomBytes(18).toString("hex");
}

/**
 * Constant-time string comparison for sensitive equality checks.
 */
export function timingSafeEqualStr(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Builds a URL-safe tenant slug from a store display name.
 */
export function makeSlug(input: string): string {
  const base = input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return base || "optical-store";
}

/**
 * Normalizes a user-supplied domain or URL to `{ hostname, scheme, origin }` for allowlisting.
 * Rejects wildcards, paths with unexpected chars, non-http(s) schemes, and invalid hostnames.
 */
export function normalizeAllowedDomain(
  raw: string,
): { hostname: string; scheme: "https" | "http"; origin: string } | null {
  const trimmed = raw.trim().toLowerCase();
  if (!trimmed || trimmed.includes("*") || /\s/.test(trimmed)) return null;

  let parsed: URL;
  try {
    parsed = /^https?:\/\//.test(trimmed) ? new URL(trimmed) : new URL(`https://${trimmed}`);
  } catch {
    return null;
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
  if (parsed.username || parsed.password) return null;

  const isLocal =
    parsed.hostname === "localhost" ||
    parsed.hostname === "127.0.0.1" ||
    parsed.hostname === "[::1]";

  // Reject bare IPs other than localhost loopback for domain verification safety.
  if (!isLocal && /^\d{1,3}(\.\d{1,3}){3}$/.test(parsed.hostname)) return null;

  // Require valid domain labels for non-local hosts (e.g. "shop.example.com").
  if (!isLocal) {
    const labelOk =
      parsed.hostname.includes(".") &&
      parsed.hostname.length <= 253 &&
      parsed.hostname
        .split(".")
        .every((label) => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label));
    if (!labelOk) return null;
  }

  const scheme: "https" | "http" =
    parsed.protocol === "http:" ? "http" : "https";
  const hostWithPort = parsed.port ? `${parsed.hostname}:${parsed.port}` : parsed.hostname;
  return {
    hostname: hostWithPort,
    scheme,
    origin: `${scheme}://${hostWithPort}`,
  };
}

/**
 * Validates same-origin CSRF guard on state-changing cookie-authenticated requests.
 * Rejects requests whose Origin header (when present) does not match the app's Host or configured origin.
 */
export function verifyCsrfOrigin(request: NextRequest): boolean {
  const method = request.method.toUpperCase();
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") return true;

  const origin = request.headers.get("origin");
  if (!origin) {
    // Allow non-browser server-to-server callers or fetch clients omitting Origin if Sec-Fetch-Site isn't cross-site.
    const fetchSite = request.headers.get("sec-fetch-site");
    if (fetchSite && fetchSite === "cross-site") return false;
    return true;
  }

  try {
    const parsedOrigin = new URL(origin);
    const reqHost = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
    if (reqHost && parsedOrigin.host.toLowerCase() === reqHost.toLowerCase()) {
      return true;
    }

    const configuredUrl = process.env.NEXT_PUBLIC_APP_URL;
    if (configuredUrl) {
      const parsedConfigured = new URL(configuredUrl);
      if (parsedOrigin.origin === parsedConfigured.origin) {
        return true;
      }
    }
  } catch {
    return false;
  }

  return false;
}

/**
 * Standard safe JSON error response that never leaks stack traces or DB internals.
 */
export function jsonError(status: number, message: string, details?: unknown) {
  return NextResponse.json(
    details !== undefined ? { error: message, details } : { error: message },
    { status, headers: { "Cache-Control": "no-store" } },
  );
}

/**
 * Enforces an upper bound on request body size before parsing JSON or CSV text.
 */
export async function readBoundedText(request: Request, maxBytes: number): Promise<string | null> {
  const contentLength = request.headers.get("content-length");
  if (contentLength) {
    const len = Number(contentLength);
    if (Number.isFinite(len) && len > maxBytes) return null;
  }
  const text = await request.text();
  if (Buffer.byteLength(text, "utf8") > maxBytes) return null;
  return text;
}

/**
 * Extracts client IP from standard proxy headers for rate limiting.
 */
export function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]!.trim();
  return request.headers.get("x-real-ip")?.trim() || "unknown";
}

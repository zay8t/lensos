import { NextResponse, type NextRequest } from "next/server";
import { isDatabaseConfigured } from "@/lib/server/db";
import { buildFrameAncestorsCsp, resolvePublicWidgetByKey } from "@/lib/server/widget-service";
import { SESSION_COOKIE_NAME } from "@/lib/server/auth";

/**
 * Next.js 16 Proxy (Node.js runtime).
 *
 * 1. Enforces dynamic per-tenant `Content-Security-Policy: frame-ancestors` on `/embed`
 *    using ONLY verified database domains (fails closed to `'self'`).
 * 2. Adds early redirect to `/login` when an unauthenticated browser hits `/dashboard/*`
 *    (full DB session + membership authorization is still verified inside every Server
 *    Component and API Route Handler).
 * 3. Attaches baseline security headers (`X-Content-Type-Options`, `Referrer-Policy`).
 */
export async function proxy(request: NextRequest) {
  const { pathname, searchParams } = request.nextUrl;

  if (pathname.startsWith("/dashboard")) {
    const hasCookie = Boolean(request.cookies.get(SESSION_COOKIE_NAME)?.value);
    if (!hasCookie) {
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set("next", pathname);
      return NextResponse.redirect(loginUrl);
    }
    const res = NextResponse.next();
    res.headers.set("X-Frame-Options", "DENY");
    res.headers.set("X-Content-Type-Options", "nosniff");
    res.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
    return res;
  }

  if (pathname === "/embed") {
    const key = searchParams.get("key");
    let csp = "frame-ancestors 'self';";

    if (key && isDatabaseConfigured()) {
      try {
        const resolution = await resolvePublicWidgetByKey(key);
        if (resolution) {
          csp = buildFrameAncestorsCsp(resolution.allowedOrigins);
        }
      } catch {
        // Fail closed on any lookup error.
        csp = "frame-ancestors 'self';";
      }
    }

    const res = NextResponse.next();
    res.headers.set("Content-Security-Policy", csp);
    res.headers.set("X-Content-Type-Options", "nosniff");
    res.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
    res.headers.set("Cache-Control", "no-store");
    return res;
  }

  const res = NextResponse.next();
  res.headers.set("X-Content-Type-Options", "nosniff");
  res.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  return res;
}

export const config = {
  matcher: ["/dashboard/:path*", "/embed", "/login", "/register"],
};

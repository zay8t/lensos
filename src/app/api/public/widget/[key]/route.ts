import { NextResponse, type NextRequest } from "next/server";
import { isDatabaseConfigured } from "@/lib/server/db";
import { checkRateLimit, rateLimitHeaders } from "@/lib/server/rate-limit";
import { getClientIp, jsonError } from "@/lib/server/security";
import { resolvePublicWidgetByKey } from "@/lib/server/widget-service";

const PUBLIC_LIMIT = 120;
const PUBLIC_WINDOW_MS = 60_000;

/**
 * Public read-only widget configuration endpoint.
 * Returns ONLY the minimal public projection required to render the calculator.
 * Never exposes private tenant records, user accounts, or credentials.
 */
export async function GET(
  request: NextRequest,
  context: { params: Promise<{ key: string }> },
) {
  const ip = getClientIp(request);
  const limit = checkRateLimit(`public-widget:${ip}`, PUBLIC_LIMIT, PUBLIC_WINDOW_MS);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many requests. Please slow down." },
      {
        status: 429,
        headers: {
          ...rateLimitHeaders(limit, PUBLIC_LIMIT),
          "Cache-Control": "no-store",
        },
      },
    );
  }

  if (!isDatabaseConfigured()) {
    return jsonError(503, "Widget service database is not configured.");
  }

  const { key } = await context.params;
  let resolution;
  try {
    resolution = await resolvePublicWidgetByKey(key);
  } catch {
    return jsonError(503, "Widget configuration service is temporarily unavailable.");
  }

  if (!resolution) {
    return NextResponse.json(
      { error: "Widget key is invalid or has been revoked." },
      {
        status: 404,
        headers: {
          ...rateLimitHeaders(limit, PUBLIC_LIMIT),
          "Cache-Control": "no-store",
        },
      },
    );
  }

  // If an Origin header is supplied from a browser fetch, only echo ACAO for verified origins.
  const reqOrigin = request.headers.get("origin");
  const corsHeaders: Record<string, string> = {};
  if (reqOrigin && resolution.allowedOrigins.includes(reqOrigin)) {
    corsHeaders["Access-Control-Allow-Origin"] = reqOrigin;
    corsHeaders["Vary"] = "Origin";
  }

  return NextResponse.json(
    {
      publicKey: resolution.publicKey,
      title: resolution.title,
      minHeight: resolution.minHeight,
      allowedOrigins: resolution.allowedOrigins,
      config: resolution.config,
    },
    {
      status: 200,
      headers: {
        ...rateLimitHeaders(limit, PUBLIC_LIMIT),
        ...corsHeaders,
        "Cache-Control": "no-store",
      },
    },
  );
}

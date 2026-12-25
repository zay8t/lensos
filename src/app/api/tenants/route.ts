import { NextResponse, type NextRequest } from "next/server";
import { getSessionUser, listUserTenants } from "@/lib/server/auth";
import { isDatabaseConfigured } from "@/lib/server/db";
import { jsonError, readBoundedText, verifyCsrfOrigin } from "@/lib/server/security";
import { provisionOpticalStore } from "@/lib/server/tenant-service";
import { createTenantSchema } from "@/lib/server/validation";

export async function GET() {
  if (!isDatabaseConfigured()) return jsonError(503, "Database is not configured.");
  const user = await getSessionUser();
  if (!user) return jsonError(401, "Authentication required.");

  const memberships = await listUserTenants(user.id);
  return NextResponse.json(
    {
      stores: memberships.map((m) => ({
        id: m.tenant.id,
        slug: m.tenant.slug,
        name: m.tenant.name,
        isDemo: m.tenant.isDemo,
        role: m.role,
        currency: m.tenant.settings?.currency ?? "PKR",
        locale: m.tenant.settings?.locale ?? "en-PK",
        packageCount: m.tenant._count.packages,
        domainCount: m.tenant._count.allowedDomains,
        widgetCount: m.tenant._count.widgets,
      })),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function POST(request: NextRequest) {
  if (!verifyCsrfOrigin(request)) return jsonError(403, "Invalid request origin.");
  if (!isDatabaseConfigured()) return jsonError(503, "Database is not configured.");
  const user = await getSessionUser();
  if (!user) return jsonError(401, "Authentication required.");

  const raw = await readBoundedText(request, 8_192);
  if (raw === null) return jsonError(413, "Request payload is too large.");
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return jsonError(400, "Invalid JSON payload.");
  }

  const parsed = createTenantSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(400, parsed.error.issues[0]?.message ?? "Invalid store details.");
  }

  const store = await provisionOpticalStore({
    ownerUserId: user.id,
    storeName: parsed.data.name,
    currency: parsed.data.currency,
    locale: parsed.data.locale,
    seedStarterRates: parsed.data.seedStarterRates,
  });

  return NextResponse.json(
    {
      store: {
        id: store.id,
        slug: store.slug,
        name: store.name,
        publicKey: store.widgets[0]?.publicKey ?? null,
      },
    },
    { status: 201, headers: { "Cache-Control": "no-store" } },
  );
}

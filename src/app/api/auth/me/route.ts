import { NextResponse } from "next/server";
import { getSessionUser, listUserTenants } from "@/lib/server/auth";
import { isDatabaseConfigured } from "@/lib/server/db";
import { jsonError } from "@/lib/server/security";

export async function GET() {
  if (!isDatabaseConfigured()) {
    return jsonError(503, "Database is not configured.");
  }

  const user = await getSessionUser();
  if (!user) return jsonError(401, "Authentication required.");

  const memberships = await listUserTenants(user.id);
  return NextResponse.json(
    {
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        createdAt: user.createdAt,
      },
      stores: memberships.map((m) => ({
        id: m.tenant.id,
        slug: m.tenant.slug,
        name: m.tenant.name,
        role: m.role,
        isDemo: m.tenant.isDemo,
        currency: m.tenant.settings?.currency ?? "PKR",
      })),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}

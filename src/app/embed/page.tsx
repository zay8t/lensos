import { AlertCircle } from "lucide-react";
import LensEmbedClient from "@/components/embed/LensEmbedClient";
import { validateHostOrigin } from "@/core/tenant/widget-registry";
import { isDatabaseConfigured } from "@/lib/server/db";
import { resolvePublicWidgetByKey } from "@/lib/server/widget-service";

export const dynamic = "force-dynamic";

const INSTANCE_ID_PATTERN = /^[a-zA-Z0-9_-]{1,64}$/;

interface EmbedPageProps {
  searchParams: Promise<{
    key?: string | string[];
    origin?: string | string[];
    instanceId?: string | string[];
    preview?: string | string[];
  }>;
}

function firstParam(value: string | string[] | undefined): string | null {
  if (Array.isArray(value)) return value[0] ?? null;
  return value ?? null;
}

function EmbedErrorCard({ title, message }: { title: string; message: string }) {
  return (
    <main className="w-full bg-white p-6 sm:p-8 text-slate-900 font-sans">
      <div
        role="alert"
        className="mx-auto max-w-md rounded-2xl border border-rose-200 bg-rose-50/70 p-6 text-center space-y-2"
      >
        <AlertCircle className="mx-auto h-7 w-7 text-rose-600" aria-hidden="true" />
        <h1 className="text-base font-bold text-slate-900">{title}</h1>
        <p className="text-xs leading-relaxed text-slate-600">{message}</p>
      </div>
    </main>
  );
}

/**
 * Database-backed embeddable widget page.
 *
 * Framing security is enforced by dynamic `Content-Security-Policy: frame-ancestors`
 * headers in `src/proxy.ts` using ONLY verified domains from PostgreSQL.
 * The `origin` query parameter is strictly cross-checked against those verified
 * origins (plus same-origin app URL for dashboard preview) and is never trusted alone.
 */
export default async function EmbedPage({ searchParams }: EmbedPageProps) {
  const params = await searchParams;
  const key = firstParam(params.key);
  const rawOrigin = firstParam(params.origin);
  const rawInstanceId = firstParam(params.instanceId);

  if (!isDatabaseConfigured()) {
    return (
      <EmbedErrorCard
        title="Widget service not configured"
        message="PostgreSQL (DATABASE_URL) is not configured on this LensOS instance. Configure DATABASE_URL, run Prisma migrations, and seed the database to activate database-backed widgets."
      />
    );
  }

  let resolution;
  try {
    resolution = await resolvePublicWidgetByKey(key);
  } catch {
    return (
      <EmbedErrorCard
        title="Widget temporarily unavailable"
        message="Could not reach the tenant configuration database. Please try again shortly."
      />
    );
  }

  if (!resolution) {
    return (
      <EmbedErrorCard
        title="Widget could not be loaded"
        message="The provided public widget key is missing, invalid, or has been revoked. Please check your installation snippet's data-lensos-key attribute."
      />
    );
  }

  // Always allow same-origin app URL for the tenant's own dashboard preview pane.
  const postMessageOrigins = [...resolution.allowedOrigins];
  const appUrl = process.env.NEXT_PUBLIC_APP_URL;
  if (appUrl) {
    try {
      postMessageOrigins.push(new URL(appUrl).origin);
    } catch {
      // ignore invalid env value
    }
  }

  const targetOrigin = validateHostOrigin(rawOrigin, postMessageOrigins);
  const instanceId =
    rawInstanceId && INSTANCE_ID_PATTERN.test(rawInstanceId) ? rawInstanceId : "default";

  return (
    <LensEmbedClient
      tenant={resolution.config}
      targetOrigin={targetOrigin}
      instanceId={instanceId}
    />
  );
}

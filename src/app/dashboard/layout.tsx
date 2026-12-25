import Link from "next/link";
import { redirect } from "next/navigation";
import { Database } from "lucide-react";
import DashboardShell from "@/components/dashboard/DashboardShell";
import { getSessionUser, listUserTenants } from "@/lib/server/auth";
import { isDatabaseConfigured } from "@/lib/server/db";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  if (!isDatabaseConfigured()) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="max-w-lg w-full bg-white border border-slate-200 rounded-2xl shadow-sm p-8 space-y-4 text-center">
          <div className="mx-auto w-12 h-12 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center">
            <Database className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-bold text-slate-900">PostgreSQL Setup Required</h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            The multi-tenant dashboard requires a running PostgreSQL database. Copy{" "}
            <code className="bg-slate-100 px-1.5 py-0.5 rounded font-mono text-xs">.env.example</code>{" "}
            to <code className="bg-slate-100 px-1.5 py-0.5 rounded font-mono text-xs">.env</code>,
            set <code className="bg-slate-100 px-1.5 py-0.5 rounded font-mono text-xs">DATABASE_URL</code>,
            then run migrations and seed.
          </p>
          <pre className="text-left text-xs bg-slate-950 text-teal-200 rounded-xl p-4 overflow-x-auto font-mono">
{`docker compose up -d postgres
npx prisma migrate deploy
npx prisma db seed`}
          </pre>
          <Link
            href="/"
            className="inline-block rounded-xl bg-slate-900 text-white px-5 py-2.5 text-sm font-semibold hover:bg-slate-800"
          >
            Back to standalone calculator
          </Link>
        </div>
      </div>
    );
  }

  const user = await getSessionUser();
  if (!user) {
    redirect("/login?next=/dashboard");
  }

  const memberships = await listUserTenants(user.id);
  const stores = memberships.map((m) => ({
    id: m.tenant.id,
    slug: m.tenant.slug,
    name: m.tenant.name,
    role: m.role,
    isDemo: m.tenant.isDemo,
    currency: m.tenant.settings?.currency ?? "PKR",
  }));

  if (stores.length === 0) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-4">
          <h1 className="text-xl font-bold text-slate-900">No stores linked</h1>
          <p className="text-sm text-slate-600">
            Your account does not belong to any active optical store yet.
          </p>
          <Link
            href="/register"
            className="inline-block rounded-xl bg-amber-600 text-white px-5 py-2.5 text-sm font-semibold"
          >
            Create an optical store
          </Link>
        </div>
      </div>
    );
  }

  return (
    <DashboardShell
      user={{ id: user.id, name: user.name, email: user.email }}
      stores={stores}
    >
      {children}
    </DashboardShell>
  );
}

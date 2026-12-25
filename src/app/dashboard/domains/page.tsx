"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Plus, ShieldCheck, Clock, Trash2, RefreshCw, AlertCircle, CheckCircle2 } from "lucide-react";
import { useDashboard } from "@/components/dashboard/DashboardContext";

interface DomainRow {
  id: string;
  hostname: string;
  scheme: string;
  status: "PENDING" | "VERIFIED";
  isDemoAllowed: boolean;
  verifiedAt: string | null;
  verifications: Array<{
    id: string;
    method: "DNS_TXT" | "WELL_KNOWN_FILE";
    token: string;
    expectedRecord: string;
    status: "PENDING" | "VERIFIED" | "FAILED";
    lastError: string | null;
  }>;
}

export default function DomainsPage() {
  const { activeStore, canEdit } = useDashboard();
  const [domains, setDomains] = useState<DomainRow[]>([]);
  const [domainInput, setDomainInput] = useState("");
  const [method, setMethod] = useState<"DNS_TXT" | "WELL_KNOWN_FILE">("DNS_TXT");
  const [loading, setLoading] = useState(true);
  const [verifyingId, setVerifyingId] = useState<string | null>(null);
  const [status, setStatus] = useState<{ type: "ok" | "err"; msg: string } | null>(null);

  const load = () => {
    setLoading(true);
    fetch(`/api/tenants/${activeStore.id}/domains`)
      .then((r) => r.json())
      .then((d) => setDomains(d.domains ?? []))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeStore.id]);

  async function addDomain(e: FormEvent) {
    e.preventDefault();
    setStatus(null);
    const res = await fetch(`/api/tenants/${activeStore.id}/domains`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ domain: domainInput, method }),
    });
    const d = await res.json();
    if (!res.ok) {
      setStatus({ type: "err", msg: d.error || "Could not add domain." });
      return;
    }
    setDomainInput("");
    setStatus({ type: "ok", msg: "Domain added. Complete the verification challenge below to allow framing." });
    load();
  }

  async function verifyDomain(id: string) {
    setVerifyingId(id);
    setStatus(null);
    try {
      const res = await fetch(`/api/tenants/${activeStore.id}/domains/${id}`, {
        method: "POST",
      });
      const d = await res.json();
      if (!res.ok || !d.verified) {
        setStatus({ type: "err", msg: d.error || "Domain ownership check did not pass yet." });
      } else {
        setStatus({ type: "ok", msg: "Domain verified! It is now allowed in CSP frame-ancestors." });
      }
      load();
    } finally {
      setVerifyingId(null);
    }
  }

  async function removeDomain(row: DomainRow) {
    if (!window.confirm(`Remove ${row.hostname}? Any widget embedded on it will stop loading.`)) return;
    const res = await fetch(`/api/tenants/${activeStore.id}/domains/${row.id}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setStatus({ type: "ok", msg: `Removed ${row.hostname}.` });
      load();
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Website domains</h1>
        <p className="text-sm text-slate-500 mt-1">
          Only <strong>verified</strong> domains are permitted to embed your calculator via dynamic{" "}
          <code className="bg-slate-100 px-1 rounded font-mono text-xs">Content-Security-Policy: frame-ancestors</code> headers.
        </p>
      </div>

      {status && (
        <div
          role="status"
          className={`flex items-start gap-2 rounded-xl p-3 text-xs border ${
            status.type === "ok"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-rose-50 border-rose-200 text-rose-800"
          }`}
        >
          {status.type === "ok" ? <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" /> : <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />}
          <span>{status.msg}</span>
        </div>
      )}

      {canEdit && (
        <form onSubmit={addDomain} className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
          <div className="text-sm font-bold text-slate-900">Register a website domain</div>
          <div className="flex flex-col sm:flex-row gap-3">
            <input
              required
              value={domainInput}
              onChange={(e) => setDomainInput(e.target.value)}
              placeholder="https://shop.youropticalstore.com"
              className="flex-1 rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-amber-600"
            />
            <select
              value={method}
              onChange={(e) => setMethod(e.target.value as "DNS_TXT" | "WELL_KNOWN_FILE")}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm"
            >
              <option value="DNS_TXT">DNS TXT record</option>
              <option value="WELL_KNOWN_FILE">/.well-known/ file</option>
            </select>
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white px-5 py-2.5 text-sm font-semibold cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Add domain
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-6 text-sm text-slate-500">Loading domains…</div>
      ) : domains.length === 0 ? (
        <div className="bg-white border border-dashed border-slate-300 rounded-2xl p-8 text-center text-sm text-slate-500">
          No domains registered yet. Add your store&apos;s website domain above so external framing is authorized.
        </div>
      ) : (
        <div className="space-y-3">
          {domains.map((d) => {
            const v = d.verifications[0];
            return (
              <div key={d.id} className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    {d.status === "VERIFIED" ? (
                      <ShieldCheck className="w-5 h-5 text-emerald-600" />
                    ) : (
                      <Clock className="w-5 h-5 text-amber-600" />
                    )}
                    <span className="font-mono text-sm font-bold text-slate-900">
                      {d.scheme}://{d.hostname}
                    </span>
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      d.status === "VERIFIED"
                        ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                        : "bg-amber-50 text-amber-800 border border-amber-200"
                    }`}>
                      {d.status}
                    </span>
                    {d.isDemoAllowed && (
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600">
                        DEV DEMO ONLY
                      </span>
                    )}
                  </div>
                  {canEdit && (
                    <div className="flex items-center gap-2">
                      {d.status !== "VERIFIED" && (
                        <button
                          type="button"
                          disabled={verifyingId === d.id}
                          onClick={() => verifyDomain(d.id)}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white px-3 py-1.5 text-xs font-semibold cursor-pointer disabled:opacity-50"
                        >
                          <RefreshCw className={`w-3.5 h-3.5 ${verifyingId === d.id ? "animate-spin" : ""}`} />
                          Verify now
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => removeDomain(d)}
                        className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                        title="Remove domain"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>

                {d.status !== "VERIFIED" && v && (
                  <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 text-xs space-y-2">
                    {v.method === "DNS_TXT" ? (
                      <>
                        <p className="text-slate-700">
                          Add this <strong>TXT record</strong> to <code className="font-mono">{d.hostname}</code> (or <code className="font-mono">_lensos-verify.{d.hostname}</code>):
                        </p>
                        <code className="block rounded-lg bg-slate-950 text-teal-200 p-2.5 font-mono select-all">
                          {v.expectedRecord}
                        </code>
                      </>
                    ) : (
                      <>
                        <p className="text-slate-700">
                          Host a plain text file at <code className="font-mono">{d.scheme}://{d.hostname}/.well-known/lensos-verification.txt</code> containing:
                        </p>
                        <code className="block rounded-lg bg-slate-950 text-teal-200 p-2.5 font-mono select-all">
                          {v.expectedRecord}
                        </code>
                      </>
                    )}
                    {v.lastError && <p className="text-rose-700">{v.lastError}</p>}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

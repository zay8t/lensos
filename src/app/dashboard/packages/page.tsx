"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Plus, CheckCircle2, AlertCircle, Power, Trash2 } from "lucide-react";
import { useDashboard } from "@/components/dashboard/DashboardContext";

interface PkgRow {
  id: string;
  slug: string;
  code: string;
  name: string;
  indexLabel: string;
  indexNumber: number;
  badge: string;
  description: string;
  idealRange: string;
  coating: string;
  quoteCoatingLabel: string;
  features: string[];
  isActive: boolean;
  sortOrder: number;
}

export default function PackagesPage() {
  const { activeStore, canEdit } = useDashboard();
  const [packages, setPackages] = useState<PkgRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState<{ type: "ok" | "err"; msg: string } | null>(null);
  const [showNew, setShowNew] = useState(false);

  const [newSlug, setNewSlug] = useState("");
  const [newName, setNewName] = useState("");
  const [newCode, setNewCode] = useState("B6");
  const [newIndex, setNewIndex] = useState("1.60");
  const [newCoating, setNewCoating] = useState("Anti-Reflective HMC");
  const [newDesc, setNewDesc] = useState("Mid-index thin lens with scratch and reflection protection.");

  const load = () => {
    setLoading(true);
    fetch(`/api/tenants/${activeStore.id}/packages`)
      .then((r) => r.json())
      .then((d) => setPackages(d.packages ?? []))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeStore.id]);

  async function toggleActive(pkg: PkgRow) {
    setStatus(null);
    const res = await fetch(`/api/tenants/${activeStore.id}/packages/${pkg.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !pkg.isActive }),
    });
    const d = await res.json();
    if (!res.ok) {
      setStatus({ type: "err", msg: d.error || "Could not update package." });
      return;
    }
    setStatus({ type: "ok", msg: `${pkg.name} ${!pkg.isActive ? "enabled" : "disabled"}.` });
    load();
  }

  async function saveNameDesc(pkg: PkgRow, name: string, description: string) {
    setStatus(null);
    const res = await fetch(`/api/tenants/${activeStore.id}/packages/${pkg.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, description }),
    });
    const d = await res.json();
    if (!res.ok) {
      setStatus({ type: "err", msg: d.error || "Update failed." });
      return;
    }
    setStatus({ type: "ok", msg: `Saved "${name}".` });
    load();
  }

  async function deletePkg(pkg: PkgRow) {
    if (!window.confirm(`Delete "${pkg.name}"? This cannot be undone.`)) return;
    setStatus(null);
    const res = await fetch(`/api/tenants/${activeStore.id}/packages/${pkg.id}`, {
      method: "DELETE",
    });
    const d = await res.json();
    if (!res.ok) {
      setStatus({ type: "err", msg: d.error || "Delete failed." });
      return;
    }
    setStatus({ type: "ok", msg: `Deleted "${pkg.name}".` });
    load();
  }

  async function createPkg(e: FormEvent) {
    e.preventDefault();
    setStatus(null);
    const res = await fetch(`/api/tenants/${activeStore.id}/packages`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        slug: newSlug,
        code: newCode,
        name: newName,
        indexLabel: newIndex,
        indexNumber: Number(newIndex) || 1.56,
        badge: newCoating,
        description: newDesc,
        idealRange: "Everyday",
        coating: newCoating,
        quoteCoatingLabel: newCoating.toLowerCase(),
        features: [newDesc],
        isActive: true,
        sortOrder: packages.length,
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      setStatus({ type: "err", msg: d.error || "Could not create package." });
      return;
    }
    setShowNew(false);
    setNewSlug("");
    setNewName("");
    setStatus({ type: "ok", msg: "New lens package added. Set its prices in Pricing Management." });
    load();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Lens packages</h1>
          <p className="text-sm text-slate-500 mt-1">
            Rename, describe, add, or disable packages offered inside your calculator.
          </p>
        </div>
        {canEdit && (
          <button
            type="button"
            onClick={() => setShowNew((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white px-4 py-2 text-xs font-semibold cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add package
          </button>
        )}
      </div>

      {status && (
        <div
          role="status"
          className={`flex items-center gap-2 rounded-xl p-3 text-xs border ${
            status.type === "ok"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-rose-50 border-rose-200 text-rose-800"
          }`}
        >
          {status.type === "ok" ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
          {status.msg}
        </div>
      )}

      {showNew && canEdit && (
        <form onSubmit={createPkg} className="bg-white border border-amber-200 rounded-2xl p-5 space-y-4">
          <div className="text-sm font-bold text-slate-900">New lens package</div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <input required placeholder="slug (e.g. sv-160-hmc)" value={newSlug} onChange={(e) => setNewSlug(e.target.value.toLowerCase())} className="rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono" />
            <input required placeholder="Display name" value={newName} onChange={(e) => setNewName(e.target.value)} className="rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            <input required placeholder="Code (B6)" value={newCode} onChange={(e) => setNewCode(e.target.value)} className="rounded-xl border border-slate-300 px-3 py-2 text-sm" />
            <input required placeholder="Index (1.60)" value={newIndex} onChange={(e) => setNewIndex(e.target.value)} className="rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <input required placeholder="Coating" value={newCoating} onChange={(e) => setNewCoating(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          <input required placeholder="Short description" value={newDesc} onChange={(e) => setNewDesc(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          <div className="flex gap-2">
            <button type="submit" className="rounded-xl bg-slate-900 text-white px-4 py-2 text-xs font-semibold cursor-pointer">Create package</button>
            <button type="button" onClick={() => setShowNew(false)} className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold cursor-pointer">Cancel</button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-6 text-sm text-slate-500">Loading packages…</div>
      ) : (
        <div className="space-y-3">
          {packages.map((pkg) => (
            <PackageCard
              key={pkg.id}
              pkg={pkg}
              canEdit={canEdit}
              onToggle={() => toggleActive(pkg)}
              onSave={(name, desc) => saveNameDesc(pkg, name, desc)}
              onDelete={() => deletePkg(pkg)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function PackageCard({
  pkg,
  canEdit,
  onToggle,
  onSave,
  onDelete,
}: {
  pkg: PkgRow;
  canEdit: boolean;
  onToggle: () => void;
  onSave: (name: string, desc: string) => void;
  onDelete: () => void;
}) {
  const [name, setName] = useState(pkg.name);
  const [desc, setDesc] = useState(pkg.description);
  const dirty = name !== pkg.name || desc !== pkg.description;

  return (
    <div className={`bg-white border rounded-2xl p-5 space-y-3 ${pkg.isActive ? "border-slate-200" : "border-slate-200 opacity-70"}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs">
          <span className="font-mono font-bold bg-slate-100 px-2 py-0.5 rounded">{pkg.code}</span>
          <span className="font-mono text-slate-500">{pkg.slug}</span>
          <span className="text-slate-400">• Index {pkg.indexLabel}</span>
          <span className={`px-2 py-0.5 rounded-full font-bold text-[10px] ${pkg.isActive ? "bg-emerald-50 text-emerald-700 border border-emerald-200" : "bg-slate-100 text-slate-500"}`}>
            {pkg.isActive ? "ACTIVE" : "DISABLED"}
          </span>
        </div>
        {canEdit && (
          <div className="flex items-center gap-2">
            <button type="button" onClick={onToggle} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold hover:bg-slate-50 cursor-pointer">
              <Power className="w-3.5 h-3.5" />
              {pkg.isActive ? "Disable" : "Enable"}
            </button>
            <button type="button" onClick={onDelete} className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer" title="Delete package">
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <input
          disabled={!canEdit}
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold disabled:bg-slate-50"
        />
        <input
          disabled={!canEdit}
          value={desc}
          onChange={(e) => setDesc(e.target.value)}
          className="rounded-xl border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50"
        />
      </div>

      {canEdit && dirty && (
        <button
          type="button"
          onClick={() => onSave(name, desc)}
          className="rounded-lg bg-slate-900 text-white px-3.5 py-1.5 text-xs font-semibold cursor-pointer"
        >
          Save changes
        </button>
      )}
    </div>
  );
}

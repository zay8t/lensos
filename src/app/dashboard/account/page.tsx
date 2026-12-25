"use client";

import { useState, type FormEvent } from "react";
import { Save, KeyRound, CheckCircle2, AlertCircle } from "lucide-react";
import { useDashboard } from "@/components/dashboard/DashboardContext";

export default function AccountPage() {
  const { user, stores } = useDashboard();
  const [name, setName] = useState(user.name);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [profileStatus, setProfileStatus] = useState<{ type: "ok" | "err"; msg: string } | null>(null);
  const [pwStatus, setPwStatus] = useState<{ type: "ok" | "err"; msg: string } | null>(null);

  async function saveProfile(e: FormEvent) {
    e.preventDefault();
    setProfileStatus(null);
    const res = await fetch("/api/auth/account", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    });
    const d = await res.json();
    if (!res.ok) setProfileStatus({ type: "err", msg: d.error || "Update failed." });
    else setProfileStatus({ type: "ok", msg: "Display name updated." });
  }

  async function changePassword(e: FormEvent) {
    e.preventDefault();
    setPwStatus(null);
    const res = await fetch("/api/auth/password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ currentPassword, newPassword }),
    });
    const d = await res.json();
    if (!res.ok) setPwStatus({ type: "err", msg: d.error || "Password update failed." });
    else {
      setCurrentPassword("");
      setNewPassword("");
      setPwStatus({ type: "ok", msg: "Password changed successfully." });
    }
  }

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">Account settings</h1>
        <p className="text-sm text-slate-500 mt-1">Manage your personal login and view your store memberships.</p>
      </div>

      <form onSubmit={saveProfile} className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
        <h2 className="text-sm font-bold text-slate-900">Profile</h2>
        {profileStatus && (
          <div className={`flex items-center gap-2 rounded-xl p-3 text-xs border ${profileStatus.type === "ok" ? "bg-emerald-50 border-emerald-200 text-emerald-800" : "bg-rose-50 border-rose-200 text-rose-800"}`}>
            {profileStatus.type === "ok" ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
            {profileStatus.msg}
          </div>
        )}
        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-slate-700">Email</label>
          <input readOnly value={user.email} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-600" />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="acc-name" className="block text-xs font-semibold text-slate-700">Full name</label>
          <input id="acc-name" required value={name} onChange={(e) => setName(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm" />
        </div>
        <button type="submit" className="inline-flex items-center gap-2 rounded-xl bg-slate-900 text-white px-4 py-2 text-xs font-semibold cursor-pointer">
          <Save className="w-3.5 h-3.5" /> Save profile
        </button>
      </form>

      <form onSubmit={changePassword} className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
        <h2 className="text-sm font-bold text-slate-900">Change password</h2>
        {pwStatus && (
          <div className={`flex items-center gap-2 rounded-xl p-3 text-xs border ${pwStatus.type === "ok" ? "bg-emerald-50 border-emerald-200 text-emerald-800" : "bg-rose-50 border-rose-200 text-rose-800"}`}>
            {pwStatus.type === "ok" ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
            {pwStatus.msg}
          </div>
        )}
        <input type="password" required placeholder="Current password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm" />
        <input type="password" required minLength={8} placeholder="New password (min 8 characters)" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm" />
        <button type="submit" className="inline-flex items-center gap-2 rounded-xl bg-slate-900 text-white px-4 py-2 text-xs font-semibold cursor-pointer">
          <KeyRound className="w-3.5 h-3.5" /> Update password
        </button>
      </form>

      <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-3">
        <h2 className="text-sm font-bold text-slate-900">Store Memberships</h2>
        <div className="divide-y divide-slate-100">
          {stores.map((s) => (
            <div key={s.id} className="flex items-center justify-between py-2.5 text-xs">
              <div>
                <span className="font-semibold text-slate-900">{s.name}</span>
                <span className="text-slate-400 ml-2 font-mono">{s.slug}</span>
              </div>
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-bold text-slate-700">{s.role}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

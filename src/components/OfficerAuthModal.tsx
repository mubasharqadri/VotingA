"use client";

import React, { useState } from "react";
import { Check, KeyRound, Lock, LogOut, Shield, ShieldAlert, UserPlus, X } from "lucide-react";
import { OfficerRole, useApp } from "./ToastProvider";
import { RoleBadge } from "./StatusBadge";

const DEMO_ROLES: Array<{
  role: OfficerRole;
  name: string;
  email: string;
  badge: string;
  summary: string;
}> = [
  {
    role: "CHIEF_ADMIN",
    name: "Eleanor Vance",
    email: "admin@civitasroll.gov",
    badge: "CEO-001",
    summary: "Full governance: voters, transfers, polling stations, seal & delete constituencies.",
  },
  {
    role: "DISTRICT_OFFICER",
    name: "Tariq Mehmood",
    email: "officer@civitasroll.gov",
    badge: "DRO-204",
    summary: "Operational access: register voters, NADRA & biometric checks, FRC families & transfers.",
  },
  {
    role: "AUDITOR",
    name: "Ayesha Nair",
    email: "auditor@civitasroll.gov",
    badge: "AUD-089",
    summary: "Read-only RBAC clearance: inspect rolls, export CSV reports, review audit hashes.",
  },
];

export function OfficerAuthModal() {
  const { authModalOpen, setAuthModalOpen, user, setUser, toast } = useApp();
  const [tab, setTab] = useState<"roles" | "login" | "register">("roles");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Login state
  const [email, setEmail] = useState("admin@civitasroll.gov");
  const [password, setPassword] = useState("CivitasAdmin2026!");

  // Register state
  const [regName, setRegName] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [regDept, setRegDept] = useState("Regional Electoral Office");
  const [regRole, setRegRole] = useState<OfficerRole>("DISTRICT_OFFICER");

  if (!authModalOpen) return null;

  const switchRole = async (role: OfficerRole) => {
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/demo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Unable to switch role");
      setUser(data.user);
      toast(`Signed in as ${data.user.name}`, {
        description: `Clearance: ${data.user.role.replace("_", " ")} (${data.user.badgeCode})`,
        tone: role === "AUDITOR" ? "warning" : "success",
      });
      setAuthModalOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to switch role");
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogin = async (e: React.SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Login failed");
      setUser(data.user);
      toast(`Authenticated: ${data.user.name}`, {
        description: "Signed HTTP-only session established and logged to audit ledger.",
      });
      setAuthModalOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed");
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegister = async (e: React.SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: regName,
          email: regEmail,
          password: regPassword,
          department: regDept,
          role: regRole,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Registration failed");
      setUser(data.user);
      toast(`Officer account created`, {
        description: `Credential ${data.user.badgeCode} provisioned for ${data.user.name}.`,
      });
      setAuthModalOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Registration failed");
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogout = async () => {
    setSubmitting(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      setUser(null);
      toast("Signed out safely", {
        description: "Write mutations are now locked until an officer signs in.",
        tone: "info",
      });
      setAuthModalOpen(false);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs"
      onClick={() => setAuthModalOpen(false)}
    >
      <div
        className="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between border-b border-slate-200 bg-slate-900 px-6 py-5 text-white">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 ring-1 ring-white/20">
              <Shield className="h-5 w-5 text-blue-300" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold tracking-tight">
                Officer Access & RBAC Portal
              </h2>
              <p className="text-xs text-slate-300">
                Cryptographically signed JWT sessions · bcrypt verified
              </p>
            </div>
          </div>
          <button
            onClick={() => setAuthModalOpen(false)}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Active session banner */}
        {user && (
          <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-6 py-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="truncate text-sm font-semibold text-slate-900">{user.name}</span>
                <RoleBadge role={user.role} compact />
              </div>
              <p className="font-mono text-[11px] text-slate-500">
                {user.badgeCode} · {user.email}
                {user.isPreviewSession ? " · Sandbox Preview" : " · Verified JWT"}
              </p>
            </div>
            <button
              onClick={handleLogout}
              disabled={submitting}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </button>
          </div>
        )}

        {/* Tabs */}
        <div className="grid grid-cols-3 border-b border-slate-200 bg-white px-6 pt-3">
          {[
            { id: "roles", label: "Quick RBAC", icon: Shield },
            { id: "login", label: "Sign In", icon: KeyRound },
            { id: "register", label: "Provision", icon: UserPlus },
          ].map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                onClick={() => {
                  setTab(t.id as typeof tab);
                  setError(null);
                }}
                className={`flex items-center justify-center gap-1.5 border-b-2 pb-2.5 text-xs font-semibold transition-colors ${
                  active
                    ? "border-blue-700 text-blue-700"
                    : "border-transparent text-slate-500 hover:text-slate-800"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>

        <div className="p-6">
          {error && (
            <div className="mb-4 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800">
              <ShieldAlert className="h-4 w-4 shrink-0" />
              {error}
            </div>
          )}

          {tab === "roles" && (
            <div className="space-y-2.5">
              <p className="mb-3 text-xs leading-relaxed text-slate-600">
                Switch between seeded official credentials to verify server-enforced Role-Based
                Access Control across all API endpoints and audit logs.
              </p>
              {DEMO_ROLES.map((item) => {
                const isCurrent = user?.email === item.email && !user.isPreviewSession;
                return (
                  <button
                    key={item.role}
                    disabled={submitting}
                    onClick={() => switchRole(item.role)}
                    className={`flex w-full items-start justify-between rounded-xl border p-3.5 text-left transition-all ${
                      isCurrent
                        ? "border-blue-600 bg-blue-50/50 ring-1 ring-blue-600/20"
                        : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50"
                    }`}
                  >
                    <div className="pr-3">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-slate-900">{item.name}</span>
                        <RoleBadge role={item.role} compact />
                      </div>
                      <p className="mt-0.5 font-mono text-[11px] text-slate-500">
                        {item.badge} · {item.email}
                      </p>
                      <p className="mt-1.5 text-xs text-slate-600">{item.summary}</p>
                    </div>
                    <div className="mt-1 shrink-0">
                      {isCurrent ? (
                        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-blue-700 text-white">
                          <Check className="h-3.5 w-3.5" />
                        </span>
                      ) : (
                        <span className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700">
                          Activate
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {tab === "login" && (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Official Email
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
                  placeholder="officer@civitasroll.gov"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                  Password
                </label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
                />
                <p className="mt-1.5 text-[11px] text-slate-500">
                  Demo admin: <span className="font-mono">admin@civitasroll.gov</span> /{" "}
                  <span className="font-mono">CivitasAdmin2026!</span>
                </p>
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
              >
                <Lock className="h-4 w-4" />
                {submitting ? "Verifying credentials..." : "Sign In to Electoral Console"}
              </button>
            </form>
          )}

          {tab === "register" && (
            <form onSubmit={handleRegister} className="space-y-3.5">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Officer Full Name
                  </label>
                  <input
                    required
                    value={regName}
                    onChange={(e) => setRegName(e.target.value)}
                    placeholder="Jordan Alverez"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Clearance Role
                  </label>
                  <select
                    value={regRole}
                    onChange={(e) => setRegRole(e.target.value as OfficerRole)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                  >
                    <option value="DISTRICT_OFFICER">District Officer</option>
                    <option value="CHIEF_ADMIN">Chief Electoral Officer</option>
                    <option value="AUDITOR">Compliance Auditor (Read-Only)</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Official Email
                </label>
                <input
                  type="email"
                  required
                  value={regEmail}
                  onChange={(e) => setRegEmail(e.target.value)}
                  placeholder="j.alverez@civitasroll.gov"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Department
                  </label>
                  <input
                    required
                    value={regDept}
                    onChange={(e) => setRegDept(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Password (8+ chars)
                  </label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={regPassword}
                    onChange={(e) => setRegPassword(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
              >
                <UserPlus className="h-4 w-4" />
                {submitting ? "Provisioning..." : "Create Officer Account"}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

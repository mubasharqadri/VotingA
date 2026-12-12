"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Accessibility,
  ArrowRight,
  ArrowRightLeft,
  Building2,
  Check,
  CheckCircle2,
  FileSpreadsheet,
  Fingerprint,
  Globe2,
  Landmark,
  ShieldCheck,
  Skull,
  UserCheck,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AppShell } from "@/components/AppShell";
import { ConstituencyMap, MapConstituencyMetric } from "@/components/ConstituencyMap";
import { VoterFormModal, ConstituencyOption, StationOption } from "@/components/VoterFormModal";
import { useApp } from "@/components/ToastProvider";
import { formatDateTime, formatNumber, formatPct } from "@/lib/format";

interface OverviewResponse {
  kpis: {
    totalVoters: number;
    verifiedVoters: number;
    verifiedPct: number;
    pendingVoters: number;
    flaggedVoters: number;
    transferredVoters: number;
    deceasedVoters: number;
    inactiveVoters: number;
    nadraVerifiedCount: number;
    nadraVerifiedPct: number;
    expiredCnicCount: number;
    faceVerifiedCount: number;
    thumbVerifiedCount: number;
    fullBiometricCount: number;
    fullBiometricPct: number;
    abroadVotersCount: number;
    disabilityVotersCount: number;
    ntnRegisteredCount: number;
    totalFamilyLinks: number;
    totalConstituencies: number;
    activeConstituencies: number;
    sealedConstituencies: number;
    reviewConstituencies: number;
    totalStations: number;
    readyStations: number;
    accessibleStations: number;
    accessiblePct: number;
    totalCapacity: number;
    totalEvmUnits: number;
    capacityUtilizationPct: number;
    pendingTransfersCount: number;
    avgHistoricalTurnoutPct: number;
    totalAuditCount: number;
  };
  statusBreakdown: Array<{ status: string; count: number }>;
  genderBreakdown: Array<{ gender: string; count: number }>;
  ageBreakdown: Array<{ bracket: string; count: number }>;
  constituencyMetrics: MapConstituencyMetric[];
  pendingTransfers: Array<{
    id: number;
    referenceCode: string;
    voterName: string;
    voterEpic: string;
    fromCode: string;
    toCode: string;
    toName: string;
    reason: string;
    createdAt: string;
  }>;
  recentAudit: Array<{
    id: number;
    eventHash: string;
    actorName: string;
    actorRole: string;
    action: string;
    entityId: string;
    summary: string;
    createdAt: string;
  }>;
}

const STATUS_COLORS: Record<string, string> = {
  VERIFIED: "#059669",
  PENDING: "#D97706",
  TRANSFERRED: "#0284C7",
  FLAGGED: "#E11D48",
  DECEASED: "#27272A",
  INACTIVE: "#94A3B8",
};

const STATUS_LABELS: Record<string, string> = {
  VERIFIED: "Verified",
  PENDING: "Pending",
  TRANSFERRED: "Transferred",
  FLAGGED: "Flagged",
  DECEASED: "Deceased",
  INACTIVE: "Inactive",
};

export default function ExecutiveDashboardPage() {
  const router = useRouter();
  const { toast, openAuthModal, setPendingTransferCount } = useApp();
  const [data, setData] = useState<OverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [registerOpen, setRegisterOpen] = useState(false);
  const [constituencies, setConstituencies] = useState<ConstituencyOption[]>([]);
  const [stations, setStations] = useState<StationOption[]>([]);
  const [busyTransferId, setBusyTransferId] = useState<number | null>(null);

  const loadData = useCallback(async () => {
    try {
      const [ovRes, stRes] = await Promise.all([
        fetch("/api/analytics/overview", { cache: "no-store" }),
        fetch("/api/polling-stations", { cache: "no-store" }),
      ]);
      if (ovRes.ok) {
        const ov: OverviewResponse = await ovRes.json();
        setData(ov);
        setPendingTransferCount(ov.kpis.pendingTransfersCount);
        setConstituencies(
          ov.constituencyMetrics.map((c) => ({
            id: c.id,
            code: c.code,
            name: c.name,
            stateOrRegion: c.stateOrRegion,
          }))
        );
      }
      if (stRes.ok) {
        const sd = await stRes.json();
        setStations(
          (sd.stations ?? []).map((s: StationOption) => ({
            id: s.id,
            constituencyId: s.constituencyId,
            stationCode: s.stationCode,
            name: s.name,
            wardNumber: s.wardNumber,
          }))
        );
      }
    } catch {
      toast("Failed to load electoral overview", { tone: "error" });
    } finally {
      setLoading(false);
    }
  }, [setPendingTransferCount, toast]);

  useEffect(() => {
    const t = setTimeout(loadData, 0);
    return () => clearTimeout(t);
  }, [loadData]);

  const handleQuickTransferDecision = async (id: number, decision: "APPROVED" | "REJECTED") => {
    setBusyTransferId(id);
    try {
      const res = await fetch(`/api/transfers/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ decision }),
      });
      const json = await res.json();
      if (res.status === 401) {
        openAuthModal();
        return;
      }
      if (!res.ok) throw new Error(json.error || "Unable to review petition");
      toast(decision === "APPROVED" ? "Vote transferred atomically" : "Transfer rejected", {
        description:
          decision === "APPROVED"
            ? "Elector moved to destination constituency & provenance logged."
            : "Petition declined and logged in audit ledger.",
        tone: decision === "APPROVED" ? "success" : "info",
      });
      loadData();
    } catch (err) {
      toast("Action denied", {
        description: err instanceof Error ? err.message : "Error",
        tone: "error",
      });
    } finally {
      setBusyTransferId(null);
    }
  };

  const kpis = data?.kpis;
  const femaleCount = data?.genderBreakdown.find((g) => g.gender === "FEMALE")?.count ?? 0;
  const maleCount = data?.genderBreakdown.find((g) => g.gender === "MALE")?.count ?? 0;
  const nbCount = data?.genderBreakdown.find((g) => g.gender === "NON_BINARY")?.count ?? 0;
  const totalGender = Math.max(1, femaleCount + maleCount + nbCount);

  return (
    <AppShell
      title="Executive Command Center"
      subtitle="Pakistan electoral constituencies, NADRA CNIC verification & biometric voter intelligence"
      actions={
        <button
          onClick={() => setRegisterOpen(true)}
          className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-blue-800"
        >
          <UserPlus className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Register Voter</span>
          <span className="sm:hidden">New</span>
        </button>
      }
    >
      <div className="space-y-6">
        {/* Hero Masthead */}
        <section className="relative overflow-hidden rounded-2xl border border-slate-200 bg-slate-900 shadow-sm">
          <img
            src="/images/hero-civic.png"
            alt="Civic Parliament Architecture"
            className="absolute inset-0 h-full w-full object-cover opacity-30 mix-blend-luminosity"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-slate-950/95 via-slate-900/90 to-emerald-950/75" />

          <div className="relative flex flex-col justify-between gap-6 px-6 py-7 lg:flex-row lg:items-end lg:px-8">
            <div className="max-w-2xl">
              <div className="inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-500/15 px-3 py-1 text-[11px] font-semibold text-emerald-200 backdrop-blur-xs">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                Pakistan ECP 2026 Electoral Roll · NADRA Verisys & Biometrics Linked
              </div>
              <h2 className="mt-3 font-display text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
                Constituency-Indexed CNIC Voter Registry
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-300">
                Comprehensive electoral governance platform integrating 13-digit Pakistan CNIC
                verification, Face &amp; Thumb biometric scanning, NADRA FRC family trees, Street/House
                permanent &amp; current addresses, FBR NTN, education, business profiles,{" "}
                <span className="font-urdu text-emerald-200" dir="rtl">
                  معذوری
                </span>{" "}
                accessibility, overseas tracking, and vote transfers.
              </p>

              <div className="mt-5 flex flex-wrap items-center gap-2.5">
                <button
                  onClick={() => setRegisterOpen(true)}
                  className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-xs font-bold text-slate-950 shadow-sm hover:bg-emerald-50"
                >
                  <UserPlus className="h-4 w-4 text-emerald-700" />
                  Register Elector (Form-21)
                </button>
                <Link
                  href="/voters?inspect=1"
                  className="inline-flex items-center gap-2 rounded-xl border border-emerald-400/35 bg-emerald-500/20 px-4 py-2.5 text-xs font-semibold text-white backdrop-blur-xs hover:bg-emerald-500/30"
                >
                  <Fingerprint className="h-4 w-4 text-emerald-300" />
                  Open Biometric Dossier
                </Link>
                <Link
                  href="/reports"
                  className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-xs font-semibold text-white backdrop-blur-xs hover:bg-white/15"
                >
                  <FileSpreadsheet className="h-4 w-4 text-blue-300" />
                  A4 Reports (PDF / Excel)
                </Link>
                <Link
                  href="/lookup"
                  className="inline-flex items-center gap-2 rounded-xl border border-white/15 px-3.5 py-2.5 text-xs font-semibold text-slate-200 hover:bg-white/10 hover:text-white"
                >
                  <UserCheck className="h-4 w-4 text-blue-300" />
                  Public CNIC Lookup
                </Link>
              </div>
            </div>

            <div className="grid shrink-0 grid-cols-3 gap-2.5 sm:gap-3">
              <div className="rounded-xl border border-white/15 bg-white/8 px-3.5 py-3 backdrop-blur-xs">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-300">
                  NADRA OK
                </p>
                <p className="mt-1 font-display text-xl font-extrabold text-emerald-300 tabular-nums">
                  {kpis ? formatPct(kpis.nadraVerifiedPct, 0) : "—"}
                </p>
                <p className="text-[10px] text-slate-300">
                  {kpis ? `${kpis.nadraVerifiedCount} CNICs` : ""}
                </p>
              </div>
              <div className="rounded-xl border border-white/15 bg-white/8 px-3.5 py-3 backdrop-blur-xs">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-300">
                  FRC Links
                </p>
                <p className="mt-1 font-display text-xl font-extrabold text-white tabular-nums">
                  {kpis ? formatNumber(kpis.totalFamilyLinks) : "—"}
                </p>
                <p className="text-[10px] text-blue-200">Family records</p>
              </div>
              <div className="rounded-xl border border-white/15 bg-white/8 px-3.5 py-3 backdrop-blur-xs">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-300">
                  Audit Chain
                </p>
                <p className="mt-1 font-display text-xl font-extrabold text-white tabular-nums">
                  {kpis ? formatNumber(kpis.totalAuditCount) : "—"}
                </p>
                <p className="text-[10px] text-emerald-300">SHA-256 logs</p>
              </div>
            </div>
          </div>
        </section>

        {/* Primary 4 KPI Cards */}
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {loading || !kpis ? (
            Array.from({ length: 4 }).map((_, i) => (
              <div
                key={i}
                className="h-32 animate-pulse rounded-2xl border border-slate-200 bg-white p-5"
              />
            ))
          ) : (
            <>
              <Link
                href="/voters"
                className="group rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs transition-all hover:border-blue-300 hover:shadow-md"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-500">
                    Total Registered Voters
                  </span>
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-700 group-hover:bg-blue-700 group-hover:text-white">
                    <Users className="h-4.5 w-4.5" />
                  </span>
                </div>
                <p className="mt-3 font-display text-3xl font-extrabold tracking-tight text-slate-950 tabular-nums">
                  {formatNumber(kpis.totalVoters)}
                </p>
                <div className="mt-2.5 flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {formatPct(kpis.verifiedPct)} verified
                  </span>
                  <span className="text-slate-400 tabular-nums">
                    {kpis.ntnRegisteredCount} w/ NTN
                  </span>
                </div>
              </Link>

              <Link
                href="/voters?nadraStatus=VERIFIED"
                className="group rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs transition-all hover:border-emerald-300 hover:shadow-md"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-500">
                    NADRA CNIC Verified
                  </span>
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 group-hover:bg-emerald-700 group-hover:text-white">
                    <ShieldCheck className="h-4.5 w-4.5" />
                  </span>
                </div>
                <p className="mt-3 font-display text-3xl font-extrabold tracking-tight text-emerald-800 tabular-nums">
                  {formatPct(kpis.nadraVerifiedPct)}
                </p>
                <div className="mt-2.5 flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-700 tabular-nums">
                    {kpis.nadraVerifiedCount}/{kpis.totalVoters} verified
                  </span>
                  {kpis.expiredCnicCount > 0 && (
                    <span className="font-semibold text-orange-700 tabular-nums">
                      {kpis.expiredCnicCount} expired
                    </span>
                  )}
                </div>
              </Link>

              <Link
                href="/constituencies"
                className="group rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs transition-all hover:border-slate-300 hover:shadow-md"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-500">
                    Constituencies & Booths
                  </span>
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-800 group-hover:bg-slate-900 group-hover:text-white">
                    <Landmark className="h-4.5 w-4.5" />
                  </span>
                </div>
                <p className="mt-3 font-display text-3xl font-extrabold tracking-tight text-slate-950 tabular-nums">
                  {kpis.totalConstituencies}
                  <span className="ml-1.5 text-base font-semibold text-slate-400">
                    seats · {kpis.readyStations}/{kpis.totalStations} booths
                  </span>
                </p>
                <div className="mt-2.5 flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-700">
                    {kpis.activeConstituencies} active · {kpis.sealedConstituencies} sealed
                  </span>
                  <span className="inline-flex items-center gap-1 text-slate-400">
                    <Building2 className="h-3 w-3" /> {kpis.totalEvmUnits} EVMs
                  </span>
                </div>
              </Link>

              <Link
                href="/voters"
                className="group rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs transition-all hover:border-indigo-300 hover:shadow-md"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-500">
                    Face & Thumb Biometrics
                  </span>
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700 group-hover:bg-indigo-700 group-hover:text-white">
                    <Fingerprint className="h-4.5 w-4.5" />
                  </span>
                </div>
                <p className="mt-3 font-display text-3xl font-extrabold tracking-tight text-slate-950 tabular-nums">
                  {formatPct(kpis.fullBiometricPct)}
                </p>
                <div className="mt-2.5 flex items-center justify-between text-xs">
                  <span className="font-semibold text-indigo-700 tabular-nums">
                    {kpis.faceVerifiedCount} face · {kpis.thumbVerifiedCount} thumb
                  </span>
                  <span className="text-slate-400 tabular-nums">dual-matched</span>
                </div>
              </Link>
            </>
          )}
        </section>

        {/* Secondary Special Cohort Quick-Filter Strip */}
        {kpis && (
          <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Link
              href="/voters?residencyStatus=ABROAD"
              className="flex items-center justify-between rounded-xl border border-indigo-200/70 bg-white px-4 py-3 text-xs shadow-2xs transition-colors hover:bg-indigo-50/60"
            >
              <span className="flex items-center gap-2 font-semibold text-slate-800">
                <Globe2 className="h-4 w-4 text-indigo-600" />
                Abroad (Overseas)
              </span>
              <span className="font-mono text-sm font-extrabold text-indigo-700 tabular-nums">
                {kpis.abroadVotersCount}
              </span>
            </Link>
            <Link
              href="/voters?hasDisability=true"
              className="flex items-center justify-between rounded-xl border border-violet-200/70 bg-white px-4 py-3 text-xs shadow-2xs transition-colors hover:bg-violet-50/60"
            >
              <span className="flex items-center gap-2 font-semibold text-slate-800">
                <Accessibility className="h-4 w-4 text-violet-600" />
                <span className="font-urdu text-sm" dir="rtl">
                  معذوری
                </span>{" "}
                (Special)
              </span>
              <span className="font-mono text-sm font-extrabold text-violet-700 tabular-nums">
                {kpis.disabilityVotersCount}
              </span>
            </Link>
            <Link
              href="/voters?status=TRANSFERRED"
              className="flex items-center justify-between rounded-xl border border-sky-200/70 bg-white px-4 py-3 text-xs shadow-2xs transition-colors hover:bg-sky-50/60"
            >
              <span className="flex items-center gap-2 font-semibold text-slate-800">
                <ArrowRightLeft className="h-4 w-4 text-sky-600" />
                Vote Transferred
              </span>
              <span className="font-mono text-sm font-extrabold text-sky-700 tabular-nums">
                {kpis.transferredVoters}
              </span>
            </Link>
            <Link
              href="/voters?status=DECEASED"
              className="flex items-center justify-between rounded-xl border border-zinc-300 bg-white px-4 py-3 text-xs shadow-2xs transition-colors hover:bg-zinc-100"
            >
              <span className="flex items-center gap-2 font-semibold text-slate-800">
                <Skull className="h-4 w-4 text-zinc-700" />
                Deceased (Died)
              </span>
              <span className="font-mono text-sm font-extrabold text-zinc-900 tabular-nums">
                {kpis.deceasedVoters}
              </span>
            </Link>
          </section>
        )}

        {/* Interactive Constituency Cartogram */}
        {data && <ConstituencyMap metrics={data.constituencyMetrics} />}

        {/* Charts Row 1 */}
        {data && (
          <section className="grid grid-cols-1 gap-6 xl:grid-cols-12">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs xl:col-span-8">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-sm font-bold text-slate-950">
                    Registered vs. Verified Voters by Constituency
                  </h3>
                  <p className="text-xs text-slate-500">
                    Click any constituency bar to open its deep-dive CNIC voter roll
                  </p>
                </div>
                <div className="flex items-center gap-4 text-xs">
                  <span className="inline-flex items-center gap-1.5 text-slate-600">
                    <span className="h-2.5 w-2.5 rounded-xs bg-slate-900" />
                    Registered
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-slate-600">
                    <span className="h-2.5 w-2.5 rounded-xs bg-emerald-600" />
                    Verified
                  </span>
                </div>
              </div>
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={data.constituencyMetrics}
                    margin={{ top: 8, right: 8, left: -16, bottom: 4 }}
                    barGap={3}
                  >
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                    <XAxis
                      dataKey="code"
                      tick={{ fontSize: 11, fill: "#64748B", fontFamily: "var(--font-mono)" }}
                      axisLine={{ stroke: "#E2E8F0" }}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fontSize: 11, fill: "#64748B" }}
                      axisLine={false}
                      tickLine={false}
                      allowDecimals={false}
                    />
                    <Tooltip
                      cursor={{ fill: "#F1F5F9" }}
                      contentStyle={{
                        borderRadius: "12px",
                        border: "1px solid #E2E8F0",
                        fontSize: "12px",
                      }}
                    />
                    <Bar
                      dataKey="registered"
                      name="Registered"
                      fill="#0F172A"
                      radius={[5, 5, 0, 0]}
                      className="cursor-pointer"
                      onClick={(barData) => {
                        if (barData?.id) router.push(`/constituencies/${barData.id}`);
                      }}
                    />
                    <Bar
                      dataKey="verified"
                      name="Verified"
                      fill="#059669"
                      radius={[5, 5, 0, 0]}
                      className="cursor-pointer"
                      onClick={(barData) => {
                        if (barData?.id) router.push(`/constituencies/${barData.id}`);
                      }}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs xl:col-span-4">
              <div>
                <h3 className="font-display text-sm font-bold text-slate-950">
                  Roll Status Distribution
                </h3>
                <p className="text-xs text-slate-500">Including transferred & deceased rolls</p>

                <div className="relative mt-2 h-48 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={data.statusBreakdown.filter((s) => s.count > 0)}
                        dataKey="count"
                        nameKey="status"
                        innerRadius={52}
                        outerRadius={76}
                        paddingAngle={2}
                        strokeWidth={0}
                      >
                        {data.statusBreakdown
                          .filter((s) => s.count > 0)
                          .map((entry) => (
                            <Cell
                              key={entry.status}
                              fill={STATUS_COLORS[entry.status] ?? "#64748B"}
                            />
                          ))}
                      </Pie>
                      <Tooltip
                        formatter={(val, name) => [
                          `${val} electors`,
                          STATUS_LABELS[String(name)] ?? String(name),
                        ]}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                    <span className="font-display text-xl font-extrabold text-slate-950 tabular-nums">
                      {formatPct(data.kpis.verifiedPct, 0)}
                    </span>
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      Verified
                    </span>
                  </div>
                </div>

                <div className="mt-1 grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs">
                  {data.statusBreakdown.map((s) => (
                    <div key={s.status} className="flex items-center justify-between">
                      <span className="flex items-center gap-1.5 text-slate-600">
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: STATUS_COLORS[s.status] ?? "#94A3B8" }}
                        />
                        {STATUS_LABELS[s.status] ?? s.status}
                      </span>
                      <span className="font-mono font-semibold text-slate-900 tabular-nums">
                        {s.count}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="mt-5 border-t border-slate-100 pt-4">
                <div className="mb-1.5 flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-700">Gender Balance</span>
                  <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                    {((maleCount / totalGender) * 100).toFixed(0)}% M ·{" "}
                    {((femaleCount / totalGender) * 100).toFixed(0)}% F
                    {nbCount > 0 ? ` · ${((nbCount / totalGender) * 100).toFixed(0)}% O` : ""}
                  </span>
                </div>
                <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="bg-slate-800"
                    style={{ width: `${(maleCount / totalGender) * 100}%` }}
                  />
                  <div
                    className="bg-blue-600"
                    style={{ width: `${(femaleCount / totalGender) * 100}%` }}
                  />
                  <div
                    className="bg-teal-500"
                    style={{ width: `${(nbCount / totalGender) * 100}%` }}
                  />
                </div>
              </div>
            </div>
          </section>
        )}

        {/* Row 3 */}
        {data && (
          <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs lg:col-span-4">
              <div className="mb-3 flex items-center justify-between">
                <div>
                  <h3 className="font-display text-sm font-bold text-slate-950">Age Cohorts</h3>
                  <p className="text-xs text-slate-500">Eligible 18+ brackets</p>
                </div>
                <Link
                  href="/analytics"
                  className="text-xs font-semibold text-blue-700 hover:underline"
                >
                  Deep dive →
                </Link>
              </div>
              <div className="h-52 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={data.ageBreakdown}
                    layout="vertical"
                    margin={{ top: 4, right: 16, left: 0, bottom: 4 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#E2E8F0" />
                    <XAxis type="number" hide />
                    <YAxis
                      dataKey="bracket"
                      type="category"
                      width={48}
                      tick={{ fontSize: 11, fill: "#475569", fontFamily: "var(--font-mono)" }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip />
                    <Bar dataKey="count" fill="#1D4ED8" radius={[0, 6, 6, 0]} barSize={24} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs lg:col-span-4">
              <div className="mb-3 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <ArrowRightLeft className="h-4 w-4 text-amber-600" />
                  <div>
                    <h3 className="font-display text-sm font-bold text-slate-950">
                      Pending Vote Transfers
                    </h3>
                    <p className="text-xs text-slate-500">ECP Form-21 relocations</p>
                  </div>
                </div>
                <Link
                  href="/transfers"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:underline"
                >
                  All ({data.kpis.pendingTransfersCount}) <ArrowRight className="h-3 w-3" />
                </Link>
              </div>
              <div className="flex-1 space-y-2.5">
                {data.pendingTransfers.length === 0 ? (
                  <div className="flex h-44 flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 text-xs text-slate-500">
                    All transfer petitions reviewed.
                  </div>
                ) : (
                  data.pendingTransfers.slice(0, 4).map((t) => (
                    <div
                      key={t.id}
                      className="rounded-xl border border-slate-200 bg-slate-50/60 p-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-xs font-bold text-slate-900">{t.voterName}</p>
                          <p className="font-mono text-[10px] text-slate-500">
                            {t.fromCode} → <span className="font-bold text-blue-700">{t.toCode}</span>{" "}
                            · {t.voterEpic}
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            disabled={busyTransferId === t.id}
                            onClick={() => handleQuickTransferDecision(t.id, "APPROVED")}
                            className="rounded-lg bg-emerald-600 p-1.5 text-white hover:bg-emerald-700"
                            title="Approve & Transfer Vote"
                          >
                            <Check className="h-3 w-3" />
                          </button>
                          <button
                            disabled={busyTransferId === t.id}
                            onClick={() => handleQuickTransferDecision(t.id, "REJECTED")}
                            className="rounded-lg border border-rose-200 bg-white p-1.5 text-rose-600 hover:bg-rose-50"
                            title="Reject"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs lg:col-span-4">
              <div className="mb-3 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-emerald-600" />
                  <div>
                    <h3 className="font-display text-sm font-bold text-slate-950">
                      Recent Audit Ledger
                    </h3>
                    <p className="text-xs text-slate-500">SHA-256 governance stream</p>
                  </div>
                </div>
                <Link
                  href="/audit"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:underline"
                >
                  Ledger <ArrowRight className="h-3 w-3" />
                </Link>
              </div>
              <div className="flex-1 space-y-2.5">
                {data.recentAudit.slice(0, 5).map((log) => (
                  <div
                    key={log.id}
                    className="flex items-start gap-2.5 border-b border-slate-100 pb-2.5 last:border-none last:pb-0"
                  >
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-600" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[10px] font-bold text-slate-700">
                          {log.action}
                        </span>
                        <span className="font-mono text-[9px] text-slate-400">
                          #{log.eventHash.slice(0, 8)}
                        </span>
                      </div>
                      <p className="mt-0.5 line-clamp-1 text-xs text-slate-600">{log.summary}</p>
                      <p className="mt-0.5 text-[10px] text-slate-400">
                        {log.actorName} · {formatDateTime(log.createdAt)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}
      </div>

      <VoterFormModal
        open={registerOpen}
        onClose={() => setRegisterOpen(false)}
        onSaved={loadData}
        constituencies={constituencies}
        stations={stations}
      />
    </AppShell>
  );
}

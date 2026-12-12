"use client";

import React, { use, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Accessibility,
  ArrowLeft,
  BarChart3,
  Building2,
  CheckCircle2,
  Download,
  Edit3,
  FileSpreadsheet,
  FileText,
  Mail,
  MapPin,
  Plus,
  Search,
  ShieldCheck,
  UserPlus,
  Users,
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
import {
  ConstituencyStatusBadge,
  StationStatusBadge,
  VoterStatusBadge,
} from "@/components/StatusBadge";
import {
  ConstituencyFormModal,
  EditableConstituency,
} from "@/components/ConstituencyFormModal";
import { EditableStation, StationFormModal } from "@/components/StationFormModal";
import {
  ConstituencyOption,
  EditableVoter,
  StationOption,
  VoterFormModal,
} from "@/components/VoterFormModal";
import { VoterDossierDrawer } from "@/components/VoterDossierDrawer";
import { useApp } from "@/components/ToastProvider";
import {
  CATEGORY_LABELS,
  GENDER_LABELS,
  RESERVATION_LABELS,
  TIER_LABELS,
  formatDateTime,
  formatNumber,
  formatPct,
} from "@/lib/format";

interface ConstituencyDetailPayload {
  constituency: EditableConstituency & { id: number };
  summary: {
    registeredVoters: number;
    verifiedVoters: number;
    pendingVoters: number;
    flaggedVoters: number;
    transferredVoters: number;
    verifiedPct: number;
    coveragePct: number;
    stationCount: number;
    readyStations: number;
    accessibleStations: number;
    totalCapacity: number;
    avgLoadPerStation: number;
    priorVotedPct: number;
  };
  demographics: {
    status: Array<{ status: string; count: number }>;
    gender: Array<{ gender: string; count: number }>;
    age: Array<{ bracket: string; count: number }>;
    category: Array<{ category: string; count: number }>;
  };
  stations: Array<
    EditableStation & {
      id: number;
      assignedVoters: number;
      utilizationPct: number;
    }
  >;
  auditLogs: Array<{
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

interface VoterRow extends EditableVoter {
  id: number;
  age: number;
  serialNumber: number;
  stationCode: string | null;
  stationName: string | null;
  wardNumber: string | null;
}

const GENDER_COLORS: Record<string, string> = {
  FEMALE: "#2563EB",
  MALE: "#0F172A",
  NON_BINARY: "#0D9488",
};

export default function ConstituencyDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const searchParams = useSearchParams();
  const initialTab = searchParams.get("tab");
  const { toast } = useApp();

  const [tab, setTab] = useState<"voters" | "stations" | "demographics" | "audit">(
    initialTab === "stations" || initialTab === "demographics" || initialTab === "audit"
      ? initialTab
      : "voters"
  );
  const [detail, setDetail] = useState<ConstituencyDetailPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [allConstituencies, setAllConstituencies] = useState<ConstituencyOption[]>([]);
  const [allStations, setAllStations] = useState<StationOption[]>([]);

  // Voter list inside constituency
  const [voters, setVoters] = useState<VoterRow[]>([]);
  const [vSearch, setVSearch] = useState("");
  const [vStatus, setVStatus] = useState("ALL");
  const [vStation, setVStation] = useState("ALL");

  // Modals & drawer
  const [editConstOpen, setEditConstOpen] = useState(false);
  const [stationModalOpen, setStationModalOpen] = useState(false);
  const [editingStation, setEditingStation] = useState<EditableStation | null>(null);
  const [voterModalOpen, setVoterModalOpen] = useState(false);
  const [editingVoter, setEditingVoter] = useState<EditableVoter | null>(null);
  const [inspectVoterId, setInspectVoterId] = useState<number | null>(null);

  const loadDetail = useCallback(async () => {
    try {
      const [dRes, cRes, sRes] = await Promise.all([
        fetch(`/api/constituencies/${id}`, { cache: "no-store" }),
        fetch("/api/constituencies", { cache: "no-store" }),
        fetch("/api/polling-stations", { cache: "no-store" }),
      ]);
      if (!dRes.ok) throw new Error("Not found");
      setDetail(await dRes.json());
      if (cRes.ok) {
        const cd = await cRes.json();
        setAllConstituencies(
          (cd.constituencies ?? []).map((x: ConstituencyOption) => ({
            id: x.id,
            code: x.code,
            name: x.name,
            stateOrRegion: x.stateOrRegion,
          }))
        );
      }
      if (sRes.ok) {
        const sd = await sRes.json();
        setAllStations(
          (sd.stations ?? []).map((x: StationOption) => ({
            id: x.id,
            constituencyId: x.constituencyId,
            stationCode: x.stationCode,
            name: x.name,
            wardNumber: x.wardNumber,
          }))
        );
      }
    } catch {
      toast("Unable to load constituency dossier", { tone: "error" });
    } finally {
      setLoading(false);
    }
  }, [id, toast]);

  const loadVoters = useCallback(async () => {
    const p = new URLSearchParams({ constituencyId: id, pageSize: "100", sortBy: "serialNumber", sortDir: "asc" });
    if (vSearch.trim()) p.set("search", vSearch.trim());
    if (vStatus !== "ALL") p.set("status", vStatus);
    if (vStation !== "ALL") p.set("pollingStationId", vStation);
    const res = await fetch(`/api/voters?${p.toString()}`, { cache: "no-store" });
    if (res.ok) {
      const json = await res.json();
      setVoters(json.voters ?? []);
    }
  }, [id, vSearch, vStatus, vStation]);

  useEffect(() => {
    const t = setTimeout(loadDetail, 0);
    return () => clearTimeout(t);
  }, [loadDetail]);

  useEffect(() => {
    const t = setTimeout(loadVoters, 140);
    return () => clearTimeout(t);
  }, [loadVoters]);

  const refreshAll = () => {
    loadDetail();
    loadVoters();
  };

  if (loading) {
    return (
      <AppShell title="Loading Constituency...">
        <div className="space-y-4">
          <div className="h-44 animate-pulse rounded-2xl bg-slate-200" />
          <div className="grid grid-cols-4 gap-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-24 animate-pulse rounded-2xl bg-white" />
            ))}
          </div>
        </div>
      </AppShell>
    );
  }

  if (!detail) {
    return (
      <AppShell title="Constituency Not Found">
        <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center">
          <p className="text-sm font-semibold text-slate-800">
            This constitutional district does not exist.
          </p>
          <Link
            href="/constituencies"
            className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Constituencies
          </Link>
        </div>
      </AppShell>
    );
  }

  const { constituency: c, summary, demographics, stations, auditLogs } = detail;

  return (
    <AppShell
      title={`${c.code} · ${c.name}`}
      subtitle={`${c.stateOrRegion} · ${TIER_LABELS[c.tier] ?? c.tier}`}
      actions={
        <div className="flex items-center gap-2">
          <button
            onClick={() => setEditConstOpen(true)}
            className="hidden items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 sm:inline-flex"
          >
            <Edit3 className="h-3.5 w-3.5" />
            Edit
          </button>
          <button
            onClick={() => {
              setEditingVoter(null);
              setVoterModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800"
          >
            <UserPlus className="h-3.5 w-3.5" />
            Register Voter
          </button>
        </div>
      }
    >
      <div className="space-y-6">
        <Link
          href="/constituencies"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-900"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          All Electoral Constituencies
        </Link>

        {/* District Masthead */}
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
          <div className="relative bg-slate-900 px-6 py-6 text-white">
            <img
              src="/images/hero-civic.png"
              alt="Civic architecture"
              className="absolute inset-0 h-full w-full object-cover opacity-20 mix-blend-luminosity"
            />
            <div className="relative flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-md bg-white/15 px-2.5 py-0.5 font-mono text-xs font-bold text-blue-200 ring-1 ring-white/20">
                    {c.code}
                  </span>
                  <span className="rounded-md bg-white/10 px-2.5 py-0.5 text-[11px] font-medium text-slate-200">
                    {TIER_LABELS[c.tier] ?? c.tier}
                  </span>
                  <span className="rounded-md bg-white/10 px-2.5 py-0.5 text-[11px] font-medium text-slate-200">
                    {RESERVATION_LABELS[c.reservationType] ?? c.reservationType}
                  </span>
                  <ConstituencyStatusBadge status={c.status} />
                </div>
                <h2 className="mt-2.5 font-display text-2xl font-extrabold tracking-tight text-white">
                  {c.name}
                </h2>
                <p className="mt-1 max-w-2xl text-xs leading-relaxed text-slate-300">
                  {c.description ||
                    "Official constitutional electoral division regulated under the 2026 General Electoral Roll revision."}
                </p>
              </div>
              <div className="shrink-0 rounded-xl border border-white/15 bg-white/10 p-4 text-xs backdrop-blur-xs">
                <p className="text-[10px] font-bold uppercase tracking-wider text-blue-200">
                  Returning Officer
                </p>
                <p className="mt-1 font-display text-sm font-bold text-white">
                  {c.returningOfficer}
                </p>
                <p className="mt-0.5 flex items-center gap-1.5 font-mono text-[11px] text-slate-300">
                  <Mail className="h-3 w-3" /> {c.officerContact}
                </p>
                <p className="mt-2 flex items-center gap-3 border-t border-white/15 pt-2 font-mono text-[10px] text-slate-300">
                  <span>{c.areaSqKm} km²</span>
                  <span>·</span>
                  <span>{c.pollingWardsCount} wards</span>
                  <span>·</span>
                  <span>{formatPct(c.historicalTurnoutPct)} turnout</span>
                </p>
              </div>
            </div>
          </div>

          {/* 4 KPI Strip */}
          <div className="grid grid-cols-2 divide-x divide-y divide-slate-100 sm:grid-cols-4 sm:divide-y-0">
            <div className="p-4 sm:px-6">
              <p className="text-[11px] font-semibold text-slate-500">Registered Voters</p>
              <p className="mt-1 font-display text-2xl font-extrabold text-slate-950 tabular-nums">
                {formatNumber(summary.registeredVoters)}
              </p>
              <p className="text-[11px] text-slate-400 tabular-nums">
                {formatPct(summary.coveragePct)} of target ({formatNumber(c.targetPopulation)})
              </p>
            </div>
            <div className="p-4 sm:px-6">
              <p className="text-[11px] font-semibold text-slate-500">Verified Active</p>
              <p className="mt-1 font-display text-2xl font-extrabold text-emerald-700 tabular-nums">
                {formatPct(summary.verifiedPct)}
              </p>
              <p className="text-[11px] text-slate-400 tabular-nums">
                {summary.verifiedVoters} verified electors
              </p>
            </div>
            <div className="p-4 sm:px-6">
              <p className="text-[11px] font-semibold text-slate-500">Polling Stations</p>
              <p className="mt-1 font-display text-2xl font-extrabold text-slate-950 tabular-nums">
                {summary.readyStations}/{summary.stationCount}
              </p>
              <p className="text-[11px] text-slate-400 tabular-nums">
                Avg {summary.avgLoadPerStation} electors / booth
              </p>
            </div>
            <div className="p-4 sm:px-6">
              <p className="text-[11px] font-semibold text-slate-500">Pending & Flagged</p>
              <p className="mt-1 font-display text-2xl font-extrabold text-amber-700 tabular-nums">
                {summary.pendingVoters + summary.flaggedVoters}
              </p>
              <p className="text-[11px] text-slate-400 tabular-nums">
                {summary.pendingVoters} pending · {summary.flaggedVoters} flagged
              </p>
            </div>
          </div>
        </section>

        {/* Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200">
          <div className="flex gap-1 overflow-x-auto">
            {[
              { id: "voters", label: `Voter Roll (${summary.registeredVoters})`, icon: Users },
              { id: "stations", label: `Polling Stations (${stations.length})`, icon: Building2 },
              { id: "demographics", label: "Demographics", icon: BarChart3 },
              { id: "audit", label: `Audit Logs (${auditLogs.length})`, icon: ShieldCheck },
            ].map((t) => {
              const Icon = t.icon;
              const active = tab === t.id;
              return (
                <button
                  key={t.id}
                  onClick={() => setTab(t.id as typeof tab)}
                  className={`inline-flex items-center gap-1.5 whitespace-nowrap border-b-2 px-4 py-3 text-xs font-semibold transition-colors ${
                    active
                      ? "border-blue-700 text-blue-700"
                      : "border-transparent text-slate-500 hover:text-slate-900"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {t.label}
                </button>
              );
            })}
          </div>
          <div className="mb-2 flex flex-wrap items-center gap-1.5">
            <Link
              href={`/reports?report=voters-roll&constituencyId=${c.id}&orientation=landscape`}
              className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-xs font-semibold text-blue-800 hover:bg-blue-100"
            >
              <FileText className="h-3.5 w-3.5" />
              A4 PDF / View
            </Link>
            <a
              href={`/api/reports/export?report=voters-roll&format=xlsx&orientation=landscape&constituencyId=${c.id}`}
              download
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-900 hover:bg-emerald-100"
            >
              <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-700" />
              Excel (.xlsx)
            </a>
            <a
              href={`/api/voters/export?constituencyId=${c.id}`}
              download
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" />
              CSV
            </a>
          </div>
        </div>

        {/* Tab Panel: Voters */}
        {tab === "voters" && (
          <div className="space-y-4">
            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  value={vSearch}
                  onChange={(e) => setVSearch(e.target.value)}
                  placeholder={`Search voters inside ${c.code}...`}
                  className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-xs focus:border-blue-600 focus:outline-none"
                />
              </div>
              <select
                value={vStation}
                onChange={(e) => setVStation(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-blue-600 focus:outline-none"
              >
                <option value="ALL">All Polling Booths</option>
                {stations.map((s) => (
                  <option key={s.id} value={String(s.id)}>
                    {s.stationCode} — {s.wardNumber}
                  </option>
                ))}
              </select>
              <select
                value={vStatus}
                onChange={(e) => setVStatus(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-blue-600 focus:outline-none"
              >
                <option value="ALL">All Statuses</option>
                <option value="VERIFIED">Verified</option>
                <option value="PENDING">Pending Review</option>
                <option value="TRANSFERRED">Transferred</option>
                <option value="FLAGGED">Flagged</option>
                <option value="DECEASED">Deceased (Died)</option>
                <option value="INACTIVE">Inactive</option>
              </select>
            </div>

            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[780px] text-left text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-4 py-3">Serial</th>
                      <th className="px-4 py-3">CNIC / Serial</th>
                      <th className="px-4 py-3">Elector Name</th>
                      <th className="px-4 py-3">Age / Gender</th>
                      <th className="px-4 py-3">House / Street &amp; Booth</th>
                      <th className="px-4 py-3">Category / Location</th>
                      <th className="px-4 py-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {voters.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="px-4 py-12 text-center text-slate-500">
                          No registered electors match your filters in {c.code}.
                        </td>
                      </tr>
                    ) : (
                      voters.map((v) => (
                        <tr
                          key={v.id}
                          onClick={() => setInspectVoterId(v.id)}
                          className="cursor-pointer transition-colors hover:bg-blue-50/40"
                        >
                          <td className="px-4 py-3 font-mono text-slate-500 tabular-nums">
                            #{String(v.serialNumber).padStart(3, "0")}
                          </td>
                          <td className="px-4 py-3">
                            <p className="font-mono font-bold text-slate-900">{v.cnicNumber}</p>
                            <p className="font-mono text-[10px] text-blue-700">{v.epicNumber}</p>
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2.5">
                              {v.photoUrl && (
                                <img
                                  src={v.photoUrl}
                                  alt={v.fullName}
                                  className="h-8 w-8 shrink-0 rounded-lg object-cover ring-1 ring-slate-200"
                                />
                              )}
                              <div>
                                <p className="font-semibold text-slate-900">
                                  {v.fullName}
                                  {v.hasDisability && (
                                    <span className="font-urdu ml-1.5 rounded bg-violet-50 px-1 py-0.5 text-[9.5px] font-bold text-violet-700">
                                      معذوری
                                    </span>
                                  )}
                                </p>
                                <p className="text-[11px] text-slate-400">
                                  c/o {v.guardianName} · {v.voterMembersCount ?? 1}/
                                  {v.familyMembersCount ?? 1} voters
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3 text-slate-700 tabular-nums">
                            {v.age} · {GENDER_LABELS[v.gender] ?? v.gender}
                          </td>
                          <td className="px-4 py-3">
                            <p className="font-mono text-[10.5px] font-semibold text-slate-700">
                              H# {v.houseNumber || "—"}, {v.streetNumber || "—"}
                            </p>
                            {v.stationCode ? (
                              <span className="font-mono text-[10px] text-slate-400">
                                {v.stationCode} ({v.wardNumber})
                              </span>
                            ) : (
                              <span className="text-[10px] text-slate-400">Unassigned</span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-slate-600">
                            <div>{CATEGORY_LABELS[v.voterCategory] ?? v.voterCategory}</div>
                            {v.residencyStatus === "ABROAD" && (
                              <div className="text-[10px] font-semibold text-indigo-700">
                                Abroad: {v.abroadCity}, {v.abroadCountry}
                              </div>
                            )}
                          </td>
                          <td className="px-4 py-3">
                            <VoterStatusBadge status={v.status} />
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* Tab Panel: Polling Stations */}
        {tab === "stations" && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <p className="text-xs text-slate-600">
                Showing {stations.length} polling station{stations.length === 1 ? "" : "s"} ·{" "}
                {summary.accessibleStations} wheelchair accessible · Combined capacity{" "}
                <strong className="font-mono">{formatNumber(summary.totalCapacity)}</strong>
              </p>
              <button
                onClick={() => {
                  setEditingStation(null);
                  setStationModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800"
              >
                <Plus className="h-3.5 w-3.5" /> Add Polling Station
              </button>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {stations.map((st) => (
                <div
                  key={st.id}
                  className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="rounded-md bg-indigo-50 px-2 py-0.5 font-mono text-xs font-bold text-indigo-700">
                      {st.stationCode}
                    </span>
                    <StationStatusBadge status={st.status} />
                  </div>
                  <h3 className="mt-2.5 font-display text-sm font-bold text-slate-950">
                    {st.name}
                  </h3>
                  <p className="mt-1 flex items-start gap-1.5 text-xs text-slate-500">
                    <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                    {st.wardNumber} · {st.address}
                  </p>

                  <div className="mt-4 space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-500">Booth Load</span>
                      <span className="font-mono font-bold text-slate-900 tabular-nums">
                        {st.assignedVoters} / {st.capacity} ({st.utilizationPct}%)
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className={`h-full rounded-full ${
                          st.utilizationPct > 85
                            ? "bg-rose-600"
                            : st.utilizationPct > 60
                            ? "bg-amber-500"
                            : "bg-emerald-600"
                        }`}
                        style={{ width: `${Math.min(100, st.utilizationPct)}%` }}
                      />
                    </div>
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs">
                    <div className="flex items-center gap-2 text-slate-600">
                      <span className="font-mono text-[11px]">{st.evmUnits} EVMs</span>
                      {st.accessible && (
                        <span className="inline-flex items-center gap-0.5 rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">
                          <Accessibility className="h-3 w-3" /> ADA
                        </span>
                      )}
                    </div>
                    <button
                      onClick={() => {
                        setEditingStation(st);
                        setStationModalOpen(true);
                      }}
                      className="text-xs font-semibold text-blue-700 hover:underline"
                    >
                      Edit
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Tab Panel: Demographics */}
        {tab === "demographics" && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
              <h3 className="font-display text-sm font-bold text-slate-950">
                Age Cohort Distribution
              </h3>
              <p className="mb-4 text-xs text-slate-500">Registered electors inside {c.code}</p>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={demographics.age}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                    <XAxis dataKey="bracket" tick={{ fontSize: 11, fill: "#64748B" }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#64748B" }} />
                    <Tooltip />
                    <Bar dataKey="count" fill="#1D4ED8" radius={[6, 6, 0, 0]} barSize={42} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
              <h3 className="font-display text-sm font-bold text-slate-950">Gender Balance</h3>
              <p className="mb-4 text-xs text-slate-500">Elector breakdown by gender identity</p>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={demographics.gender.filter((g) => g.count > 0)}
                      dataKey="count"
                      nameKey="gender"
                      innerRadius={56}
                      outerRadius={88}
                      paddingAngle={2}
                    >
                      {demographics.gender
                        .filter((g) => g.count > 0)
                        .map((g) => (
                          <Cell
                            key={g.gender}
                            fill={GENDER_COLORS[g.gender] ?? "#64748B"}
                          />
                        ))}
                    </Pie>
                    <Tooltip
                      formatter={(val, name) => [
                        `${val} voters`,
                        GENDER_LABELS[String(name)] ?? String(name),
                      ]}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs lg:col-span-2">
              <h3 className="font-display text-sm font-bold text-slate-950">
                Polling Station Capacity vs. Assigned Voters
              </h3>
              <p className="mb-4 text-xs text-slate-500">Booth load balance across wards</p>
              <div className="h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={stations}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                    <XAxis dataKey="stationCode" tick={{ fontSize: 11, fill: "#64748B" }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#64748B" }} />
                    <Tooltip />
                    <Bar dataKey="capacity" name="Capacity" fill="#CBD5E1" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="assignedVoters" name="Assigned Voters" fill="#0F172A" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        )}

        {/* Tab Panel: Audit Logs */}
        {tab === "audit" && (
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
            {auditLogs.length === 0 ? (
              <div className="p-12 text-center text-xs text-slate-500">
                <CheckCircle2 className="mx-auto mb-2 h-6 w-6 text-emerald-500" />
                No recent mutations logged directly referencing {c.code}.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {auditLogs.map((log) => (
                  <div
                    key={log.id}
                    className="flex flex-col justify-between gap-2 px-5 py-3.5 sm:flex-row sm:items-center"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[10px] font-bold text-slate-700">
                          {log.action}
                        </span>
                        <span className="font-mono text-[11px] font-semibold text-blue-700">
                          {log.entityId}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-700">{log.summary}</p>
                    </div>
                    <div className="shrink-0 text-right font-mono text-[10px] text-slate-400">
                      <p className="font-sans font-medium text-slate-600">{log.actorName}</p>
                      <p>{formatDateTime(log.createdAt)}</p>
                      <p>#{log.eventHash.slice(0, 12)}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      <ConstituencyFormModal
        open={editConstOpen}
        onClose={() => setEditConstOpen(false)}
        onSaved={refreshAll}
        constituency={c}
      />
      <StationFormModal
        open={stationModalOpen}
        onClose={() => setStationModalOpen(false)}
        onSaved={refreshAll}
        constituencies={allConstituencies}
        defaultConstituencyId={c.id}
        station={editingStation}
      />
      <VoterFormModal
        open={voterModalOpen}
        onClose={() => setVoterModalOpen(false)}
        onSaved={refreshAll}
        constituencies={allConstituencies}
        stations={allStations}
        defaultConstituencyId={c.id}
        voter={editingVoter}
      />
      <VoterDossierDrawer
        voterId={inspectVoterId}
        onClose={() => setInspectVoterId(null)}
        onMutated={refreshAll}
        onSwitchVoter={(newId) => setInspectVoterId(newId)}
        onEdit={(v) => {
          setInspectVoterId(null);
          setEditingVoter(v);
          setVoterModalOpen(true);
        }}
        constituencies={allConstituencies}
        stations={allStations}
      />
    </AppShell>
  );
}

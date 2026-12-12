"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Building2,
  Edit3,
  FileSpreadsheet,
  FileText,
  LayoutGrid,
  List,
  Plus,
  Search,
  Trash2,
  Upload,
  UserCheck,
  Users,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { ConstituencyStatusBadge } from "@/components/StatusBadge";
import {
  ConstituencyFormModal,
  EditableConstituency,
} from "@/components/ConstituencyFormModal";
import { ExcelImportModal } from "@/components/ExcelImportModal";
import { useApp } from "@/components/ToastProvider";
import {
  RESERVATION_LABELS,
  TIER_LABELS,
  formatNumber,
  formatPct,
} from "@/lib/format";

interface EnrichedConstituency extends EditableConstituency {
  id: number;
  stats: {
    registeredVoters: number;
    verifiedVoters: number;
    pendingVoters: number;
    flaggedVoters: number;
    verifiedPct: number;
    coveragePct: number;
    female: number;
    male: number;
    nonBinary: number;
    stationCount: number;
    readyStations: number;
    accessibleStations: number;
    totalCapacity: number;
  };
}

export default function ConstituenciesPage() {
  const { toast, openAuthModal } = useApp();
  const [items, setItems] = useState<EnrichedConstituency[]>([]);
  const [regions, setRegions] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<"grid" | "table">("grid");

  // Filters
  const [search, setSearch] = useState("");
  const [region, setRegion] = useState("ALL");
  const [tier, setTier] = useState("ALL");
  const [status, setStatus] = useState("ALL");

  // Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [excelImportOpen, setExcelImportOpen] = useState(false);
  const [editing, setEditing] = useState<EditableConstituency | null>(null);

  const loadConstituencies = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set("search", search.trim());
      if (region !== "ALL") params.set("region", region);
      if (tier !== "ALL") params.set("tier", tier);
      if (status !== "ALL") params.set("status", status);
      const res = await fetch(`/api/constituencies?${params.toString()}`, {
        cache: "no-store",
      });
      if (!res.ok) throw new Error("Failed to fetch");
      const data = await res.json();
      setItems(data.constituencies ?? []);
      setRegions(data.regions ?? []);
    } catch {
      toast("Failed to load constituencies", { tone: "error" });
    } finally {
      setLoading(false);
    }
  }, [search, region, tier, status, toast]);

  useEffect(() => {
    const t = setTimeout(loadConstituencies, 160);
    return () => clearTimeout(t);
  }, [loadConstituencies]);

  const handleDelete = async (c: EnrichedConstituency) => {
    if (
      !window.confirm(
        `Delete constituency ${c.code} — ${c.name}? (Only empty constituencies with 0 assigned voters can be deleted.)`
      )
    ) {
      return;
    }
    try {
      const res = await fetch(`/api/constituencies/${c.id}`, { method: "DELETE" });
      const data = await res.json();
      if (res.status === 401) {
        openAuthModal();
        return;
      }
      if (!res.ok) throw new Error(data.error || "Unable to delete constituency");
      toast("Constituency removed", { description: `${c.code} deleted from registry.`, tone: "info" });
      loadConstituencies();
    } catch (err) {
      toast("Cannot delete constituency", {
        description: err instanceof Error ? err.message : "Error",
        tone: "error",
      });
    }
  };

  const totalReg = items.reduce((s, c) => s + c.stats.registeredVoters, 0);
  const totalStations = items.reduce((s, c) => s + c.stats.stationCount, 0);
  const totalVerified = items.reduce((s, c) => s + c.stats.verifiedVoters, 0);

  return (
    <AppShell
      title="Electoral Constituencies"
      subtitle="Master directory of constitutional districts, jurisdiction tiers & returning officers"
      actions={
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setExcelImportOpen(true)}
            className="hidden items-center gap-1.5 whitespace-nowrap rounded-xl border border-emerald-300 bg-emerald-50 px-2.5 py-2 text-xs font-semibold text-emerald-900 hover:bg-emerald-100 sm:inline-flex"
            title="Upload Constituencies Excel (.xlsx)"
          >
            <Upload className="h-3.5 w-3.5 text-emerald-700" />
            <span className="hidden lg:inline">Upload Excel</span>
          </button>
          <a
            href={`/api/reports/export?report=constituencies-summary&format=xlsx&orientation=landscape${
              region !== "ALL" ? `&region=${encodeURIComponent(region)}` : ""
            }`}
            download
            className="hidden items-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 sm:inline-flex"
          >
            <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-700" />
            <span className="hidden md:inline">Excel</span>
          </a>
          <Link
            href={`/reports?report=constituencies-summary&orientation=landscape${
              region !== "ALL" ? `&region=${encodeURIComponent(region)}` : ""
            }`}
            className="hidden items-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 md:inline-flex"
          >
            <FileText className="h-3.5 w-3.5 text-blue-700" />
            A4 Report
          </Link>
          <button
            type="button"
            onClick={() => {
              setEditing(null);
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-slate-800"
          >
            <Plus className="h-3.5 w-3.5" />
            New Constituency
          </button>
        </div>
      }
    >
      <div className="space-y-5">
        {/* Filter Toolbar */}
        <div className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs lg:flex-row lg:items-center">
          <div className="grid flex-1 grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search code, district, officer..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2 pl-9 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none"
              />
            </div>

            <select
              value={region}
              onChange={(e) => setRegion(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-blue-600 focus:outline-none"
            >
              <option value="ALL">All Regions ({regions.length})</option>
              {regions.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>

            <select
              value={tier}
              onChange={(e) => setTier(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-blue-600 focus:outline-none"
            >
              <option value="ALL">All Constitutional Tiers</option>
              <option value="PARLIAMENTARY">Parliamentary</option>
              <option value="ASSEMBLY">State Assembly</option>
              <option value="MUNICIPAL">Municipal Ward</option>
            </select>

            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-blue-600 focus:outline-none"
            >
              <option value="ALL">All Statuses</option>
              <option value="ACTIVE">Active Roll</option>
              <option value="DELIMITATION_REVIEW">Delimitation Review</option>
              <option value="SEALED">Roll Sealed</option>
            </select>
          </div>

          <div className="flex shrink-0 items-center justify-between gap-3 border-t border-slate-100 pt-2.5 lg:border-none lg:pt-0">
            <span className="font-mono text-[11px] font-medium text-slate-500 tabular-nums">
              {items.length} districts · {formatNumber(totalReg)} electors · {totalStations} booths
            </span>
            <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-0.5">
              <button
                onClick={() => setViewMode("grid")}
                className={`rounded-lg p-1.5 transition-colors ${
                  viewMode === "grid"
                    ? "bg-white text-slate-900 shadow-2xs"
                    : "text-slate-400 hover:text-slate-700"
                }`}
                aria-label="Card grid view"
              >
                <LayoutGrid className="h-3.5 w-3.5" />
              </button>
              <button
                onClick={() => setViewMode("table")}
                className={`rounded-lg p-1.5 transition-colors ${
                  viewMode === "table"
                    ? "bg-white text-slate-900 shadow-2xs"
                    : "text-slate-400 hover:text-slate-700"
                }`}
                aria-label="Table comparison view"
              >
                <List className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Summary Strip */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-white px-4 py-3">
            <p className="text-[11px] font-medium text-slate-500">Filtered Districts</p>
            <p className="mt-0.5 font-display text-xl font-extrabold text-slate-950 tabular-nums">
              {items.length}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white px-4 py-3">
            <p className="text-[11px] font-medium text-slate-500">Registered Electors</p>
            <p className="mt-0.5 font-display text-xl font-extrabold text-slate-950 tabular-nums">
              {formatNumber(totalReg)}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white px-4 py-3">
            <p className="text-[11px] font-medium text-slate-500">Verification Rate</p>
            <p className="mt-0.5 font-display text-xl font-extrabold text-emerald-700 tabular-nums">
              {totalReg > 0 ? formatPct((totalVerified / totalReg) * 100) : "0.0%"}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white px-4 py-3">
            <p className="text-[11px] font-medium text-slate-500">Total Polling Booths</p>
            <p className="mt-0.5 font-display text-xl font-extrabold text-blue-700 tabular-nums">
              {totalStations}
            </p>
          </div>
        </div>

        {/* Content */}
        {loading ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className="h-60 animate-pulse rounded-2xl border border-slate-200 bg-white"
              />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white py-16 text-center">
            <p className="text-sm font-semibold text-slate-800">No matching constituencies found</p>
            <p className="mt-1 text-xs text-slate-500">
              Adjust your region, tier, or status filters or gazette a new district.
            </p>
            <button
              onClick={() => {
                setSearch("");
                setRegion("ALL");
                setTier("ALL");
                setStatus("ALL");
              }}
              className="mt-4 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Reset Filters
            </button>
          </div>
        ) : viewMode === "grid" ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {items.map((c) => {
              const gTotal = Math.max(1, c.stats.female + c.stats.male + c.stats.nonBinary);
              return (
                <div
                  key={c.id}
                  className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs transition-all hover:border-slate-300 hover:shadow-md"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-xs font-bold text-slate-800">
                          {c.code}
                        </span>
                        <span className="rounded-md bg-blue-50 px-2 py-0.5 text-[10px] font-semibold text-blue-700">
                          {TIER_LABELS[c.tier] ?? c.tier}
                        </span>
                      </div>
                      <ConstituencyStatusBadge status={c.status} />
                    </div>

                    <Link
                      href={`/constituencies/${c.id}`}
                      className="mt-3 block font-display text-base font-bold tracking-tight text-slate-950 transition-colors group-hover:text-blue-700"
                    >
                      {c.name}
                    </Link>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {c.stateOrRegion} · {RESERVATION_LABELS[c.reservationType] ?? c.reservationType}
                    </p>

                    {/* Key figures */}
                    <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl border border-slate-100 bg-slate-50/80 p-3 text-center">
                      <div>
                        <p className="text-[10px] font-medium text-slate-500">Electors</p>
                        <p className="mt-0.5 font-display text-base font-extrabold text-slate-950 tabular-nums">
                          {formatNumber(c.stats.registeredVoters)}
                        </p>
                      </div>
                      <div className="border-x border-slate-200/70">
                        <p className="text-[10px] font-medium text-slate-500">Verified</p>
                        <p className="mt-0.5 font-display text-base font-extrabold text-emerald-700 tabular-nums">
                          {formatPct(c.stats.verifiedPct, 0)}
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] font-medium text-slate-500">Booths</p>
                        <p className="mt-0.5 font-display text-base font-extrabold text-slate-950 tabular-nums">
                          {c.stats.readyStations}/{c.stats.stationCount}
                        </p>
                      </div>
                    </div>

                    {/* Coverage bar */}
                    <div className="mt-3.5 space-y-1.5">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-slate-500">
                          Roll Coverage (Target {formatNumber(c.targetPopulation)})
                        </span>
                        <span className="font-mono font-semibold text-slate-800 tabular-nums">
                          {formatPct(c.stats.coveragePct, 0)}
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-blue-700"
                          style={{ width: `${Math.min(100, c.stats.coveragePct)}%` }}
                        />
                      </div>
                    </div>

                    {/* Returning officer + gender micro bar */}
                    <div className="mt-3.5 flex items-center justify-between gap-2 text-xs text-slate-600">
                      <span className="flex min-w-0 items-center gap-1.5 truncate">
                        <UserCheck className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                        <span className="truncate">{c.returningOfficer}</span>
                      </span>
                      <span className="shrink-0 font-mono text-[10px] text-slate-400 tabular-nums">
                        {formatPct(c.historicalTurnoutPct)} turnout
                      </span>
                    </div>

                    <div className="mt-2.5 flex h-1 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="bg-blue-500"
                        style={{ width: `${(c.stats.female / gTotal) * 100}%` }}
                        title={`Female: ${c.stats.female}`}
                      />
                      <div
                        className="bg-slate-800"
                        style={{ width: `${(c.stats.male / gTotal) * 100}%` }}
                        title={`Male: ${c.stats.male}`}
                      />
                      <div
                        className="bg-teal-500"
                        style={{ width: `${(c.stats.nonBinary / gTotal) * 100}%` }}
                        title={`Non-Binary: ${c.stats.nonBinary}`}
                      />
                    </div>
                  </div>

                  {/* Card Footer */}
                  <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3.5">
                    <Link
                      href={`/constituencies/${c.id}`}
                      className="inline-flex items-center gap-1 text-xs font-bold text-slate-900 hover:text-blue-700"
                    >
                      Inspect Roll & Booths
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </Link>
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => {
                          setEditing(c);
                          setModalOpen(true);
                        }}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                        title="Edit constituency"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        onClick={() => handleDelete(c)}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        title="Delete empty constituency"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[860px] text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Code & Constituency</th>
                    <th className="px-4 py-3">Region / Tier</th>
                    <th className="px-4 py-3">Returning Officer</th>
                    <th className="px-4 py-3 text-right">Electors</th>
                    <th className="px-4 py-3 text-right">Verified</th>
                    <th className="px-4 py-3 text-right">Booths</th>
                    <th className="px-4 py-3 text-right">Turnout</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {items.map((c) => (
                    <tr key={c.id} className="transition-colors hover:bg-slate-50/90">
                      <td className="px-4 py-3.5">
                        <Link
                          href={`/constituencies/${c.id}`}
                          className="font-semibold text-slate-950 hover:text-blue-700"
                        >
                          <span className="mr-2 font-mono text-[11px] font-bold text-blue-700">
                            {c.code}
                          </span>
                          {c.name}
                        </Link>
                      </td>
                      <td className="px-4 py-3.5 text-slate-600">
                        <div>{c.stateOrRegion}</div>
                        <div className="text-[10px] text-slate-400">
                          {TIER_LABELS[c.tier] ?? c.tier}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-slate-700">{c.returningOfficer}</td>
                      <td className="px-4 py-3.5 text-right font-mono font-bold text-slate-900 tabular-nums">
                        <span className="inline-flex items-center gap-1">
                          <Users className="h-3 w-3 text-slate-400" />
                          {formatNumber(c.stats.registeredVoters)}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono font-semibold text-emerald-700 tabular-nums">
                        {formatPct(c.stats.verifiedPct)}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono text-slate-700 tabular-nums">
                        <span className="inline-flex items-center gap-1">
                          <Building2 className="h-3 w-3 text-slate-400" />
                          {c.stats.readyStations}/{c.stats.stationCount}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono text-slate-700 tabular-nums">
                        {formatPct(c.historicalTurnoutPct)}
                      </td>
                      <td className="px-4 py-3.5">
                        <ConstituencyStatusBadge status={c.status} />
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1">
                          <Link
                            href={`/constituencies/${c.id}`}
                            className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                          >
                            Open
                          </Link>
                          <button
                            onClick={() => {
                              setEditing(c);
                              setModalOpen(true);
                            }}
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      <ConstituencyFormModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onSaved={loadConstituencies}
        constituency={editing}
      />
      <ExcelImportModal
        open={excelImportOpen}
        onClose={() => setExcelImportOpen(false)}
        onImported={loadConstituencies}
        entity="constituencies"
      />
    </AppShell>
  );
}

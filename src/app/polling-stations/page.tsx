"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Accessibility,
  Building2,
  Edit3,
  FileSpreadsheet,
  FileText,
  MapPin,
  Plus,
  Search,
  Trash2,
  Upload,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { StationStatusBadge } from "@/components/StatusBadge";
import { EditableStation, StationFormModal } from "@/components/StationFormModal";
import { ExcelImportModal } from "@/components/ExcelImportModal";
import type { ConstituencyOption } from "@/components/VoterFormModal";
import { useApp } from "@/components/ToastProvider";
import { formatNumber, formatPct } from "@/lib/format";

interface EnrichedStation extends EditableStation {
  id: number;
  constituencyCode: string;
  constituencyName: string;
  stateOrRegion: string;
  assignedVoters: number;
  verifiedVoters: number;
  utilizationPct: number;
}

export default function PollingStationsPage() {
  const { toast, openAuthModal } = useApp();
  const [stations, setStations] = useState<EnrichedStation[]>([]);
  const [constituencies, setConstituencies] = useState<ConstituencyOption[]>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState("");
  const [constituencyId, setConstituencyId] = useState("ALL");
  const [status, setStatus] = useState("ALL");
  const [accessibleOnly, setAccessibleOnly] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [excelImportOpen, setExcelImportOpen] = useState(false);
  const [editing, setEditing] = useState<EditableStation | null>(null);

  useEffect(() => {
    fetch("/api/constituencies", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) =>
        setConstituencies(
          (d.constituencies ?? []).map((c: ConstituencyOption) => ({
            id: c.id,
            code: c.code,
            name: c.name,
            stateOrRegion: c.stateOrRegion,
          }))
        )
      )
      .catch(() => {});
  }, []);

  const loadStations = useCallback(async () => {
    setLoading(true);
    try {
      const p = new URLSearchParams();
      if (search.trim()) p.set("search", search.trim());
      if (constituencyId !== "ALL") p.set("constituencyId", constituencyId);
      if (status !== "ALL") p.set("status", status);
      if (accessibleOnly) p.set("accessible", "true");
      const res = await fetch(`/api/polling-stations?${p.toString()}`, { cache: "no-store" });
      if (!res.ok) throw new Error("Failed");
      const json = await res.json();
      setStations(json.stations ?? []);
    } catch {
      toast("Failed to load polling stations", { tone: "error" });
    } finally {
      setLoading(false);
    }
  }, [search, constituencyId, status, accessibleOnly, toast]);

  useEffect(() => {
    const t = setTimeout(loadStations, 140);
    return () => clearTimeout(t);
  }, [loadStations]);

  const handleDelete = async (st: EnrichedStation) => {
    if (
      !window.confirm(
        `Decommission polling station ${st.stationCode} (${st.name})? Assigned voters will remain in their constituency without a booth assignment.`
      )
    ) {
      return;
    }
    try {
      const res = await fetch(`/api/polling-stations/${st.id}`, { method: "DELETE" });
      const data = await res.json();
      if (res.status === 401) {
        openAuthModal();
        return;
      }
      if (!res.ok) throw new Error(data.error || "Delete failed");
      toast("Station decommissioned", { description: `${st.stationCode} removed.`, tone: "info" });
      loadStations();
    } catch (err) {
      toast("Action denied", {
        description: err instanceof Error ? err.message : "Error",
        tone: "error",
      });
    }
  };

  const readyCount = stations.filter((s) => s.status === "READY").length;
  const accessibleCount = stations.filter((s) => s.accessible).length;
  const totalCapacity = stations.reduce((acc, s) => acc + s.capacity, 0);
  const totalAssigned = stations.reduce((acc, s) => acc + s.assignedVoters, 0);
  const totalEvms = stations.reduce((acc, s) => acc + s.evmUnits, 0);

  return (
    <AppShell
      title="Polling Stations & Booths"
      subtitle="Precinct infrastructure readiness, EVM allocation & voter capacity balance"
      actions={
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setExcelImportOpen(true)}
            className="hidden items-center gap-1.5 whitespace-nowrap rounded-xl border border-emerald-300 bg-emerald-50 px-2.5 py-2 text-xs font-semibold text-emerald-900 hover:bg-emerald-100 sm:inline-flex"
            title="Upload Polling Stations Excel (.xlsx)"
          >
            <Upload className="h-3.5 w-3.5 text-emerald-700" />
            <span className="hidden lg:inline">Upload Excel</span>
          </button>
          <a
            href={`/api/reports/export?report=polling-stations&format=xlsx&orientation=landscape${
              constituencyId !== "ALL" ? `&constituencyId=${constituencyId}` : ""
            }${status !== "ALL" ? `&stationStatus=${status}` : ""}${
              accessibleOnly ? "&accessible=true" : ""
            }`}
            download
            className="hidden items-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 sm:inline-flex"
          >
            <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-700" />
            <span className="hidden md:inline">Excel</span>
          </a>
          <Link
            href={`/reports?report=polling-stations&orientation=landscape${
              constituencyId !== "ALL" ? `&constituencyId=${constituencyId}` : ""
            }`}
            className="hidden items-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 md:inline-flex"
          >
            <FileText className="h-3.5 w-3.5 text-blue-700" /> A4 Report
          </Link>
          <button
            type="button"
            onClick={() => {
              setEditing(null);
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800"
          >
            <Plus className="h-3.5 w-3.5" /> Add Station
          </button>
        </div>
      }
    >
      <div className="space-y-5">
        {/* KPI Row */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
            <p className="text-[11px] font-semibold text-slate-500">Stations Ready</p>
            <p className="mt-1 font-display text-2xl font-extrabold text-slate-950 tabular-nums">
              {readyCount}
              <span className="text-base font-semibold text-slate-400">/{stations.length}</span>
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
            <p className="text-[11px] font-semibold text-slate-500">Total Booth Capacity</p>
            <p className="mt-1 font-display text-2xl font-extrabold text-slate-950 tabular-nums">
              {formatNumber(totalCapacity)}
            </p>
            <p className="text-[10px] text-slate-400 tabular-nums">
              {formatNumber(totalAssigned)} electors assigned (
              {totalCapacity > 0 ? formatPct((totalAssigned / totalCapacity) * 100) : "0%"})
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
            <p className="text-[11px] font-semibold text-slate-500">Wheelchair Accessible</p>
            <p className="mt-1 font-display text-2xl font-extrabold text-emerald-700 tabular-nums">
              {stations.length > 0 ? formatPct((accessibleCount / stations.length) * 100, 0) : "0%"}
            </p>
            <p className="text-[10px] text-slate-400 tabular-nums">
              {accessibleCount} ADA-compliant venues
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
            <p className="text-[11px] font-semibold text-slate-500">Allocated EVM Units</p>
            <p className="mt-1 font-display text-2xl font-extrabold text-blue-700 tabular-nums">
              {formatNumber(totalEvms)}
            </p>
            <p className="text-[10px] text-slate-400">Certified electronic units</p>
          </div>
        </div>

        {/* Filters */}
        <div className="flex flex-col gap-2.5 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search station code, venue, ward, presiding officer..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2 pl-9 pr-3 text-xs focus:border-blue-600 focus:bg-white focus:outline-none"
            />
          </div>
          <select
            value={constituencyId}
            onChange={(e) => setConstituencyId(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700"
          >
            <option value="ALL">All Constituencies</option>
            {constituencies.map((c) => (
              <option key={c.id} value={String(c.id)}>
                {c.code} — {c.name}
              </option>
            ))}
          </select>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700"
          >
            <option value="ALL">All Readiness</option>
            <option value="READY">Ready</option>
            <option value="INSPECTION">Inspection</option>
            <option value="MAINTENANCE">Maintenance</option>
          </select>
          <label className="inline-flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700">
            <input
              type="checkbox"
              checked={accessibleOnly}
              onChange={(e) => setAccessibleOnly(e.target.checked)}
              className="h-3.5 w-3.5 rounded border-slate-300 text-blue-700"
            />
            Accessible Only
          </label>
        </div>

        {/* Station Table */}
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[920px] text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3">Station Code & Venue</th>
                  <th className="px-4 py-3">Constituency</th>
                  <th className="px-4 py-3">Presiding Officer</th>
                  <th className="px-4 py-3">Utilization / Capacity</th>
                  <th className="px-4 py-3 text-center">EVMs</th>
                  <th className="px-4 py-3 text-center">ADA</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  Array.from({ length: 6 }).map((_, i) => (
                    <tr key={i}>
                      <td colSpan={8} className="px-4 py-4">
                        <div className="h-6 animate-pulse rounded bg-slate-100" />
                      </td>
                    </tr>
                  ))
                ) : stations.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-14 text-center text-slate-500">
                      <Building2 className="mx-auto mb-2 h-6 w-6 text-slate-300" />
                      No polling stations match the active filters.
                    </td>
                  </tr>
                ) : (
                  stations.map((st) => (
                    <tr key={st.id} className="hover:bg-slate-50/80">
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-2">
                          <span className="rounded bg-indigo-50 px-1.5 py-0.5 font-mono text-[10px] font-bold text-indigo-700">
                            {st.stationCode}
                          </span>
                          <span className="font-semibold text-slate-900">{st.name}</span>
                        </div>
                        <p className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-400">
                          <MapPin className="h-3 w-3 shrink-0" />
                          {st.wardNumber} · {st.address}
                        </p>
                      </td>
                      <td className="px-4 py-3.5">
                        <Link
                          href={`/constituencies/${st.constituencyId}?tab=stations`}
                          className="font-mono text-[11px] font-bold text-blue-700 hover:underline"
                        >
                          {st.constituencyCode}
                        </Link>
                        <p className="max-w-[160px] truncate text-[11px] text-slate-500">
                          {st.constituencyName}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 text-slate-700">{st.presidingOfficer}</td>
                      <td className="px-4 py-3.5">
                        <div className="w-36">
                          <div className="flex justify-between font-mono text-[10px] tabular-nums">
                            <span className="font-bold text-slate-900">
                              {st.assignedVoters}/{st.capacity}
                            </span>
                            <span className="text-slate-500">{st.utilizationPct}%</span>
                          </div>
                          <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                            <div
                              className={`h-full rounded-full ${
                                st.utilizationPct >= 80
                                  ? "bg-rose-600"
                                  : st.utilizationPct >= 55
                                  ? "bg-amber-500"
                                  : "bg-emerald-600"
                              }`}
                              style={{ width: `${Math.min(100, st.utilizationPct)}%` }}
                            />
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-center font-mono font-semibold text-slate-700 tabular-nums">
                        {st.evmUnits}
                      </td>
                      <td className="px-4 py-3.5 text-center">
                        {st.accessible ? (
                          <span className="inline-flex items-center justify-center rounded-md bg-emerald-50 p-1 text-emerald-700">
                            <Accessibility className="h-3.5 w-3.5" />
                          </span>
                        ) : (
                          <span className="text-[10px] text-slate-400">No</span>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        <StationStatusBadge status={st.status} />
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            onClick={() => {
                              setEditing(st);
                              setModalOpen(true);
                            }}
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                            title="Edit station"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            onClick={() => handleDelete(st)}
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                            title="Delete station"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <StationFormModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onSaved={loadStations}
        constituencies={constituencies}
        station={editing}
      />
      <ExcelImportModal
        open={excelImportOpen}
        onClose={() => setExcelImportOpen(false)}
        onImported={loadStations}
        entity="polling-stations"
      />
    </AppShell>
  );
}

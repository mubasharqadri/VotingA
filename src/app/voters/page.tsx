"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Accessibility,
  ArrowRightLeft,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Download,
  FileSpreadsheet,
  FileText,
  Fingerprint,
  Flag,
  Globe2,
  RotateCcw,
  ScanFace,
  Search,
  ShieldCheck,
  Skull,
  Upload,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { NadraStatusBadge, VoterStatusBadge } from "@/components/StatusBadge";
import {
  ConstituencyOption,
  EditableVoter,
  StationOption,
  VoterFormModal,
} from "@/components/VoterFormModal";
import { VoterDossierDrawer } from "@/components/VoterDossierDrawer";
import { CsvImportModal } from "@/components/CsvImportModal";
import { ExcelImportModal } from "@/components/ExcelImportModal";
import { useApp } from "@/components/ToastProvider";
import {
  EDUCATION_LABELS,
  GENDER_LABELS,
  formatNumber,
  isCnicExpired,
} from "@/lib/format";

interface VoterListRow extends EditableVoter {
  id: number;
  age: number;
  serialNumber: number;
  constituencyCode: string;
  constituencyName: string;
  stateOrRegion: string;
  stationCode: string | null;
  stationName: string | null;
  wardNumber: string | null;
}

const STATUS_TABS = [
  { key: "ALL", label: "All Electors" },
  { key: "VERIFIED", label: "Verified" },
  { key: "PENDING", label: "Pending Review" },
  { key: "TRANSFERRED", label: "Vote Transferred" },
  { key: "FLAGGED", label: "Flagged" },
  { key: "DECEASED", label: "Deceased (Died)" },
  { key: "INACTIVE", label: "Inactive" },
];

function VotersDirectoryContent() {
  const searchParams = useSearchParams();
  const { toast, openAuthModal } = useApp();

  const [rows, setRows] = useState<VoterListRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusCounts, setStatusCounts] = useState<Record<string, number>>({ ALL: 0 });
  const [pagination, setPagination] = useState({ page: 1, pageSize: 15, total: 0, totalPages: 1 });

  const [constituencies, setConstituencies] = useState<ConstituencyOption[]>([]);
  const [stations, setStations] = useState<StationOption[]>([]);

  // Multi-facet filters
  const [search, setSearch] = useState("");
  const [constituencyId, setConstituencyId] = useState(searchParams.get("constituencyId") ?? "ALL");
  const [pollingStationId, setPollingStationId] = useState("ALL");
  const [status, setStatus] = useState(searchParams.get("status") ?? "ALL");
  const [gender, setGender] = useState("ALL");
  const [nadraStatus, setNadraStatus] = useState(searchParams.get("nadraStatus") ?? "ALL");
  const [residencyStatus, setResidencyStatus] = useState(
    searchParams.get("residencyStatus") ?? "ALL"
  );
  const [disabilityOnly, setDisabilityOnly] = useState(
    searchParams.get("hasDisability") === "true"
  );
  const [biometric, setBiometric] = useState("ALL");
  const [educationLevel, setEducationLevel] = useState("ALL");
  const [ageBracket, setAgeBracket] = useState("ALL");
  const [sortBy, setSortBy] = useState("default");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [page, setPage] = useState(1);

  // Selection & bulk transfer
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [bulkTransferOpen, setBulkTransferOpen] = useState(false);
  const [bulkTargetConst, setBulkTargetConst] = useState<number>(0);

  // Modals & inspector
  const [formOpen, setFormOpen] = useState(false);
  const [editingVoter, setEditingVoter] = useState<EditableVoter | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [excelImportEntity, setExcelImportEntity] = useState<
    "voters" | "family-members" | null
  >(null);
  const [inspectId, setInspectId] = useState<number | null>(() => {
    const raw = searchParams.get("inspect");
    const n = raw ? Number(raw) : NaN;
    return Number.isInteger(n) && n > 0 ? n : null;
  });

  const inspectParam = searchParams.get("inspect");
  useEffect(() => {
    if (!inspectParam) return;
    const n = Number(inspectParam);
    if (!Number.isInteger(n) || n <= 0) return;
    const t = setTimeout(() => setInspectId(n), 0);
    return () => clearTimeout(t);
  }, [inspectParam]);

  useEffect(() => {
    Promise.all([
      fetch("/api/constituencies", { cache: "no-store" }).then((r) => r.json()),
      fetch("/api/polling-stations", { cache: "no-store" }).then((r) => r.json()),
    ])
      .then(([cd, sd]) => {
        const cList = (cd.constituencies ?? []).map((c: ConstituencyOption) => ({
          id: c.id,
          code: c.code,
          name: c.name,
          stateOrRegion: c.stateOrRegion,
        }));
        setConstituencies(cList);
        if (cList[0]) setBulkTargetConst(cList[0].id);
        setStations(
          (sd.stations ?? []).map((s: StationOption) => ({
            id: s.id,
            constituencyId: s.constituencyId,
            stationCode: s.stationCode,
            name: s.name,
            wardNumber: s.wardNumber,
          }))
        );
      })
      .catch(() => {});
  }, []);

  const loadVoters = useCallback(async () => {
    setLoading(true);
    try {
      const p = new URLSearchParams({
        page: String(page),
        pageSize: "15",
        sortBy,
        sortDir,
      });
      if (search.trim()) p.set("search", search.trim());
      if (constituencyId !== "ALL") p.set("constituencyId", constituencyId);
      if (pollingStationId !== "ALL") p.set("pollingStationId", pollingStationId);
      if (status !== "ALL") p.set("status", status);
      if (gender !== "ALL") p.set("gender", gender);
      if (nadraStatus !== "ALL") p.set("nadraStatus", nadraStatus);
      if (residencyStatus !== "ALL") p.set("residencyStatus", residencyStatus);
      if (disabilityOnly) p.set("hasDisability", "true");
      if (biometric !== "ALL") p.set("biometric", biometric);
      if (educationLevel !== "ALL") p.set("educationLevel", educationLevel);
      if (ageBracket !== "ALL") p.set("ageBracket", ageBracket);

      const res = await fetch(`/api/voters?${p.toString()}`, { cache: "no-store" });
      if (!res.ok) throw new Error("Failed to load roll");
      const json = await res.json();
      setRows(json.voters ?? []);
      setPagination(json.pagination ?? { page: 1, pageSize: 15, total: 0, totalPages: 1 });
      setStatusCounts(json.statusCounts ?? { ALL: 0 });
    } catch {
      toast("Failed to load voter roll", { tone: "error" });
    } finally {
      setLoading(false);
    }
  }, [
    page,
    sortBy,
    sortDir,
    search,
    constituencyId,
    pollingStationId,
    status,
    gender,
    nadraStatus,
    residencyStatus,
    disabilityOnly,
    biometric,
    educationLevel,
    ageBracket,
    toast,
  ]);

  useEffect(() => {
    const t = setTimeout(loadVoters, 150);
    return () => clearTimeout(t);
  }, [loadVoters]);

  const filteredStations = useMemo(() => {
    if (constituencyId === "ALL") return stations;
    return stations.filter((s) => s.constituencyId === Number(constituencyId));
  }, [stations, constituencyId]);

  const allPageSelected = rows.length > 0 && rows.every((r) => selectedIds.includes(r.id));

  const toggleSelectAll = () => {
    if (allPageSelected) {
      setSelectedIds((prev) => prev.filter((id) => !rows.some((r) => r.id === id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...rows.map((r) => r.id)])));
    }
  };

  const toggleRow = (id: number) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const runBulkAction = async (
    action: "VERIFY" | "FLAG" | "DECEASED" | "TRANSFER" | "NADRA_VERIFY",
    targetConstituencyId?: number
  ) => {
    if (selectedIds.length === 0) return;
    setBulkBusy(true);
    try {
      const res = await fetch("/api/voters/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          voterIds: selectedIds,
          action,
          ...(action === "TRANSFER" ? { constituencyId: targetConstituencyId } : {}),
        }),
      });
      const json = await res.json();
      if (res.status === 401) {
        openAuthModal();
        return;
      }
      if (!res.ok) throw new Error(json.error || "Bulk action failed");
      const msgMap: Record<string, string> = {
        VERIFY: `Verified ${json.updatedCount} voters`,
        NADRA_VERIFY: `NADRA verified ${json.verifiedOk ?? json.updatedCount}/${json.updatedCount} CNICs`,
        FLAG: `Flagged ${json.updatedCount} voters`,
        DECEASED: `Marked ${json.updatedCount} voters as Deceased (Died)`,
        TRANSFER: `Transferred ${json.updatedCount} voters to new seat`,
      };
      toast(msgMap[action] ?? "Updated", {
        description: "Recorded atomically in PostgreSQL & SHA-256 audit ledger.",
      });
      setSelectedIds([]);
      setBulkTransferOpen(false);
      loadVoters();
    } catch (err) {
      toast("Bulk action denied", {
        description: err instanceof Error ? err.message : "Error",
        tone: "error",
      });
    } finally {
      setBulkBusy(false);
    }
  };

  const resetFilters = () => {
    setSearch("");
    setConstituencyId("ALL");
    setPollingStationId("ALL");
    setStatus("ALL");
    setGender("ALL");
    setNadraStatus("ALL");
    setResidencyStatus("ALL");
    setDisabilityOnly(false);
    setBiometric("ALL");
    setEducationLevel("ALL");
    setAgeBracket("ALL");
    setPage(1);
  };

  const hasActiveFilters =
    search.trim() !== "" ||
    constituencyId !== "ALL" ||
    pollingStationId !== "ALL" ||
    status !== "ALL" ||
    gender !== "ALL" ||
    nadraStatus !== "ALL" ||
    residencyStatus !== "ALL" ||
    disabilityOnly ||
    biometric !== "ALL" ||
    educationLevel !== "ALL" ||
    ageBracket !== "ALL";

  const filterQueryString = useMemo(() => {
    const p = new URLSearchParams();
    if (selectedIds.length > 0) {
      p.set("ids", selectedIds.join(","));
    } else {
      if (constituencyId !== "ALL") p.set("constituencyId", constituencyId);
      if (status !== "ALL") p.set("status", status);
      if (gender !== "ALL") p.set("gender", gender);
      if (residencyStatus !== "ALL") p.set("residencyStatus", residencyStatus);
      if (nadraStatus !== "ALL") p.set("nadraStatus", nadraStatus);
      if (disabilityOnly) p.set("hasDisability", "true");
      if (search.trim()) p.set("search", search.trim());
    }
    return p.toString();
  }, [selectedIds, constituencyId, status, gender, residencyStatus, nadraStatus, disabilityOnly, search]);

  const exportUrl = `/api/voters/export?${filterQueryString}`;
  const exportExcelUrl = `/api/reports/export?report=voters-roll&format=xlsx&orientation=landscape${
    filterQueryString ? `&${filterQueryString}` : ""
  }`;
  const reportViewUrl = `/reports?report=voters-roll&orientation=landscape${
    filterQueryString ? `&${filterQueryString}` : ""
  }`;

  return (
    <AppShell
      title="Master Voter Directory"
      subtitle="CNIC-verified roll with NADRA checks, Face & Thumb biometrics, Excel upload/download & A4 reports"
      actions={
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setExcelImportEntity("voters")}
            className="hidden items-center gap-1.5 whitespace-nowrap rounded-xl border border-emerald-300 bg-emerald-50 px-2.5 py-2 text-xs font-semibold text-emerald-900 hover:bg-emerald-100 sm:inline-flex"
            title="Upload Excel (.xlsx) voter list"
          >
            <Upload className="h-3.5 w-3.5 text-emerald-700" />
            <span className="hidden lg:inline">Upload Excel</span>
          </button>
          <a
            href={exportExcelUrl}
            download
            className="hidden items-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 sm:inline-flex"
            title="Download styled 53-column Excel (.xlsx) workbook"
          >
            <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-700" />
            <span className="hidden md:inline">Excel</span>
          </a>
          <Link
            href={reportViewUrl}
            className="hidden items-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 md:inline-flex"
            title="Open A4 Portrait/Landscape Report (Screen / PDF / Excel)"
          >
            <FileText className="h-3.5 w-3.5 text-blue-700" />
            A4 Report
          </Link>
          <button
            type="button"
            onClick={() => {
              setEditingVoter(null);
              setFormOpen(true);
            }}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-blue-800"
          >
            <UserPlus className="h-3.5 w-3.5" />
            Register Voter
          </button>
        </div>
      }
    >
      <div className="space-y-4">
        {/* Status Pill Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {STATUS_TABS.map((t) => {
            const active = status === t.key;
            const cnt = statusCounts[t.key] ?? 0;
            return (
              <button
                key={t.key}
                onClick={() => {
                  setStatus(t.key);
                  setPage(1);
                }}
                className={`inline-flex shrink-0 items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition-all ${
                  active
                    ? t.key === "DECEASED"
                      ? "border-zinc-900 bg-zinc-900 text-white"
                      : "border-slate-900 bg-slate-900 text-white shadow-2xs"
                    : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900"
                }`}
              >
                <span>{t.label}</span>
                <span
                  className={`rounded-md px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums ${
                    active ? "bg-white/20 text-white" : "bg-slate-100 text-slate-600"
                  }`}
                >
                  {formatNumber(cnt)}
                </span>
              </button>
            );
          })}
        </div>

        {/* Multi-facet Filter Bar */}
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-6">
            <div className="relative sm:col-span-2">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search CNIC, name, mobile, NTN, business, house/street, country..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2 pl-9 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none"
              />
            </div>

            <select
              value={constituencyId}
              onChange={(e) => {
                setConstituencyId(e.target.value);
                setPollingStationId("ALL");
                setPage(1);
              }}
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
              value={nadraStatus}
              onChange={(e) => {
                setNadraStatus(e.target.value);
                setPage(1);
              }}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700"
            >
              <option value="ALL">NADRA: Any Status</option>
              <option value="VERIFIED">NADRA Verified</option>
              <option value="UNVERIFIED">Not Verified</option>
              <option value="EXPIRED">CNIC Expired</option>
              <option value="PENDING">NADRA Pending</option>
              <option value="MISMATCH">Mismatch</option>
            </select>

            <select
              value={residencyStatus}
              onChange={(e) => {
                setResidencyStatus(e.target.value);
                setPage(1);
              }}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700"
            >
              <option value="ALL">Location: PK & Abroad</option>
              <option value="IN_PAKISTAN">In Pakistan Only</option>
              <option value="ABROAD">Abroad (Overseas)</option>
            </select>

            <select
              value={ageBracket}
              onChange={(e) => {
                setAgeBracket(e.target.value);
                setPage(1);
              }}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700"
            >
              <option value="ALL">All Ages (18+)</option>
              <option value="18-25">18–25 yrs</option>
              <option value="26-40">26–40 yrs</option>
              <option value="41-60">41–60 yrs</option>
              <option value="60+">61+ Senior</option>
            </select>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={pollingStationId}
                onChange={(e) => {
                  setPollingStationId(e.target.value);
                  setPage(1);
                }}
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700"
              >
                <option value="ALL">Booth: All</option>
                {filteredStations.map((s) => (
                  <option key={s.id} value={String(s.id)}>
                    {s.stationCode} ({s.wardNumber})
                  </option>
                ))}
              </select>

              <select
                value={gender}
                onChange={(e) => {
                  setGender(e.target.value);
                  setPage(1);
                }}
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700"
              >
                <option value="ALL">Gender: Any</option>
                <option value="MALE">Male</option>
                <option value="FEMALE">Female</option>
                <option value="NON_BINARY">Other</option>
              </select>

              <select
                value={biometric}
                onChange={(e) => {
                  setBiometric(e.target.value);
                  setPage(1);
                }}
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700"
              >
                <option value="ALL">Biometrics: Any</option>
                <option value="FULL">Face + Thumb Verified</option>
                <option value="PENDING">Needs Biometric Capture</option>
              </select>

              <select
                value={educationLevel}
                onChange={(e) => {
                  setEducationLevel(e.target.value);
                  setPage(1);
                }}
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700"
              >
                <option value="ALL">Education: Any</option>
                {Object.entries(EDUCATION_LABELS).map(([k, lbl]) => (
                  <option key={k} value={k}>
                    {lbl.split("(")[0].trim()}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => {
                  setDisabilityOnly((v) => !v);
                  setPage(1);
                }}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-all ${
                  disabilityOnly
                    ? "border-violet-600 bg-violet-600 text-white"
                    : "border-violet-200 bg-violet-50/70 text-violet-800 hover:bg-violet-100"
                }`}
              >
                <Accessibility className="h-3.5 w-3.5" />
                <span className="font-urdu" dir="rtl">
                  معذوری
                </span>
                Only
              </button>

              <select
                value={`${sortBy}:${sortDir}`}
                onChange={(e) => {
                  const [sb, sd] = e.target.value.split(":");
                  setSortBy(sb);
                  setSortDir(sd as "asc" | "desc");
                }}
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700"
              >
                <option value="default:asc">Sort: Roll Order</option>
                <option value="newest:desc">Sort: Recently Added</option>
                <option value="fullName:asc">Sort: Name (A–Z)</option>
                <option value="cnicNumber:asc">Sort: CNIC (Asc)</option>
                <option value="memberFromDate:asc">Sort: Longest Member</option>
                <option value="age:desc">Sort: Age (Oldest)</option>
              </select>

              {hasActiveFilters && (
                <button
                  onClick={resetFilters}
                  className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-blue-700 hover:bg-blue-50"
                >
                  <RotateCcw className="h-3 w-3" /> Reset
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setExcelImportEntity("voters")}
                className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-1 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100 sm:hidden"
              >
                <Upload className="h-3 w-3" /> Excel Up
              </button>
              <button
                type="button"
                onClick={() => setExcelImportEntity("family-members")}
                className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2 py-1 text-[11px] font-semibold text-indigo-800 hover:bg-indigo-100"
                title="Upload CNIC / FRC Family Members Excel workbook (.xlsx)"
              >
                <Upload className="h-3 w-3" /> FRC Excel
              </button>
              <button
                type="button"
                onClick={() => setImportOpen(true)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-50"
              >
                <Upload className="h-3 w-3" /> CSV
              </button>
              <a
                href={exportUrl}
                download
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-50"
              >
                <Download className="h-3 w-3" /> CSV
              </a>
              <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                {rows.length} of {formatNumber(pagination.total)} matching
              </span>
            </div>
          </div>
        </div>

        {/* Floating Bulk Action Bar */}
        {selectedIds.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-900 px-5 py-3 text-white shadow-lg">
            <div className="flex items-center gap-3 text-xs">
              <span className="inline-flex h-6 min-w-[24px] items-center justify-center rounded-full bg-blue-600 px-2 font-mono text-[11px] font-bold">
                {selectedIds.length}
              </span>
              <span className="font-semibold">selected</span>
              <button
                onClick={() => setSelectedIds([])}
                className="text-slate-400 underline hover:text-white"
              >
                Clear
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                disabled={bulkBusy}
                onClick={() => runBulkAction("NADRA_VERIFY")}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-600 disabled:opacity-50"
              >
                <ShieldCheck className="h-3.5 w-3.5" /> Batch Verify NADRA
              </button>
              <button
                disabled={bulkBusy}
                onClick={() => runBulkAction("VERIFY")}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600/80 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
              >
                <CheckCircle2 className="h-3.5 w-3.5" /> Verify
              </button>
              <button
                disabled={bulkBusy}
                onClick={() => setBulkTransferOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-500 disabled:opacity-50"
              >
                <ArrowRightLeft className="h-3.5 w-3.5" /> Transfer Vote
              </button>
              <button
                disabled={bulkBusy}
                onClick={() => runBulkAction("FLAG")}
                className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 px-2.5 py-1.5 text-xs font-semibold text-rose-200 ring-1 ring-white/15 hover:bg-rose-600 hover:text-white disabled:opacity-50"
              >
                <Flag className="h-3.5 w-3.5" /> Flag
              </button>
              <button
                disabled={bulkBusy}
                onClick={() => runBulkAction("DECEASED")}
                className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 px-2.5 py-1.5 text-xs font-semibold text-zinc-200 ring-1 ring-white/15 hover:bg-zinc-700 disabled:opacity-50"
              >
                <Skull className="h-3.5 w-3.5" /> Died
              </button>
              <a
                href={exportExcelUrl}
                download
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
              >
                <FileSpreadsheet className="h-3.5 w-3.5" /> Excel
              </a>
              <a
                href={exportUrl}
                download
                className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 px-2.5 py-1.5 text-xs font-semibold text-white ring-1 ring-white/15 hover:bg-white/20"
              >
                <Download className="h-3.5 w-3.5" /> CSV
              </a>
            </div>
          </div>
        )}

        {/* Executive Data Table */}
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1120px] text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="w-10 px-4 py-3.5">
                    <input
                      type="checkbox"
                      checked={allPageSelected}
                      onChange={toggleSelectAll}
                      className="h-4 w-4 rounded border-slate-300 text-blue-700"
                      aria-label="Select all rows"
                    />
                  </th>
                  <th className="px-4 py-3.5">Elector & Picture</th>
                  <th className="px-4 py-3.5">CNIC & NADRA Status</th>
                  <th className="px-4 py-3.5 text-center">Biometrics</th>
                  <th className="px-4 py-3.5">Constituency / Seat</th>
                  <th className="px-4 py-3.5">House/Street & Residency</th>
                  <th className="px-4 py-3.5">Family / Education</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-4 py-3.5 text-right">Dossier</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  Array.from({ length: 8 }).map((_, i) => (
                    <tr key={i}>
                      <td colSpan={9} className="px-4 py-4">
                        <div className="h-8 animate-pulse rounded-md bg-slate-100" />
                      </td>
                    </tr>
                  ))
                ) : rows.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="px-4 py-16 text-center">
                      <p className="text-sm font-semibold text-slate-800">
                        No voters match your criteria
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        Try clearing filters or registering a new elector.
                      </p>
                    </td>
                  </tr>
                ) : (
                  rows.map((v) => {
                    const checked = selectedIds.includes(v.id);
                    const initials = v.fullName
                      .split(" ")
                      .slice(0, 2)
                      .map((p) => p[0])
                      .join("")
                      .toUpperCase();
                    const expired = isCnicExpired(v.cnicExpiryDate, v.cnicIsLifetime);
                    return (
                      <tr
                        key={v.id}
                        className={`transition-colors ${
                          checked
                            ? "bg-blue-50/60"
                            : v.isDeceased
                            ? "bg-zinc-50/80 hover:bg-zinc-100/80"
                            : "hover:bg-slate-50/90"
                        }`}
                      >
                        <td className="px-4 py-3">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleRow(v.id)}
                            className="h-4 w-4 rounded border-slate-300 text-blue-700"
                          />
                        </td>
                        <td className="px-4 py-3">
                          <button
                            onClick={() => setInspectId(v.id)}
                            className="flex items-center gap-3 text-left"
                          >
                            <div className="h-10 w-10 shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
                              {v.photoUrl ? (
                                <img
                                  src={v.photoUrl}
                                  alt={v.fullName}
                                  className={`h-full w-full object-cover ${
                                    v.isDeceased ? "grayscale opacity-75" : ""
                                  }`}
                                />
                              ) : (
                                <div className="flex h-full w-full items-center justify-center text-xs font-bold text-slate-600">
                                  {initials}
                                </div>
                              )}
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <p className="truncate font-semibold text-slate-950 hover:text-blue-700">
                                  {v.fullName}
                                </p>
                                {v.hasDisability && (
                                  <span
                                    title="معذوری / Special Person Accommodation"
                                    className="font-urdu inline-flex items-center gap-0.5 rounded bg-violet-50 px-1.5 py-0.5 text-[9.5px] font-bold text-violet-800 ring-1 ring-violet-200"
                                  >
                                    معذوری
                                  </span>
                                )}
                              </div>
                              <p className="truncate text-[11px] text-slate-400">
                                {v.age}y · {GENDER_LABELS[v.gender]?.[0] ?? "M"} · c/o{" "}
                                {v.guardianName}
                              </p>
                              <p className="font-mono text-[10px] text-slate-500">{v.phone}</p>
                            </div>
                          </button>
                        </td>

                        <td className="px-4 py-3">
                          <button
                            onClick={() => setInspectId(v.id)}
                            className="font-mono text-[11.5px] font-bold text-slate-900 hover:text-blue-700 hover:underline"
                          >
                            {v.cnicNumber}
                          </button>
                          <div className="mt-1 flex items-center gap-1.5">
                            <NadraStatusBadge status={v.nadraStatus ?? "UNVERIFIED"} compact />
                            <span
                              className={`font-mono text-[9.5px] ${
                                expired ? "font-bold text-rose-700" : "text-slate-400"
                              }`}
                            >
                              {v.cnicIsLifetime
                                ? "Lifetime"
                                : `Exp ${v.cnicExpiryDate?.slice(0, 7) ?? "—"}`}
                            </span>
                          </div>
                        </td>

                        <td className="px-4 py-3">
                          <div className="flex items-center justify-center gap-1.5">
                            <button
                              onClick={() => setInspectId(v.id)}
                              title={`Face: ${v.faceBiometricStatus ?? "NOT_ENROLLED"}${
                                v.faceMatchScore ? ` (${v.faceMatchScore}%)` : ""
                              }`}
                              className={`rounded-lg p-1.5 ${
                                v.faceBiometricStatus === "VERIFIED"
                                  ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
                                  : v.faceBiometricStatus === "ENROLLED"
                                  ? "bg-blue-50 text-blue-700 ring-1 ring-blue-200"
                                  : "bg-slate-100 text-slate-400"
                              }`}
                            >
                              <ScanFace className="h-3.5 w-3.5" />
                            </button>
                            <button
                              onClick={() => setInspectId(v.id)}
                              title={`Thumb: ${v.thumbBiometricStatus ?? "NOT_ENROLLED"}${
                                v.thumbMatchScore ? ` (${v.thumbMatchScore}%)` : ""
                              }`}
                              className={`rounded-lg p-1.5 ${
                                v.thumbBiometricStatus === "VERIFIED"
                                  ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
                                  : v.thumbBiometricStatus === "ENROLLED"
                                  ? "bg-blue-50 text-blue-700 ring-1 ring-blue-200"
                                  : "bg-slate-100 text-slate-400"
                              }`}
                            >
                              <Fingerprint className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>

                        <td className="px-4 py-3">
                          <Link
                            href={`/constituencies/${v.constituencyId}`}
                            className="group inline-block"
                          >
                            <span className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-800 group-hover:border-blue-300 group-hover:bg-blue-50 group-hover:text-blue-700">
                              {v.constituencyCode}
                            </span>
                            {v.stationCode && (
                              <span className="ml-1 font-mono text-[10px] text-slate-400">
                                {v.stationCode}
                              </span>
                            )}
                            <p className="mt-0.5 max-w-[165px] truncate text-[11px] text-slate-600 group-hover:text-blue-700">
                              {v.constituencyName}
                            </p>
                          </Link>
                          {v.previousConstituencyCode && (
                            <p className="mt-0.5 font-mono text-[9.5px] font-semibold text-sky-700">
                              ↳ from {v.previousConstituencyCode}
                            </p>
                          )}
                        </td>

                        <td className="px-4 py-3">
                          <p className="font-mono text-[10.5px] font-semibold text-slate-800">
                            H# {v.houseNumber || "—"}, {v.streetNumber || "—"}
                          </p>
                          {v.residencyStatus === "ABROAD" ? (
                            <span className="mt-0.5 inline-flex items-center gap-1 rounded-md bg-indigo-50 px-1.5 py-0.5 text-[10px] font-semibold text-indigo-700">
                              <Globe2 className="h-2.5 w-2.5" />
                              {v.abroadCity}, {v.abroadCountry}
                            </span>
                          ) : (
                            <p className="max-w-[165px] truncate text-[10.5px] text-slate-500">
                              {v.sectorOrBlock || v.stateOrRegion} · PK
                            </p>
                          )}
                        </td>

                        <td className="px-4 py-3">
                          <div className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-800 tabular-nums">
                            <Users className="h-3 w-3 text-slate-400" />
                            {v.voterMembersCount ?? 1}/{v.familyMembersCount ?? 1} voters
                          </div>
                          <p className="max-w-[155px] truncate text-[10.5px] text-slate-500">
                            {v.businessName
                              ? v.businessName
                              : (EDUCATION_LABELS[v.educationLevel ?? "BACHELORS"] ?? "").split(
                                  "("
                                )[0]}
                          </p>
                          {v.ntnNumber && (
                            <p className="font-mono text-[9.5px] text-emerald-700">
                              NTN {v.ntnNumber}
                            </p>
                          )}
                        </td>

                        <td className="px-4 py-3">
                          <VoterStatusBadge status={v.status} />
                          {v.isDeceased && v.dateOfDeath && (
                            <p className="mt-0.5 font-mono text-[9.5px] text-zinc-500">
                              DOD: {v.dateOfDeath}
                            </p>
                          )}
                        </td>

                        <td className="px-4 py-3 text-right">
                          <button
                            onClick={() => setInspectId(v.id)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700"
                          >
                            <CreditCard className="h-3 w-3" />
                            Open
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600">
            <span className="font-mono text-[11px] tabular-nums">
              Page {pagination.page} of {pagination.totalPages} ({formatNumber(pagination.total)}{" "}
              records)
            </span>
            <div className="flex items-center gap-1.5">
              <button
                disabled={pagination.page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-40"
              >
                <ChevronLeft className="h-3.5 w-3.5" /> Prev
              </button>
              <button
                disabled={pagination.page >= pagination.totalPages}
                onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-40"
              >
                Next <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Bulk Transfer Modal */}
      {bulkTransferOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs"
          onClick={() => setBulkTransferOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-slate-950">
                Transfer Vote to New Constituency
              </h3>
              <button
                onClick={() => setBulkTransferOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Move <strong>{selectedIds.length}</strong> selected voters to a new constitutional
              seat. Their previous constituency is preserved and status updates to{" "}
              <strong>Vote Transferred</strong>.
            </p>
            <div className="mt-4">
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Destination Constituency
              </label>
              <select
                value={bulkTargetConst}
                onChange={(e) => setBulkTargetConst(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm"
              >
                {constituencies.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.code} — {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                onClick={() => setBulkTransferOpen(false)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                disabled={bulkBusy || !bulkTargetConst}
                onClick={() => runBulkAction("TRANSFER", bulkTargetConst)}
                className="rounded-xl bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
              >
                {bulkBusy ? "Transferring..." : "Confirm Vote Transfer"}
              </button>
            </div>
          </div>
        </div>
      )}

      <VoterFormModal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        onSaved={loadVoters}
        constituencies={constituencies}
        stations={stations}
        defaultConstituencyId={constituencyId !== "ALL" ? Number(constituencyId) : undefined}
        voter={editingVoter}
      />

      <ExcelImportModal
        open={excelImportEntity !== null}
        onClose={() => setExcelImportEntity(null)}
        onImported={loadVoters}
        entity={excelImportEntity ?? "voters"}
      />

      <CsvImportModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        onImported={loadVoters}
      />

      <VoterDossierDrawer
        voterId={inspectId}
        onClose={() => setInspectId(null)}
        onMutated={loadVoters}
        onSwitchVoter={(newId) => setInspectId(newId)}
        onEdit={(v) => {
          setInspectId(null);
          setEditingVoter(v);
          setFormOpen(true);
        }}
        constituencies={constituencies}
        stations={stations}
      />
    </AppShell>
  );
}

export default function VotersPage() {
  return (
    <Suspense
      fallback={
        <AppShell title="Master Voter Directory">
          <div className="h-96 animate-pulse rounded-2xl bg-white" />
        </AppShell>
      }
    >
      <VotersDirectoryContent />
    </Suspense>
  );
}

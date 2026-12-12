"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  Eye,
  FileSpreadsheet,
  FileText,
  Layers,
  RectangleHorizontal,
  RectangleVertical,
  RefreshCw,
  Search,
  ShieldCheck,
  Upload,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { ExcelImportModal, ImportEntity } from "@/components/ExcelImportModal";
import { useApp } from "@/components/ToastProvider";
import {
  REPORT_CATALOG,
  ReportDataset,
  ReportOrientation,
  ReportSlug,
  getReportCatalogItem,
} from "@/lib/report-catalog";

interface SimpleConstituency {
  id: number;
  code: string;
  name: string;
  stateOrRegion: string;
}

function getToneClasses(tone?: string): string {
  switch (tone) {
    case "emerald":
      return "text-emerald-700";
    case "blue":
      return "text-blue-700";
    case "amber":
      return "text-amber-700";
    case "rose":
      return "text-rose-700";
    case "violet":
      return "text-violet-700";
    case "indigo":
      return "text-indigo-700";
    default:
      return "text-slate-950";
  }
}

function getCellTone(raw: string | number): string {
  const u = String(raw ?? "").toUpperCase();
  if (["VERIFIED", "READY", "APPROVED", "RAMP READY", "VALID", "VOTER"].includes(u)) {
    return "font-bold text-emerald-800 bg-emerald-50/70";
  }
  if (["EXPIRED", "FLAGGED", "MISMATCH", "REJECTED", "NEEDS RAMP", "HIGH"].includes(u)) {
    return "font-bold text-rose-800 bg-rose-50/70";
  }
  if (["PENDING", "INSPECTION", "MEDIUM"].includes(u)) {
    return "font-bold text-amber-800 bg-amber-50/70";
  }
  if (u === "TRANSFERRED") {
    return "font-bold text-sky-800 bg-sky-50/70";
  }
  if (u === "DECEASED") {
    return "font-bold text-zinc-100 bg-zinc-900";
  }
  return "text-slate-800";
}

function ReportsCenterContent() {
  const searchParams = useSearchParams();
  const { toast } = useApp();

  const initialSlug = (searchParams.get("report") ?? "voters-roll") as ReportSlug;
  const initialMeta = getReportCatalogItem(initialSlug) ?? REPORT_CATALOG[0];
  const initialOrient =
    searchParams.get("orientation") === "portrait"
      ? "portrait"
      : searchParams.get("orientation") === "landscape"
      ? "landscape"
      : initialMeta.defaultOrientation;

  const [selectedSlug, setSelectedSlug] = useState<ReportSlug>(initialMeta.slug);
  const [orientation, setOrientation] = useState<ReportOrientation>(initialOrient);
  const [pageViewMode, setPageViewMode] = useState<"all" | "single">("single");
  const [currentPage, setCurrentPage] = useState(1);

  // Filters
  const [constituencyId, setConstituencyId] = useState(
    searchParams.get("constituencyId") ?? "ALL"
  );
  const [region, setRegion] = useState(searchParams.get("region") ?? "ALL");
  const [status, setStatus] = useState(searchParams.get("status") ?? "ALL");
  const [nadraStatus, setNadraStatus] = useState(searchParams.get("nadraStatus") ?? "ALL");
  const [residencyStatus, setResidencyStatus] = useState(
    searchParams.get("residencyStatus") ?? "ALL"
  );
  const [hasDisability, setHasDisability] = useState(
    searchParams.get("hasDisability") === "true"
  );
  const [transferStatus, setTransferStatus] = useState(
    searchParams.get("transferStatus") ?? "ALL"
  );
  const [stationStatus, setStationStatus] = useState(
    searchParams.get("stationStatus") ?? "ALL"
  );
  const [entityType, setEntityType] = useState(searchParams.get("entityType") ?? "ALL");
  const [search, setSearch] = useState(searchParams.get("search") ?? "");

  // Reference options
  const [constituencies, setConstituencies] = useState<SimpleConstituency[]>([]);
  const [regions, setRegions] = useState<string[]>([]);

  // Loaded dataset for Screen View
  const [dataset, setDataset] = useState<ReportDataset | null>(null);
  const [loading, setLoading] = useState(true);
  const [uploadEntity, setUploadEntity] = useState<ImportEntity | null>(null);

  const activeCatalog = useMemo(
    () => getReportCatalogItem(selectedSlug) ?? REPORT_CATALOG[0],
    [selectedSlug]
  );

  useEffect(() => {
    fetch("/api/constituencies", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d) {
          setConstituencies(d.constituencies ?? []);
          setRegions(d.regions ?? []);
        }
      })
      .catch(() => {});
  }, []);

  const buildQueryParams = useCallback(
    (format: "json" | "pdf" | "xlsx", inline = false) => {
      const p = new URLSearchParams({
        report: selectedSlug,
        format,
        orientation,
      });
      if (inline) p.set("inline", "1");
      if (activeCatalog.filters.includes("constituency") && constituencyId !== "ALL")
        p.set("constituencyId", constituencyId);
      if (activeCatalog.filters.includes("region") && region !== "ALL") p.set("region", region);
      if (activeCatalog.filters.includes("status") && status !== "ALL") p.set("status", status);
      if (activeCatalog.filters.includes("nadraStatus") && nadraStatus !== "ALL")
        p.set("nadraStatus", nadraStatus);
      if (activeCatalog.filters.includes("residency") && residencyStatus !== "ALL")
        p.set("residencyStatus", residencyStatus);
      if (activeCatalog.filters.includes("disability") && hasDisability)
        p.set("hasDisability", "true");
      if (activeCatalog.filters.includes("transferStatus") && transferStatus !== "ALL")
        p.set("transferStatus", transferStatus);
      if (activeCatalog.filters.includes("stationStatus") && stationStatus !== "ALL")
        p.set("stationStatus", stationStatus);
      if (activeCatalog.filters.includes("entityType") && entityType !== "ALL")
        p.set("entityType", entityType);
      if (activeCatalog.filters.includes("search") && search.trim())
        p.set("search", search.trim());
      return `/api/reports/export?${p.toString()}`;
    },
    [
      selectedSlug,
      orientation,
      activeCatalog.filters,
      constituencyId,
      region,
      status,
      nadraStatus,
      residencyStatus,
      hasDisability,
      transferStatus,
      stationStatus,
      entityType,
      search,
    ]
  );

  const loadScreenView = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(buildQueryParams("json"), { cache: "no-store" });
      if (!res.ok) throw new Error("Failed");
      const json = await res.json();
      setDataset(json.report ?? null);
      setCurrentPage(1);
    } catch {
      toast("Unable to build report preview", { tone: "error" });
    } finally {
      setLoading(false);
    }
  }, [buildQueryParams, toast]);

  useEffect(() => {
    const t = setTimeout(loadScreenView, 150);
    return () => clearTimeout(t);
  }, [loadScreenView]);

  const selectReport = (slug: ReportSlug) => {
    const m = getReportCatalogItem(slug);
    setSelectedSlug(slug);
    if (m) setOrientation(m.defaultOrientation);
    setCurrentPage(1);
  };

  // True A4 Screen-View Pagination (mirrors exact A4 row density per orientation)
  const visibleColumns = useMemo(() => {
    if (!dataset) return [];
    return orientation === "portrait"
      ? dataset.columns.filter((c) => !c.hideInPortrait)
      : dataset.columns;
  }, [dataset, orientation]);

  const pages = useMemo(() => {
    if (!dataset) return [];
    const firstPageCap = orientation === "portrait" ? 26 : 16;
    const nextPageCap = orientation === "portrait" ? 31 : 20;
    const rows = dataset.rows;
    if (rows.length === 0) {
      return [{ pageNum: 1, rows: [] as Array<Record<string, string | number>>, isFirst: true, isLast: true }];
    }
    const out: Array<{
      pageNum: number;
      rows: Array<Record<string, string | number>>;
      isFirst: boolean;
      isLast: boolean;
    }> = [];
    let cursor = 0;
    let pageNum = 1;
    while (cursor < rows.length) {
      const cap = pageNum === 1 ? firstPageCap : nextPageCap;
      const chunk = rows.slice(cursor, cursor + cap);
      cursor += cap;
      out.push({
        pageNum,
        rows: chunk,
        isFirst: pageNum === 1,
        isLast: cursor >= rows.length,
      });
      pageNum++;
    }
    return out;
  }, [dataset, orientation]);

  const totalPages = Math.max(1, pages.length);
  const safeCurrentPage = Math.min(currentPage, totalPages);
  const renderedPages =
    pageViewMode === "all" ? pages : pages.filter((p) => p.pageNum === safeCurrentPage);

  const pdfDownloadUrl = buildQueryParams("pdf", false);
  const pdfInlineUrl = buildQueryParams("pdf", true);
  const xlsxDownloadUrl = buildQueryParams("xlsx", false);

  // Strictly block accidental Ctrl+P / Cmd+P browser Screen Print and redirect to generated A4 Vector PDF
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "p") {
        e.preventDefault();
        toast("Screen Print disabled — opening official A4 Vector PDF", {
          description: `Generated ${orientation.toUpperCase()} PDF with Printed by, Print time & Page X of Y.`,
          tone: "info",
        });
        window.open(pdfInlineUrl, "_blank", "noopener,noreferrer");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [pdfInlineUrl, orientation, toast]);

  const categories = Array.from(new Set(REPORT_CATALOG.map((r) => r.category)));

  const excelListItems: Array<{
    entity: ImportEntity;
    label: string;
    reportSlug: ReportSlug;
  }> = [
    { entity: "voters", label: "Voters List (53-Col)", reportSlug: "voters-roll" },
    { entity: "constituencies", label: "Constituencies", reportSlug: "constituencies-summary" },
    { entity: "polling-stations", label: "Polling Stations", reportSlug: "polling-stations" },
    { entity: "family-members", label: "CNIC Family (FRC)", reportSlug: "family-frc" },
    { entity: "transfers", label: "Vote Transfers", reportSlug: "transfer-petitions" },
  ];

  return (
    <AppShell
      title="Official Reports Center"
      subtitle="A4 Portrait & Landscape Reporting Engine · Screen View, Excel (.xlsx) & Vector PDF (Zero Screen Print)"
      actions={
        <div className="flex items-center gap-2">
          <a
            href={xlsxDownloadUrl}
            download
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-900 hover:bg-emerald-100"
          >
            <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-700" />
            <span className="hidden sm:inline">Excel (.xlsx)</span>
          </a>
          <a
            href={pdfDownloadUrl}
            download
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800"
          >
            <Download className="h-3.5 w-3.5" />
            <span>PDF (.pdf)</span>
          </a>
        </div>
      }
    >
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Left Catalog Selector Rail */}
        <aside className="space-y-4 xl:col-span-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-2xs">
            <div className="mb-3 flex items-center justify-between border-b border-slate-100 pb-2.5">
              <div>
                <h2 className="font-display text-xs font-extrabold uppercase tracking-wider text-slate-900">
                  Report Catalog ({REPORT_CATALOG.length})
                </h2>
                <p className="text-[10.5px] text-slate-500">
                  All reports: Screen · Excel · PDF
                </p>
              </div>
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
            </div>

            <div className="max-h-[68vh] space-y-4 overflow-y-auto pr-1">
              {categories.map((cat) => (
                <div key={cat}>
                  <p className="mb-1.5 px-2 text-[9.5px] font-bold uppercase tracking-[0.12em] text-slate-400">
                    {cat}
                  </p>
                  <div className="space-y-1">
                    {REPORT_CATALOG.filter((r) => r.category === cat).map((item) => {
                      const active = item.slug === selectedSlug;
                      return (
                        <button
                          key={item.slug}
                          type="button"
                          onClick={() => selectReport(item.slug)}
                          className={`w-full rounded-xl border px-3 py-2.5 text-left transition-all ${
                            active
                              ? "border-slate-900 bg-slate-900 text-white shadow-xs"
                              : "border-transparent bg-slate-50/70 text-slate-700 hover:border-slate-200 hover:bg-slate-100"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className={`font-mono text-[9.5px] font-bold ${
                                active ? "text-emerald-300" : "text-blue-700"
                              }`}
                            >
                              {item.code}
                            </span>
                            <span
                              className={`rounded px-1.5 py-0.5 text-[9px] font-semibold uppercase ${
                                active
                                  ? "bg-white/15 text-slate-200"
                                  : "bg-white text-slate-500 ring-1 ring-slate-200"
                              }`}
                            >
                              A4 {item.defaultOrientation === "landscape" ? "Land" : "Port"}
                            </span>
                          </div>
                          <p className="mt-1 text-xs font-bold leading-snug">{item.title}</p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Excel (.xlsx) Lists Upload & Download Hub */}
          <div className="rounded-2xl border border-emerald-200 bg-white p-3.5 shadow-2xs">
            <div className="mb-2.5 flex items-center justify-between border-b border-emerald-100 pb-2">
              <div>
                <h3 className="font-display text-xs font-extrabold uppercase tracking-wider text-emerald-950">
                  Excel Lists (.xlsx)
                </h3>
                <p className="text-[10px] text-slate-500">Upload &amp; download live lists</p>
              </div>
              <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
            </div>
            <div className="space-y-1.5">
              {excelListItems.map((el) => (
                <div
                  key={el.entity}
                  className="flex items-center justify-between gap-1.5 rounded-xl border border-slate-100 bg-slate-50/80 px-2.5 py-2 text-[11px]"
                >
                  <span className="truncate font-semibold text-slate-800">{el.label}</span>
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setUploadEntity(el.entity)}
                      className="inline-flex items-center gap-0.5 rounded-md border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800 hover:bg-emerald-100"
                      title={`Upload ${el.label} (.xlsx)`}
                    >
                      <Upload className="h-2.5 w-2.5" /> Up
                    </button>
                    <a
                      href={`/api/reports/export?report=${el.reportSlug}&format=xlsx&orientation=landscape`}
                      download
                      className="inline-flex items-center gap-0.5 rounded-md border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-bold text-slate-700 hover:bg-slate-100"
                      title={`Download ${el.label} (.xlsx)`}
                    >
                      <Download className="h-2.5 w-2.5" /> Dn
                    </a>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </aside>

        {/* Right Controls + Paginated True-A4 Screen View */}
        <section className="min-w-0 space-y-4 xl:col-span-9">
          {/* Output Format, A4 Orientation & Compliance Toolbar */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
            <div className="flex flex-col justify-between gap-3 border-b border-slate-100 pb-3.5 lg:flex-row lg:items-center">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-md bg-blue-50 px-2 py-0.5 font-mono text-[10.5px] font-bold text-blue-700 ring-1 ring-blue-200">
                    {activeCatalog.code}
                  </span>
                  <h2 className="font-display truncate text-base font-extrabold text-slate-950">
                    {activeCatalog.title}
                  </h2>
                </div>
                <p className="mt-0.5 text-xs text-slate-500">{activeCatalog.description}</p>
              </div>

              {/* A4 Orientation Toggle */}
              <div className="flex shrink-0 items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1">
                <button
                  type="button"
                  onClick={() => {
                    setOrientation("portrait");
                    setCurrentPage(1);
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                    orientation === "portrait"
                      ? "bg-slate-900 text-white shadow-2xs"
                      : "text-slate-600 hover:text-slate-950"
                  }`}
                >
                  <RectangleVertical className="h-3.5 w-3.5" />
                  A4 Portrait
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOrientation("landscape");
                    setCurrentPage(1);
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all ${
                    orientation === "landscape"
                      ? "bg-slate-900 text-white shadow-2xs"
                      : "text-slate-600 hover:text-slate-950"
                  }`}
                >
                  <RectangleHorizontal className="h-3.5 w-3.5" />
                  A4 Landscape
                </button>
              </div>
            </div>

            {/* Dynamic Report Filters */}
            <div className="mt-3.5 flex flex-wrap items-center gap-2">
              {activeCatalog.filters.includes("search") && (
                <div className="relative min-w-[200px] flex-1">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Filter report by CNIC, name, ref, city..."
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-1.5 pl-8 pr-3 text-xs focus:border-blue-600 focus:bg-white focus:outline-none"
                  />
                </div>
              )}

              {activeCatalog.filters.includes("constituency") && (
                <select
                  value={constituencyId}
                  onChange={(e) => setConstituencyId(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700"
                >
                  <option value="ALL">All Constituencies</option>
                  {constituencies.map((c) => (
                    <option key={c.id} value={String(c.id)}>
                      {c.code} — {c.name}
                    </option>
                  ))}
                </select>
              )}

              {activeCatalog.filters.includes("region") && (
                <select
                  value={region}
                  onChange={(e) => setRegion(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700"
                >
                  <option value="ALL">All Provinces / ICT</option>
                  {regions.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              )}

              {activeCatalog.filters.includes("status") && (
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700"
                >
                  <option value="ALL">Status: All</option>
                  <option value="VERIFIED">Verified</option>
                  <option value="PENDING">Pending</option>
                  <option value="TRANSFERRED">Transferred</option>
                  <option value="FLAGGED">Flagged</option>
                  <option value="DECEASED">Deceased (Died)</option>
                  <option value="INACTIVE">Inactive</option>
                </select>
              )}

              {activeCatalog.filters.includes("nadraStatus") && (
                <select
                  value={nadraStatus}
                  onChange={(e) => setNadraStatus(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700"
                >
                  <option value="ALL">NADRA: All</option>
                  <option value="VERIFIED">Verified</option>
                  <option value="EXPIRED">Expired CNIC</option>
                  <option value="UNVERIFIED">Unverified</option>
                  <option value="PENDING">Pending</option>
                  <option value="MISMATCH">Mismatch</option>
                </select>
              )}

              {activeCatalog.filters.includes("residency") && (
                <select
                  value={residencyStatus}
                  onChange={(e) => setResidencyStatus(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700"
                >
                  <option value="ALL">Location: PK &amp; Abroad</option>
                  <option value="IN_PAKISTAN">In Pakistan</option>
                  <option value="ABROAD">Abroad Only</option>
                </select>
              )}

              {activeCatalog.filters.includes("disability") && (
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-violet-200 bg-violet-50/70 px-2.5 py-1.5 text-xs font-semibold text-violet-900">
                  <input
                    type="checkbox"
                    checked={hasDisability}
                    onChange={(e) => setHasDisability(e.target.checked)}
                    className="h-3.5 w-3.5 rounded text-violet-700"
                  />
                  <span className="font-urdu" dir="rtl">
                    معذوری
                  </span>
                  Only
                </label>
              )}

              {activeCatalog.filters.includes("transferStatus") && (
                <select
                  value={transferStatus}
                  onChange={(e) => setTransferStatus(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700"
                >
                  <option value="ALL">Petitions: All</option>
                  <option value="PENDING">Pending</option>
                  <option value="APPROVED">Approved</option>
                  <option value="REJECTED">Rejected</option>
                </select>
              )}

              {activeCatalog.filters.includes("stationStatus") && (
                <select
                  value={stationStatus}
                  onChange={(e) => setStationStatus(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700"
                >
                  <option value="ALL">Readiness: All</option>
                  <option value="READY">Ready</option>
                  <option value="INSPECTION">Inspection</option>
                  <option value="MAINTENANCE">Maintenance</option>
                </select>
              )}

              {activeCatalog.filters.includes("entityType") && (
                <select
                  value={entityType}
                  onChange={(e) => setEntityType(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700"
                >
                  <option value="ALL">All Entities</option>
                  <option value="VOTER">Voter</option>
                  <option value="CONSTITUENCY">Constituency</option>
                  <option value="POLLING_STATION">Polling Station</option>
                  <option value="TRANSFER">Transfer</option>
                  <option value="REPORT">Report</option>
                  <option value="SESSION">Session</option>
                </select>
              )}

              <button
                type="button"
                onClick={loadScreenView}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                title="Refresh report timestamp & data"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
                Refresh
              </button>
            </div>

            {/* 3 Format Action Strip: Screen View | Excel (.xlsx) | PDF (.pdf) — NO Screen Print */}
            <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-2.5 py-1 text-[11px] font-bold text-white">
                  <Eye className="h-3.5 w-3.5" />
                  Screen View Active
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setPageViewMode((m) => (m === "single" ? "all" : "single"))
                  }
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                >
                  <Layers className="h-3.5 w-3.5 text-slate-500" />
                  {pageViewMode === "single"
                    ? `Show All ${totalPages} Pages`
                    : "Single Page Mode"}
                </button>
                {pageViewMode === "single" && totalPages > 1 && (
                  <div className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[11px]">
                    <button
                      type="button"
                      disabled={safeCurrentPage <= 1}
                      onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                      className="rounded p-0.5 hover:bg-slate-100 disabled:opacity-35"
                    >
                      <ChevronLeft className="h-3.5 w-3.5" />
                    </button>
                    <span className="px-1 font-bold text-slate-800">
                      Page {safeCurrentPage} of {totalPages}
                    </span>
                    <button
                      type="button"
                      disabled={safeCurrentPage >= totalPages}
                      onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                      className="rounded p-0.5 hover:bg-slate-100 disabled:opacity-35"
                    >
                      <ChevronRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <a
                  href={xlsxDownloadUrl}
                  download
                  className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-600 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-emerald-700"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5" />
                  Download Excel (.xlsx)
                </a>
                <a
                  href={pdfInlineUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-blue-300 bg-blue-50 px-3 py-1.5 text-[11px] font-bold text-blue-800 hover:bg-blue-100"
                  title="Opens true generated vector PDF in browser PDF viewer for A4 printing (not screen print)"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  Open A4 PDF (Print)
                </a>
                <a
                  href={pdfDownloadUrl}
                  download
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-slate-800"
                >
                  <FileText className="h-3.5 w-3.5" />
                  Download PDF (.pdf)
                </a>
              </div>
            </div>
          </div>

          {/* Paper Desk — Paginated True-A4 Sheets (Portrait / Landscape) */}
          <div className="overflow-x-auto rounded-2xl border border-slate-300 bg-slate-200/75 p-4 sm:p-6">
            {loading || !dataset ? (
              <div className="mx-auto h-[520px] max-w-[920px] animate-pulse rounded-xl bg-white shadow-lg" />
            ) : (
              <div className="flex flex-col items-center gap-6">
                {renderedPages.map((pg) => (
                  <div
                    key={pg.pageNum}
                    className={`flex w-full flex-col justify-between overflow-hidden rounded-sm border border-slate-300 bg-white shadow-xl shadow-slate-900/12 ${
                      orientation === "portrait"
                        ? "max-w-[760px] min-h-[1040px]"
                        : "min-w-[820px] max-w-[1080px] min-h-[720px]"
                    }`}
                  >
                    <div>
                      {/* Sovereign 3-color accent rule */}
                      <div className="grid h-1.5 w-full grid-cols-3">
                        <div className="bg-emerald-600" />
                        <div className="bg-amber-500" />
                        <div className="bg-blue-700" />
                      </div>

                      {/* TOP OF EVERY PAGE: Printed by | Print time | Page X of Y */}
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-100 px-5 py-1.5 text-[10px]">
                        <span className="font-bold text-slate-900">
                          Printed by: {dataset.printedBy} ({dataset.printedByBadge} ·{" "}
                          {dataset.printedByRole})
                        </span>
                        <span className="font-mono text-slate-700">
                          Print time: <strong>{dataset.printedAt}</strong>
                        </span>
                        <span className="font-mono font-extrabold text-blue-700">
                          Page {pg.pageNum} of {totalPages}
                        </span>
                      </div>

                      {/* Sheet Padding Container */}
                      <div className="px-5 py-3.5">
                        {/* Institutional Navy Masthead */}
                        <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-900 px-4 py-3 text-white">
                          <div className="flex min-w-0 items-center gap-3">
                            <img
                              src="/images/constituency-crest.png"
                              alt="Official Seal"
                              className="h-9 w-9 shrink-0 rounded-full object-cover ring-1 ring-amber-300/60"
                            />
                            <div className="min-w-0">
                              <p className="font-mono text-[9px] font-bold uppercase tracking-[0.14em] text-emerald-300">
                                Election Commission · CivitasRoll Pakistan · {dataset.code}
                              </p>
                              <h3 className="font-display truncate text-sm font-extrabold tracking-tight sm:text-base">
                                {dataset.title}
                              </h3>
                              <p className="truncate text-[10px] text-slate-300">
                                {dataset.subtitle}
                              </p>
                            </div>
                          </div>
                          <div className="shrink-0 rounded bg-slate-800 px-3 py-1.5 text-center ring-1 ring-white/10">
                            <p className="font-mono text-[8.5px] font-bold uppercase tracking-wider text-blue-300">
                              Official Vector Layout
                            </p>
                            <p className="font-mono text-[9px] text-slate-200">
                              {orientation === "landscape"
                                ? "A4 LANDSCAPE (297 × 210 mm)"
                                : "A4 PORTRAIT (210 × 297 mm)"}
                            </p>
                          </div>
                        </div>

                        {/* Active Filters Strip */}
                        <div className="mt-1.5 flex items-center justify-between gap-2 border border-slate-200 bg-slate-50 px-3 py-1 text-[9.5px] text-slate-700">
                          <span className="truncate">
                            <strong className="text-slate-500">FILTERS:</strong>{" "}
                            {dataset.filterSummary}
                          </span>
                          <span className="shrink-0 font-mono font-semibold text-slate-600">
                            {dataset.recordCount} total rows
                          </span>
                        </div>

                        {/* KPI Summary Strip on Page 1 */}
                        {pg.isFirst && dataset.summaryKpis.length > 0 && (
                          <div
                            className="mt-2.5 grid gap-2"
                            style={{
                              gridTemplateColumns: `repeat(${Math.min(
                                6,
                                dataset.summaryKpis.length
                              )}, minmax(0, 1fr))`,
                            }}
                          >
                            {dataset.summaryKpis.map((kpi) => (
                              <div
                                key={kpi.label}
                                className="rounded border border-slate-200 bg-slate-50/70 px-2.5 py-2"
                              >
                                <p className="truncate text-[8.5px] font-bold uppercase tracking-wider text-slate-500">
                                  {kpi.label}
                                </p>
                                <p
                                  className={`mt-0.5 font-display text-sm font-extrabold tabular-nums ${getToneClasses(
                                    kpi.tone
                                  )}`}
                                >
                                  {kpi.value}
                                </p>
                              </div>
                            ))}
                          </div>
                        )}

                        {/* Paginated Data Table */}
                        <div className="mt-3 overflow-hidden border border-slate-300">
                          <table className="w-full border-collapse text-left text-[9.5px]">
                            <thead className="bg-slate-900 text-white">
                              <tr>
                                {visibleColumns.map((col) => (
                                  <th
                                    key={col.key}
                                    className={`border-r border-slate-700 px-2 py-1.5 font-bold last:border-r-0 ${
                                      col.align === "right"
                                        ? "text-right"
                                        : col.align === "center"
                                        ? "text-center"
                                        : "text-left"
                                    }`}
                                  >
                                    {col.header}
                                  </th>
                                ))}
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-200">
                              {pg.rows.length === 0 ? (
                                <tr>
                                  <td
                                    colSpan={visibleColumns.length}
                                    className="px-4 py-12 text-center text-xs text-slate-500"
                                  >
                                    No matching records found for the active filter criteria.
                                  </td>
                                </tr>
                              ) : (
                                pg.rows.map((row, rIdx) => (
                                  <tr
                                    key={rIdx}
                                    className={rIdx % 2 === 1 ? "bg-slate-50/80" : "bg-white"}
                                  >
                                    {visibleColumns.map((col) => {
                                      const val = row[col.key] ?? "";
                                      return (
                                        <td
                                          key={col.key}
                                          className={`border-r border-slate-100 px-2 py-1.5 last:border-r-0 ${
                                            col.mono ? "font-mono text-[9px]" : ""
                                          } ${
                                            col.align === "right"
                                              ? "text-right tabular-nums"
                                              : col.align === "center"
                                              ? "text-center"
                                              : "text-left"
                                          } ${getCellTone(val)}`}
                                        >
                                          {String(val)}
                                        </td>
                                      );
                                    })}
                                  </tr>
                                ))
                              )}
                            </tbody>
                            {pg.isLast && dataset.totalsRow && (
                              <tfoot className="border-t-2 border-slate-900 bg-slate-200 font-bold text-slate-950">
                                <tr>
                                  {visibleColumns.map((col) => (
                                    <td
                                      key={col.key}
                                      className={`border-r border-slate-300 px-2 py-1.5 last:border-r-0 ${
                                        col.mono ? "font-mono" : ""
                                      } ${
                                        col.align === "right"
                                          ? "text-right tabular-nums"
                                          : col.align === "center"
                                          ? "text-center"
                                          : "text-left"
                                      }`}
                                    >
                                      {String(dataset.totalsRow?.[col.key] ?? "")}
                                    </td>
                                  ))}
                                </tr>
                              </tfoot>
                            )}
                          </table>
                        </div>

                        {/* Compliance Notes on Final Page */}
                        {pg.isLast && dataset.notes.length > 0 && (
                          <div className="mt-3 rounded border border-slate-200 bg-slate-50 px-3 py-2 text-[9px] text-slate-600">
                            <p className="font-bold uppercase tracking-wider text-slate-800">
                              Compliance Notes &amp; Legend:
                            </p>
                            <ul className="mt-1 list-disc space-y-0.5 pl-4">
                              {dataset.notes.map((n, i) => (
                                <li key={i}>{n}</li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Footer on EVERY A4 sheet */}
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50 px-5 py-2 font-mono text-[9px] text-slate-500">
                      <span>
                        CivitasRoll Pakistan · Revision 2026-R4 · Digest:{" "}
                        <strong className="text-slate-700">{dataset.verificationDigest}</strong>
                      </span>
                      <span className="uppercase tracking-wider text-slate-400">
                        Use PDF or Excel Output for Official Printing
                      </span>
                      <span className="font-bold text-slate-900">
                        Page {pg.pageNum} of {totalPages}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Screen-print fallback notice if user triggers browser menu File -> Print */}
      <div className="screen-print-blocked-notice hidden rounded-xl border-2 border-slate-900 p-8 text-center">
        <p className="font-display text-lg font-extrabold text-slate-950">
          Browser Screen Print Disabled — Official Electoral Commission Policy
        </p>
        <p className="mt-2 text-sm text-slate-700">
          Please use the <strong>Open A4 PDF (Print)</strong>, <strong>Download PDF (.pdf)</strong>,
          or <strong>Download Excel (.xlsx)</strong> button on CivitasRoll Reports Center to print
          exact ISO A4 Portrait / Landscape reports with repeating headers, Printed by, Print time,
          and Page Number of Total Pages.
        </p>
      </div>

      <ExcelImportModal
        open={uploadEntity !== null}
        onClose={() => setUploadEntity(null)}
        onImported={loadScreenView}
        entity={uploadEntity ?? "voters"}
      />
    </AppShell>
  );
}

export default function ReportsPage() {
  return (
    <Suspense
      fallback={
        <AppShell title="Official Reports Center">
          <div className="h-[600px] animate-pulse rounded-2xl bg-white" />
        </AppShell>
      }
    >
      <ReportsCenterContent />
    </Suspense>
  );
}

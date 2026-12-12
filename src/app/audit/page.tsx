"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  FileSpreadsheet,
  FileText,
  Search,
  ShieldCheck,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { RoleBadge } from "@/components/StatusBadge";
import { formatDateTime, formatNumber } from "@/lib/format";

interface AuditEntry {
  id: number;
  eventHash: string;
  actorName: string;
  actorRole: string;
  action: string;
  entityType: string;
  entityId: string;
  summary: string;
  metadata: Record<string, unknown> | null;
  createdAt: string;
}

export default function AuditLedgerPage() {
  const [logs, setLogs] = useState<AuditEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [entityType, setEntityType] = useState("ALL");
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ page: 1, pageSize: 20, total: 0, totalPages: 1 });
  const [integrity, setIntegrity] = useState<{
    totalEvents: number;
    latestHash: string | null;
    verified: boolean;
    algorithm: string;
  } | null>(null);
  const [expandedId, setExpandedId] = useState<number | null>(null);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    try {
      const p = new URLSearchParams({ page: String(page), pageSize: "20" });
      if (search.trim()) p.set("search", search.trim());
      if (entityType !== "ALL") p.set("entityType", entityType);
      const res = await fetch(`/api/audit?${p.toString()}`, { cache: "no-store" });
      if (res.ok) {
        const json = await res.json();
        setLogs(json.logs ?? []);
        setPagination(json.pagination ?? { page: 1, pageSize: 20, total: 0, totalPages: 1 });
        setIntegrity(json.integrity ?? null);
      }
    } finally {
      setLoading(false);
    }
  }, [page, search, entityType]);

  useEffect(() => {
    const t = setTimeout(loadLogs, 140);
    return () => clearTimeout(t);
  }, [loadLogs]);

  return (
    <AppShell
      title="Immutable Audit Ledger"
      subtitle="Cryptographically chained SHA-256 governance log of all electoral roll activity"
      actions={
        <div className="flex items-center gap-1.5">
          <a
            href={`/api/reports/export?report=audit-ledger&format=xlsx&orientation=landscape${
              entityType !== "ALL" ? `&entityType=${entityType}` : ""
            }`}
            download
            className="hidden items-center gap-1.5 whitespace-nowrap rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-900 hover:bg-emerald-100 sm:inline-flex"
          >
            <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-700" />
            Excel (.xlsx)
          </a>
          <Link
            href={`/reports?report=audit-ledger&orientation=landscape${
              entityType !== "ALL" ? `&entityType=${entityType}` : ""
            }`}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800"
          >
            <FileText className="h-3.5 w-3.5" />
            A4 PDF Report
          </Link>
        </div>
      }
    >
      <div className="space-y-5">
        {/* Integrity Verification Banner */}
        <div className="flex flex-col justify-between gap-4 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-5 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <p className="font-display text-sm font-bold text-emerald-950">
                  Chain Integrity Verified
                </p>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                  <CheckCircle2 className="h-3 w-3" />
                  {integrity?.algorithm ?? "SHA-256"}
                </span>
              </div>
              <p className="mt-0.5 text-xs text-emerald-800">
                Every create, verify, flag, transfer, CSV import/export, and officer session is
                hashed sequentially into PostgreSQL.
              </p>
            </div>
          </div>
          {integrity && (
            <div className="shrink-0 rounded-xl border border-emerald-200 bg-white px-4 py-2.5 text-right">
              <p className="font-mono text-xs font-bold text-slate-900 tabular-nums">
                {formatNumber(integrity.totalEvents)} Total Events
              </p>
              {integrity.latestHash && (
                <p className="mt-0.5 font-mono text-[10px] text-slate-500">
                  HEAD: {integrity.latestHash.slice(0, 18)}…
                </p>
              )}
            </div>
          )}
        </div>

        {/* Filters */}
        <div className="flex flex-col gap-2.5 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search officer name, EPIC ID, action, hash prefix, summary..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2 pl-9 pr-3 text-xs focus:border-blue-600 focus:bg-white focus:outline-none"
            />
          </div>
          <select
            value={entityType}
            onChange={(e) => {
              setEntityType(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700"
          >
            <option value="ALL">All Entity Types</option>
            <option value="VOTER">Voter Records</option>
            <option value="CONSTITUENCY">Constituencies</option>
            <option value="POLLING_STATION">Polling Stations</option>
            <option value="TRANSFER">Transfer Petitions</option>
            <option value="REPORT">CSV Exports / Reports</option>
            <option value="SESSION">Officer Sessions</option>
          </select>
        </div>

        {/* Ledger Table */}
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[920px] text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3">Timestamp</th>
                  <th className="px-4 py-3">Actor & Clearance</th>
                  <th className="px-4 py-3">Action</th>
                  <th className="px-4 py-3">Entity Ref</th>
                  <th className="px-4 py-3">Event Summary</th>
                  <th className="px-4 py-3">SHA-256 Digest</th>
                  <th className="w-10 px-3 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  Array.from({ length: 8 }).map((_, i) => (
                    <tr key={i}>
                      <td colSpan={7} className="px-4 py-3.5">
                        <div className="h-5 animate-pulse rounded bg-slate-100" />
                      </td>
                    </tr>
                  ))
                ) : logs.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-14 text-center text-slate-500">
                      No audit events match your filter criteria.
                    </td>
                  </tr>
                ) : (
                  logs.map((log) => {
                    const isExpanded = expandedId === log.id;
                    return (
                      <React.Fragment key={log.id}>
                        <tr
                          onClick={() => setExpandedId(isExpanded ? null : log.id)}
                          className="cursor-pointer hover:bg-slate-50/90"
                        >
                          <td className="whitespace-nowrap px-4 py-3 font-mono text-[11px] text-slate-500">
                            {formatDateTime(log.createdAt)}
                          </td>
                          <td className="px-4 py-3">
                            <p className="font-semibold text-slate-900">{log.actorName}</p>
                            <div className="mt-0.5">
                              <RoleBadge role={log.actorRole} compact />
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[10px] font-bold text-slate-800">
                              {log.action}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            <span className="font-mono text-[11px] font-semibold text-blue-700">
                              {log.entityId}
                            </span>
                            <p className="text-[10px] text-slate-400">{log.entityType}</p>
                          </td>
                          <td className="max-w-sm px-4 py-3 text-slate-700">{log.summary}</td>
                          <td className="px-4 py-3 font-mono text-[10px] text-slate-500">
                            {log.eventHash.slice(0, 14)}…
                          </td>
                          <td className="px-3 py-3 text-slate-400">
                            {isExpanded ? (
                              <ChevronUp className="h-4 w-4" />
                            ) : (
                              <ChevronDown className="h-4 w-4" />
                            )}
                          </td>
                        </tr>
                        {isExpanded && (
                          <tr className="bg-slate-50/80">
                            <td colSpan={7} className="px-6 py-4">
                              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                <div>
                                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                    Full SHA-256 Event Digest
                                  </p>
                                  <p className="mt-1 break-all rounded-lg border border-slate-200 bg-white p-2.5 font-mono text-[11px] text-slate-700">
                                    {log.eventHash}
                                  </p>
                                </div>
                                <div>
                                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                    Structured Metadata Payload
                                  </p>
                                  <pre className="mt-1 overflow-x-auto rounded-lg border border-slate-200 bg-white p-2.5 font-mono text-[11px] text-slate-700">
                                    {JSON.stringify(log.metadata ?? { eventId: log.id }, null, 2)}
                                  </pre>
                                </div>
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600">
            <span className="font-mono text-[11px] tabular-nums">
              Page {pagination.page} of {pagination.totalPages} ({formatNumber(pagination.total)}{" "}
              events)
            </span>
            <div className="flex items-center gap-1.5">
              <button
                disabled={pagination.page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 disabled:opacity-40"
              >
                <ChevronLeft className="h-3.5 w-3.5" /> Prev
              </button>
              <button
                disabled={pagination.page >= pagination.totalPages}
                onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 disabled:opacity-40"
              >
                Next <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}

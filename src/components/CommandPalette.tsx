"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  ArrowRightLeft,
  BarChart3,
  BookOpen,
  Building2,
  FileSpreadsheet,
  Landmark,
  LayoutDashboard,
  Search,
  ShieldCheck,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import { VoterStatusBadge } from "./StatusBadge";

interface SearchResult {
  constituencies: Array<{
    id: number;
    code: string;
    name: string;
    stateOrRegion: string;
    tier: string;
  }>;
  voters: Array<{
    id: number;
    epicNumber: string;
    cnicNumber?: string;
    fullName: string;
    status: string;
    constituencyId: number;
    photoUrl?: string | null;
  }>;
  stations: Array<{
    id: number;
    stationCode: string;
    name: string;
    wardNumber: string;
    constituencyId: number;
  }>;
}

const QUICK_ROUTES = [
  { label: "Executive Command Center", href: "/", icon: LayoutDashboard, hint: "Dashboard" },
  { label: "Electoral Constituencies", href: "/constituencies", icon: Landmark, hint: "Districts" },
  { label: "Master Voter Directory", href: "/voters", icon: Users, hint: "Registry" },
  { label: "Polling Stations & Booths", href: "/polling-stations", icon: Building2, hint: "Capacity" },
  { label: "Transfer Request Queue", href: "/transfers", icon: ArrowRightLeft, hint: "Relocations" },
  { label: "Official Reports Center (A4 PDF / Excel)", href: "/reports", icon: FileSpreadsheet, hint: "Print Engine" },
  { label: "Demographic Intelligence", href: "/analytics", icon: BarChart3, hint: "Charts" },
  { label: "Public Roll Lookup Portal", href: "/lookup", icon: UserCheck, hint: "Citizen View" },
  { label: "Immutable Audit Ledger", href: "/audit", icon: ShieldCheck, hint: "Compliance" },
  { label: "Docs & Manuals (Install / Tech / User)", href: "/docs", icon: BookOpen, hint: "Guides" },
];

export function CommandPalette({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<SearchResult>({
    constituencies: [],
    voters: [],
    stations: [],
  });

  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => {
      setQuery("");
      inputRef.current?.focus();
    }, 30);
    return () => clearTimeout(t);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(query)}`, {
          signal: controller.signal,
        });
        if (res.ok) {
          setResults(await res.json());
        }
      } catch {
        // aborted
      } finally {
        setLoading(false);
      }
    }, 150);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const navigate = (href: string) => {
    onClose();
    router.push(href);
  };

  const filteredRoutes = query.trim()
    ? QUICK_ROUTES.filter(
        (r) =>
          r.label.toLowerCase().includes(query.toLowerCase()) ||
          r.hint.toLowerCase().includes(query.toLowerCase())
      )
    : QUICK_ROUTES.slice(0, 5);

  const hasMatches =
    results.voters.length > 0 ||
    results.constituencies.length > 0 ||
    results.stations.length > 0 ||
    filteredRoutes.length > 0;

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-start justify-center bg-slate-950/45 px-4 pt-[12vh] backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl shadow-slate-950/25"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-slate-200 px-4 py-3.5">
          <Search className="h-4.5 w-4.5 shrink-0 text-slate-400" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search voters by name or EPIC ID, constituencies, polling stations..."
            className="flex-1 bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
          />
          {loading && (
            <span className="text-[11px] font-medium text-slate-400">Searching...</span>
          )}
          <button
            onClick={onClose}
            className="rounded-md border border-slate-200 px-1.5 py-0.5 text-[11px] font-medium text-slate-500 hover:bg-slate-50"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="max-h-[60vh] overflow-y-auto p-2.5">
          {!hasMatches && !loading && (
            <div className="py-10 text-center text-sm text-slate-500">
              No electoral records matching &ldquo;{query}&rdquo;.
            </div>
          )}

          {results.voters.length > 0 && (
            <div className="mb-3">
              <p className="px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Registered Voters
              </p>
              <div className="space-y-0.5">
                {results.voters.map((v) => (
                  <button
                    key={v.id}
                    onClick={() => navigate(`/voters?inspect=${v.id}`)}
                    className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left transition-colors hover:bg-slate-100"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-blue-50 text-xs font-bold text-blue-700">
                        {v.photoUrl ? (
                          <img src={v.photoUrl} alt={v.fullName} className="h-full w-full object-cover" />
                        ) : (
                          v.fullName
                            .split(" ")
                            .slice(0, 2)
                            .map((p) => p[0])
                            .join("")
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-slate-900">{v.fullName}</p>
                        <p className="font-mono text-xs text-slate-500">
                          {v.cnicNumber ?? v.epicNumber}
                        </p>
                      </div>
                    </div>
                    <VoterStatusBadge status={v.status} />
                  </button>
                ))}
              </div>
            </div>
          )}

          {results.constituencies.length > 0 && (
            <div className="mb-3">
              <p className="px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Constituencies
              </p>
              <div className="space-y-0.5">
                {results.constituencies.map((c) => (
                  <button
                    key={c.id}
                    onClick={() => navigate(`/constituencies/${c.id}`)}
                    className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left transition-colors hover:bg-slate-100"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-xs font-semibold text-slate-700">
                        {c.code}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-slate-900">{c.name}</p>
                        <p className="text-xs text-slate-500">{c.stateOrRegion}</p>
                      </div>
                    </div>
                    <ArrowRight className="h-4 w-4 text-slate-400" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {results.stations.length > 0 && (
            <div className="mb-3">
              <p className="px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Polling Stations
              </p>
              <div className="space-y-0.5">
                {results.stations.map((s) => (
                  <button
                    key={s.id}
                    onClick={() => navigate(`/constituencies/${s.constituencyId}?tab=stations`)}
                    className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left transition-colors hover:bg-slate-100"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="rounded-md bg-indigo-50 px-2 py-0.5 font-mono text-xs font-medium text-indigo-700">
                        {s.stationCode}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-slate-900">{s.name}</p>
                        <p className="text-xs text-slate-500">{s.wardNumber}</p>
                      </div>
                    </div>
                    <ArrowRight className="h-4 w-4 text-slate-400" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {filteredRoutes.length > 0 && (
            <div>
              <p className="px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Quick Navigation
              </p>
              <div className="space-y-0.5">
                {filteredRoutes.map((r) => {
                  const Icon = r.icon;
                  return (
                    <button
                      key={r.href}
                      onClick={() => navigate(r.href)}
                      className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left transition-colors hover:bg-slate-100"
                    >
                      <div className="flex items-center gap-2.5">
                        <Icon className="h-4 w-4 text-slate-500" />
                        <span className="text-sm font-medium text-slate-800">{r.label}</span>
                      </div>
                      <span className="text-xs text-slate-400">{r.hint}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50 px-4 py-2 text-[11px] text-slate-500">
          <span>CivitasRoll Unified Search Index</span>
          <span className="font-mono">ESC to close</span>
        </div>
      </div>
    </div>
  );
}

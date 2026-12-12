"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  ArrowRightLeft,
  Check,
  CheckCircle2,
  FileSpreadsheet,
  FileText,
  Plus,
  Upload,
  X,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { ExcelImportModal } from "@/components/ExcelImportModal";
import { TransferStatusBadge } from "@/components/StatusBadge";
import { useApp } from "@/components/ToastProvider";
import { formatDateTime } from "@/lib/format";

interface TransferItem {
  id: number;
  referenceCode: string;
  voterId: number;
  voterName: string;
  voterEpic: string;
  fromConstituencyId: number;
  fromCode: string;
  fromName: string;
  toConstituencyId: number;
  toCode: string;
  toName: string;
  toStationCode: string | null;
  toStationName: string | null;
  reason: string;
  proofDocumentRef: string;
  status: string;
  requestedBy: string;
  reviewedBy: string | null;
  reviewNotes: string | null;
  createdAt: string;
  reviewedAt: string | null;
}

interface SimpleVoter {
  id: number;
  epicNumber: string;
  fullName: string;
  constituencyId: number;
  constituencyCode: string;
}

interface SimpleConst {
  id: number;
  code: string;
  name: string;
}

export default function TransfersPage() {
  const { toast, openAuthModal, setPendingTransferCount } = useApp();
  const [statusTab, setStatusTab] = useState("ALL");
  const [transfers, setTransfers] = useState<TransferItem[]>([]);
  const [counts, setCounts] = useState({ ALL: 0, PENDING: 0, APPROVED: 0, REJECTED: 0 });
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);

  // Create & Excel upload modals
  const [createOpen, setCreateOpen] = useState(false);
  const [excelImportOpen, setExcelImportOpen] = useState(false);
  const [votersList, setVotersList] = useState<SimpleVoter[]>([]);
  const [constituencies, setConstituencies] = useState<SimpleConst[]>([]);
  const [voterId, setVoterId] = useState<number>(0);
  const [toConstId, setToConstId] = useState<number>(0);
  const [reason, setReason] = useState("");
  const [proofRef, setProofRef] = useState("DOC-LEASE-2026-771");
  const [submitting, setSubmitting] = useState(false);

  const loadTransfers = useCallback(async () => {
    setLoading(true);
    try {
      const p = statusTab !== "ALL" ? `?status=${statusTab}` : "";
      const res = await fetch(`/api/transfers${p}`, { cache: "no-store" });
      if (!res.ok) throw new Error("Failed");
      const json = await res.json();
      setTransfers(json.transfers ?? []);
      if (json.counts) {
        setCounts(json.counts);
        setPendingTransferCount(json.counts.PENDING ?? 0);
      }
    } catch {
      toast("Failed to load transfer queue", { tone: "error" });
    } finally {
      setLoading(false);
    }
  }, [statusTab, setPendingTransferCount, toast]);

  useEffect(() => {
    const t = setTimeout(loadTransfers, 0);
    return () => clearTimeout(t);
  }, [loadTransfers]);

  useEffect(() => {
    if (!createOpen) return;
    Promise.all([
      fetch("/api/voters?pageSize=60&sortBy=fullName&sortDir=asc").then((r) => r.json()),
      fetch("/api/constituencies").then((r) => r.json()),
    ])
      .then(([vd, cd]) => {
        const vl: SimpleVoter[] = vd.voters ?? [];
        const cl: SimpleConst[] = cd.constituencies ?? [];
        setVotersList(vl);
        setConstituencies(cl);
        if (vl[0]) {
          setVoterId(vl[0].id);
          const other = cl.find((c) => c.id !== vl[0].constituencyId);
          if (other) setToConstId(other.id);
        }
      })
      .catch(() => {});
  }, [createOpen]);

  const handleDecision = async (item: TransferItem, decision: "APPROVED" | "REJECTED") => {
    const notes =
      decision === "REJECTED"
        ? window.prompt("Optional rejection reason for audit log:", "Incomplete residency proof.") ??
          undefined
        : "Domicile evidence verified. Transactional relocation executed.";
    setBusyId(item.id);
    try {
      const res = await fetch(`/api/transfers/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ decision, reviewNotes: notes }),
      });
      const json = await res.json();
      if (res.status === 401) {
        openAuthModal();
        return;
      }
      if (!res.ok) throw new Error(json.error || "Review failed");
      toast(
        decision === "APPROVED"
          ? `Approved ${item.referenceCode}`
          : `Rejected ${item.referenceCode}`,
        {
          description:
            decision === "APPROVED"
              ? `${item.voterName} moved atomically from ${item.fromCode} to ${item.toCode}.`
              : "Elector remains on original constituency roll.",
          tone: decision === "APPROVED" ? "success" : "info",
        }
      );
      loadTransfers();
    } catch (err) {
      toast("Action denied", {
        description: err instanceof Error ? err.message : "Error",
        tone: "error",
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleCreate = async (e: React.SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/transfers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          voterId: Number(voterId),
          toConstituencyId: Number(toConstId),
          reason,
          proofDocumentRef: proofRef,
        }),
      });
      const json = await res.json();
      if (res.status === 401) {
        openAuthModal();
        return;
      }
      if (!res.ok) throw new Error(json.error || "Unable to create petition");
      toast("Transfer petition filed", {
        description: `Reference ${json.transfer.referenceCode} queued for approval.`,
      });
      setCreateOpen(false);
      setReason("");
      loadTransfers();
    } catch (err) {
      toast("Petition failed", {
        description: err instanceof Error ? err.message : "Error",
        tone: "error",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const selectedVoter = votersList.find((v) => v.id === Number(voterId));

  return (
    <AppShell
      title="Constituency Transfer Queue"
      subtitle="Form-8 inter-constituency relocation petitions with transactional roll reassignment"
      actions={
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setExcelImportOpen(true)}
            className="hidden items-center gap-1.5 whitespace-nowrap rounded-xl border border-emerald-300 bg-emerald-50 px-2.5 py-2 text-xs font-semibold text-emerald-900 hover:bg-emerald-100 sm:inline-flex"
            title="Upload Form-21 vote transfer petitions (.xlsx)"
          >
            <Upload className="h-3.5 w-3.5 text-emerald-700" />
            <span className="hidden lg:inline">Upload Excel</span>
          </button>
          <a
            href={`/api/reports/export?report=transfer-petitions&format=xlsx&orientation=landscape${
              statusTab !== "ALL" ? `&transferStatus=${statusTab}` : ""
            }`}
            download
            className="hidden items-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 sm:inline-flex"
          >
            <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-700" />
            <span className="hidden md:inline">Excel</span>
          </a>
          <Link
            href={`/reports?report=transfer-petitions&orientation=landscape${
              statusTab !== "ALL" ? `&transferStatus=${statusTab}` : ""
            }`}
            className="hidden items-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 md:inline-flex"
          >
            <FileText className="h-3.5 w-3.5 text-blue-700" /> A4 Report
          </Link>
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800"
          >
            <Plus className="h-3.5 w-3.5" /> File Transfer
          </button>
        </div>
      }
    >
      <div className="space-y-5">
        {/* Status Tabs */}
        <div className="flex flex-wrap items-center gap-2">
          {[
            { key: "ALL", label: "All Petitions", count: counts.ALL },
            { key: "PENDING", label: "Pending Review", count: counts.PENDING },
            { key: "APPROVED", label: "Approved & Relocated", count: counts.APPROVED },
            { key: "REJECTED", label: "Rejected", count: counts.REJECTED },
          ].map((t) => {
            const active = statusTab === t.key;
            return (
              <button
                key={t.key}
                onClick={() => setStatusTab(t.key)}
                className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-all ${
                  active
                    ? "border-slate-900 bg-slate-900 text-white"
                    : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                {t.label}
                <span
                  className={`rounded-md px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums ${
                    active ? "bg-white/20 text-white" : "bg-slate-100 text-slate-600"
                  }`}
                >
                  {t.count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Petitions Cards */}
        {loading ? (
          <div className="space-y-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-32 animate-pulse rounded-2xl bg-white" />
            ))}
          </div>
        ) : transfers.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white py-16 text-center">
            <CheckCircle2 className="mx-auto h-7 w-7 text-emerald-500" />
            <p className="mt-2 text-sm font-semibold text-slate-800">No petitions in this queue</p>
            <p className="mt-0.5 text-xs text-slate-500">
              File a Form-8 petition to relocate an elector between constituencies.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {transfers.map((tr) => (
              <div
                key={tr.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs transition-all hover:border-slate-300"
              >
                <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs font-bold text-slate-800">
                        {tr.referenceCode}
                      </span>
                      <TransferStatusBadge status={tr.status} />
                      <span className="inline-flex items-center gap-1 font-mono text-[11px] text-slate-400">
                        <FileText className="h-3 w-3" /> {tr.proofDocumentRef}
                      </span>
                    </div>

                    <div className="mt-2.5 flex flex-wrap items-center gap-2">
                      <Link
                        href={`/voters?inspect=${tr.voterId}`}
                        className="font-display text-base font-bold text-slate-950 hover:text-blue-700"
                      >
                        {tr.voterName}
                      </Link>
                      <span className="font-mono text-xs text-slate-500">({tr.voterEpic})</span>
                    </div>

                    {/* Visual Transfer Route */}
                    <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-slate-100 bg-slate-50 px-3.5 py-2.5 text-xs">
                      <Link
                        href={`/constituencies/${tr.fromConstituencyId}`}
                        className="font-semibold text-slate-700 hover:text-blue-700"
                      >
                        <span className="font-mono font-bold text-slate-900">{tr.fromCode}</span>{" "}
                        {tr.fromName}
                      </Link>
                      <ArrowRight className="h-4 w-4 shrink-0 text-blue-600" />
                      <Link
                        href={`/constituencies/${tr.toConstituencyId}`}
                        className="font-semibold text-blue-800 hover:underline"
                      >
                        <span className="font-mono font-bold">{tr.toCode}</span> {tr.toName}
                      </Link>
                      {tr.toStationCode && (
                        <span className="ml-auto font-mono text-[10px] text-slate-500">
                          Booth: {tr.toStationCode}
                        </span>
                      )}
                    </div>

                    <p className="mt-2.5 text-xs leading-relaxed text-slate-600">
                      <strong className="text-slate-800">Reason:</strong> {tr.reason}
                    </p>
                    <p className="mt-1.5 text-[11px] text-slate-400">
                      Filed by {tr.requestedBy} · {formatDateTime(tr.createdAt)}
                      {tr.reviewedBy &&
                        ` · Reviewed by ${tr.reviewedBy} on ${formatDateTime(tr.reviewedAt)}`}
                    </p>
                    {tr.reviewNotes && (
                      <p className="mt-1 text-[11px] italic text-slate-500">
                        Decision Note: &ldquo;{tr.reviewNotes}&rdquo;
                      </p>
                    )}
                  </div>

                  {tr.status === "PENDING" && (
                    <div className="flex shrink-0 items-center gap-2 border-t border-slate-100 pt-3 lg:border-none lg:pt-0">
                      <button
                        disabled={busyId === tr.id}
                        onClick={() => handleDecision(tr, "REJECTED")}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-white px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                      >
                        <X className="h-3.5 w-3.5" /> Reject
                      </button>
                      <button
                        disabled={busyId === tr.id}
                        onClick={() => handleDecision(tr, "APPROVED")}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-emerald-700 disabled:opacity-50"
                      >
                        <Check className="h-3.5 w-3.5" />
                        {busyId === tr.id ? "Relocating..." : "Approve & Relocate"}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <ExcelImportModal
        open={excelImportOpen}
        onClose={() => setExcelImportOpen(false)}
        onImported={loadTransfers}
        entity="transfers"
      />

      {/* Create Petition Modal */}
      {createOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs"
          onClick={() => setCreateOpen(false)}
        >
          <div
            className="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-6 py-4">
              <div className="flex items-center gap-2.5">
                <ArrowRightLeft className="h-4.5 w-4.5 text-blue-700" />
                <h2 className="font-display text-base font-bold text-slate-950">
                  File Constituency Transfer (Form-8)
                </h2>
              </div>
              <button
                onClick={() => setCreateOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="space-y-4 px-6 py-5">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Select Registered Voter *
                </label>
                <select
                  required
                  value={voterId}
                  onChange={(e) => {
                    const id = Number(e.target.value);
                    setVoterId(id);
                    const found = votersList.find((v) => v.id === id);
                    if (found && found.constituencyId === toConstId) {
                      const other = constituencies.find((c) => c.id !== found.constituencyId);
                      if (other) setToConstId(other.id);
                    }
                  }}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                >
                  {votersList.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.fullName} — {v.epicNumber} (Current: {v.constituencyCode})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Destination Constituency *
                </label>
                <select
                  required
                  value={toConstId}
                  onChange={(e) => setToConstId(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                >
                  {constituencies
                    .filter((c) => !selectedVoter || c.id !== selectedVoter.constituencyId)
                    .map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.code} — {c.name}
                      </option>
                    ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Supporting Residency Document Ref *
                </label>
                <input
                  required
                  value={proofRef}
                  onChange={(e) => setProofRef(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-sm focus:border-blue-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Relocation Reason *
                </label>
                <textarea
                  required
                  rows={3}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Permanent household relocation verified via municipal utility bill..."
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                />
              </div>
              <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-xl bg-blue-700 px-5 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
                >
                  {submitting ? "Submitting..." : "Submit Petition"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
}

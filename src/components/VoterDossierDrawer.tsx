"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Accessibility,
  ArrowRightLeft,
  Briefcase,
  Building2,
  Calendar,
  CheckCircle2,
  CreditCard,
  Edit3,
  Fingerprint,
  Flag,
  Globe2,
  GraduationCap,
  History,
  Home,
  Mail,
  MapPin,
  Phone,
  Plus,
  Receipt,
  ScanFace,
  Shield,
  ShieldCheck,
  Skull,
  Trash2,
  User,
  Users,
  X,
} from "lucide-react";
import {
  BiometricStatusBadge,
  NadraStatusBadge,
  TransferStatusBadge,
  VoterStatusBadge,
} from "./StatusBadge";
import { DigitalVoterCard } from "./DigitalVoterCard";
import { BiometricScannerPanel } from "./BiometricScannerPanel";
import {
  CATEGORY_LABELS,
  DISABILITY_LABELS,
  EDUCATION_LABELS,
  GENDER_LABELS,
  RELATION_LABELS,
  computeTenureLabel,
  formatCnicInput,
  formatDate,
  formatDateTime,
  isCnicExpired,
} from "@/lib/format";
import { useApp } from "./ToastProvider";
import type { ConstituencyOption, EditableVoter, StationOption } from "./VoterFormModal";

interface DossierVoter extends EditableVoter {
  id: number;
  age: number;
  serialNumber: number;
  nadraVerifiedAt?: string | null;
  constituencyCode: string;
  constituencyName: string;
  stateOrRegion: string;
  constituencyTier: string;
  returningOfficer: string;
  stationCode: string | null;
  stationName: string | null;
  wardNumber: string | null;
  stationAddress: string | null;
  stationAccessible: boolean;
  createdAt: string;
  updatedAt: string;
}

interface FamilyMemberItem {
  id: number;
  linkedVoterId: number | null;
  frcNumber: string | null;
  fullName: string;
  cnicNumber: string;
  relation: string;
  dateOfBirth: string | null;
  age: number | null;
  gender: string;
  isVoter: boolean;
  isDeceased: boolean;
  hasDisability: boolean;
  residencyStatus: string;
  abroadLocation: string | null;
  mobileNumber: string | null;
}

interface LinkedHouseholdVoter {
  id: number;
  fullName: string;
  cnicNumber: string;
  epicNumber: string;
  age: number;
  gender: string;
  status: string;
  constituencyCode: string;
  photoUrl: string | null;
}

interface AuditItem {
  id: number;
  eventHash: string;
  actorName: string;
  actorRole: string;
  action: string;
  summary: string;
  createdAt: string;
}

interface TransferItem {
  id: number;
  referenceCode: string;
  fromCode: string;
  toCode: string;
  toName: string;
  reason: string;
  status: string;
  createdAt: string;
}

interface NadraCheckDetail {
  verified: boolean;
  status: string;
  trackingId: string;
  gatewayMode: string;
  provinceName: string;
  checks: Array<{ key: string; label: string; passed: boolean; detail: string }>;
  remarks: string;
}

export function VoterDossierDrawer({
  voterId,
  onClose,
  onMutated,
  onEdit,
  onSwitchVoter,
  constituencies,
  stations,
}: {
  voterId: number | null;
  onClose: () => void;
  onMutated: () => void;
  onEdit: (voter: EditableVoter) => void;
  onSwitchVoter?: (id: number) => void;
  constituencies: ConstituencyOption[];
  stations: StationOption[];
}) {
  const { toast, openAuthModal } = useApp();
  const [loading, setLoading] = useState(false);
  const [tab, setTab] = useState<
    "details" | "biometrics" | "family" | "card" | "transfer" | "history"
  >("details");
  const [voter, setVoter] = useState<DossierVoter | null>(null);
  const [familyMembers, setFamilyMembers] = useState<FamilyMemberItem[]>([]);
  const [householdVoters, setHouseholdVoters] = useState<LinkedHouseholdVoter[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditItem[]>([]);
  const [transfers, setTransfers] = useState<TransferItem[]>([]);
  const [busy, setBusy] = useState(false);
  const [verifyingNadra, setVerifyingNadra] = useState(false);
  const [nadraResult, setNadraResult] = useState<NadraCheckDetail | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Mark Deceased mini-panel
  const [deceasedFormOpen, setDeceasedFormOpen] = useState(false);
  const [dodInput, setDodInput] = useState(new Date().toISOString().slice(0, 10));
  const [deathCertInput, setDeathCertInput] = useState("");

  // Add Family Member form
  const [addFamOpen, setAddFamOpen] = useState(false);
  const [famName, setFamName] = useState("");
  const [famCnic, setFamCnic] = useState("");
  const [famRelation, setFamRelation] = useState("SPOUSE");
  const [famDob, setFamDob] = useState("1995-04-12");
  const [famGender, setFamGender] = useState("FEMALE");
  const [famIsVoter, setFamIsVoter] = useState(true);
  const [famDisability, setFamDisability] = useState(false);
  const [famDeceased, setFamDeceased] = useState(false);
  const [famResidency, setFamResidency] = useState<"IN_PAKISTAN" | "ABROAD">("IN_PAKISTAN");
  const [famAbroadLoc, setFamAbroadLoc] = useState("");
  const [famMobile, setFamMobile] = useState("");

  // Transfer form state
  const [toConstId, setToConstId] = useState<number>(0);
  const [toStationId, setToStationId] = useState<string>("");
  const [reason, setReason] = useState("");
  const [proofRef, setProofRef] = useState("");

  const fetchDossier = useCallback(
    async (idToLoad: number, silent = false) => {
      if (!silent) setLoading(true);
      try {
        const r = await fetch(`/api/voters/${idToLoad}`, { cache: "no-store" });
        if (!r.ok) throw new Error("Failed");
        const data = await r.json();
        setVoter(data.voter);
        setFamilyMembers(data.familyMembers ?? []);
        setHouseholdVoters(data.linkedHouseholdVoters ?? []);
        setAuditLogs(data.auditLogs ?? []);
        setTransfers(data.transfers ?? []);
        if (!silent) {
          const other = constituencies.find((c) => c.id !== data.voter.constituencyId);
          if (other) {
            setToConstId(other.id);
            const st = stations.find((s) => s.constituencyId === other.id);
            setToStationId(st ? String(st.id) : "");
          }
          setProofRef(`ECP-F21-2026-${Math.floor(100 + Math.random() * 899)}`);
          setDeathCertInput(`CRMS-DC-2026-${Math.floor(10000 + Math.random() * 89999)}`);
          setReason("");
        }
      } catch {
        toast("Could not load voter dossier", { tone: "error" });
        onClose();
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [constituencies, stations, toast, onClose]
  );

  useEffect(() => {
    const t = setTimeout(() => {
      if (!voterId) {
        setVoter(null);
        return;
      }
      setTab("details");
      setConfirmDelete(false);
      setDeceasedFormOpen(false);
      setAddFamOpen(false);
      setNadraResult(null);
      fetchDossier(voterId);
    }, 0);
    return () => clearTimeout(t);
  }, [voterId, fetchDossier]);

  if (!voterId) return null;

  const runNadraVerify = async () => {
    if (!voter) return;
    setVerifyingNadra(true);
    try {
      const res = await fetch(`/api/voters/${voter.id}/nadra-verify`, { method: "POST" });
      const data = await res.json();
      if (res.status === 401) {
        openAuthModal();
        return;
      }
      if (!res.ok) throw new Error(data.error || "NADRA verification failed");
      setNadraResult(data.result);
      toast(`NADRA Pakistan: ${data.result.status}`, {
        description: `Tracking ${data.result.trackingId} · ${data.result.provinceName}`,
        tone: data.result.verified ? "success" : "warning",
      });
      await fetchDossier(voter.id, true);
      onMutated();
    } catch (err) {
      toast("NADRA check denied", {
        description: err instanceof Error ? err.message : "Error",
        tone: "error",
      });
    } finally {
      setVerifyingNadra(false);
    }
  };

  const updateStatus = async (payload: Record<string, unknown>, label: string) => {
    if (!voter) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/voters/${voter.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (res.status === 401) {
        openAuthModal();
        return;
      }
      if (!res.ok) throw new Error(data.error || "Update failed");
      toast(label, { description: `${voter.fullName} (${voter.cnicNumber}) updated.` });
      setDeceasedFormOpen(false);
      await fetchDossier(voter.id, true);
      onMutated();
    } catch (err) {
      toast("Action denied", {
        description: err instanceof Error ? err.message : "Failed to update status",
        tone: "error",
      });
    } finally {
      setBusy(false);
    }
  };

  const handleAddFamilyMember = async (e: React.SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!voter) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/voters/${voter.id}/family`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: famName,
          cnicNumber: formatCnicInput(famCnic),
          relation: famRelation,
          dateOfBirth: famDob || null,
          gender: famGender,
          isVoter: famIsVoter,
          hasDisability: famDisability,
          isDeceased: famDeceased,
          residencyStatus: famResidency,
          abroadLocation: famResidency === "ABROAD" ? famAbroadLoc : null,
          mobileNumber: famMobile || null,
        }),
      });
      const json = await res.json();
      if (res.status === 401) {
        openAuthModal();
        return;
      }
      if (!res.ok) throw new Error(json.error || "Failed to link family member");
      toast("CNIC family member linked", {
        description: `${famName} added to FRC ${voter.cnicFamilyNumber}. Family/voter counts synced.`,
      });
      setFamName("");
      setFamCnic("");
      setFamMobile("");
      setFamAbroadLoc("");
      setAddFamOpen(false);
      await fetchDossier(voter.id, true);
      onMutated();
    } catch (err) {
      toast("Unable to add family member", {
        description: err instanceof Error ? err.message : "Error",
        tone: "error",
      });
    } finally {
      setBusy(false);
    }
  };

  const handleRemoveFamilyMember = async (memberId: number, name: string) => {
    if (!voter) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/voters/${voter.id}/family?memberId=${memberId}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (res.status === 401) {
        openAuthModal();
        return;
      }
      if (!res.ok) throw new Error(json.error || "Failed to remove");
      toast("Family member unlinked", { description: `${name} removed from FRC tree.`, tone: "info" });
      await fetchDossier(voter.id, true);
      onMutated();
    } catch (err) {
      toast("Action denied", {
        description: err instanceof Error ? err.message : "Error",
        tone: "error",
      });
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!voter) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/voters/${voter.id}`, { method: "DELETE" });
      const data = await res.json();
      if (res.status === 401) {
        openAuthModal();
        return;
      }
      if (!res.ok) throw new Error(data.error || "Delete failed");
      toast("Voter record deleted", {
        description: `${voter.fullName} (${voter.cnicNumber}) removed and logged to audit trail.`,
        tone: "info",
      });
      onMutated();
      onClose();
    } catch (err) {
      toast("Delete denied", {
        description: err instanceof Error ? err.message : "Failed to delete voter",
        tone: "error",
      });
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitTransfer = async (e: React.SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!voter || !toConstId) return;
    setBusy(true);
    try {
      const res = await fetch("/api/transfers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          voterId: voter.id,
          toConstituencyId: Number(toConstId),
          toPollingStationId: toStationId ? Number(toStationId) : null,
          reason,
          proofDocumentRef: proofRef,
        }),
      });
      const data = await res.json();
      if (res.status === 401) {
        openAuthModal();
        return;
      }
      if (!res.ok) throw new Error(data.error || "Transfer petition failed");
      toast("Vote transfer petition filed", {
        description: `Ref ${data.transfer.referenceCode} queued for Returning Officer approval.`,
      });
      onMutated();
      setTab("history");
      await fetchDossier(voter.id, true);
    } catch (err) {
      toast("Unable to file transfer", {
        description: err instanceof Error ? err.message : "Error",
        tone: "error",
      });
    } finally {
      setBusy(false);
    }
  };

  const targetStations = stations.filter((s) => s.constituencyId === Number(toConstId));
  const cnicExpired = voter ? isCnicExpired(voter.cnicExpiryDate, voter.cnicIsLifetime) : false;
  const initials = voter
    ? voter.fullName
        .split(" ")
        .slice(0, 2)
        .map((p) => p[0])
        .join("")
        .toUpperCase()
    : "";

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/45 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="flex h-full w-full max-w-2xl flex-col border-l border-slate-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top bar with Elector Portrait Picture */}
        <div className="no-print flex items-start justify-between gap-3 border-b border-slate-200 bg-slate-900 px-5 py-4 text-white">
          {voter ? (
            <div className="flex min-w-0 items-center gap-3.5">
              <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl border border-white/25 bg-slate-800 shadow-sm">
                {voter.photoUrl ? (
                  <img
                    src={voter.photoUrl}
                    alt={voter.fullName}
                    className={`h-full w-full object-cover ${voter.isDeceased ? "grayscale" : ""}`}
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center font-display text-lg font-extrabold text-slate-300">
                    {initials}
                  </div>
                )}
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="rounded bg-white/15 px-2 py-0.5 font-mono text-[11px] font-bold text-white ring-1 ring-white/20">
                    {voter.cnicNumber}
                  </span>
                  <VoterStatusBadge status={voter.status} />
                  <NadraStatusBadge status={voter.nadraStatus ?? "UNVERIFIED"} compact />
                </div>
                <h2 className="mt-1 font-display truncate text-lg font-bold text-white">
                  {voter.fullName}
                </h2>
                <p className="truncate text-xs text-slate-300">
                  {voter.constituencyCode} · {voter.constituencyName} ·{" "}
                  <span className="font-mono text-[11px] text-blue-200">{voter.epicNumber}</span>
                </p>
              </div>
            </div>
          ) : (
            <div className="h-16 w-64 animate-pulse rounded-xl bg-white/10" />
          )}
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
            aria-label="Close dossier"
          >
            <X className="h-4.5 w-4.5" />
          </button>
        </div>

        {/* 6 Navigation tabs */}
        <div className="no-print flex overflow-x-auto border-b border-slate-200 bg-white px-4">
          {[
            { id: "details", label: "Dossier", icon: User },
            { id: "biometrics", label: "Biometrics", icon: Fingerprint },
            {
              id: "family",
              label: `Family (${voter?.familyMembersCount ?? familyMembers.length + 1})`,
              icon: Users,
            },
            { id: "card", label: "e-CNIC Card", icon: CreditCard },
            { id: "transfer", label: "Move Vote", icon: ArrowRightLeft },
            { id: "history", label: "Audit", icon: History },
          ].map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                onClick={() => setTab(t.id as typeof tab)}
                className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap border-b-2 px-3 py-3 text-xs font-semibold transition-colors ${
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

        {/* Content */}
        <div className="flex-1 overflow-y-auto px-5 py-5 sm:px-6">
          {loading || !voter ? (
            <div className="space-y-3">
              <div className="h-24 animate-pulse rounded-xl bg-slate-100" />
              <div className="h-36 animate-pulse rounded-xl bg-slate-100" />
              <div className="h-28 animate-pulse rounded-xl bg-slate-100" />
            </div>
          ) : tab === "details" ? (
            <div className="space-y-4">
              {/* Deceased Alert Banner */}
              {(voter.isDeceased || voter.status === "DECEASED") && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-zinc-800 bg-zinc-900 px-4 py-3 text-xs text-zinc-100">
                  <div className="flex items-center gap-2.5">
                    <Skull className="h-4.5 w-4.5 text-rose-400" />
                    <div>
                      <p className="font-bold">Elector Recorded as Deceased (Died / وفات)</p>
                      <p className="text-[11px] text-zinc-400">
                        Date of Death: <strong className="font-mono text-zinc-200">{voter.dateOfDeath ?? "Not specified"}</strong>
                        {voter.deathCertificateNo && ` · Cert: ${voter.deathCertificateNo}`}
                      </p>
                    </div>
                  </div>
                  <button
                    disabled={busy}
                    onClick={() =>
                      updateStatus({ isDeceased: false, status: "PENDING" }, "Deceased status cleared")
                    }
                    className="rounded-lg border border-zinc-700 bg-zinc-800 px-2.5 py-1 text-[11px] font-semibold text-zinc-200 hover:bg-zinc-700"
                  >
                    Restore Active
                  </button>
                </div>
              )}

              {/* Vote Transferred Provenance Banner */}
              {voter.previousConstituencyCode && (
                <div className="flex items-center justify-between gap-2 rounded-xl border border-sky-200 bg-sky-50 px-4 py-2.5 text-xs text-sky-900">
                  <span className="inline-flex items-center gap-2 font-semibold">
                    <ArrowRightLeft className="h-4 w-4 text-sky-700" />
                    Vote Transferred: Moved from{" "}
                    <strong className="font-mono">{voter.previousConstituencyCode}</strong> →{" "}
                    <strong className="font-mono">{voter.constituencyCode}</strong>
                  </span>
                  {voter.transferredAt && (
                    <span className="font-mono text-[10px] text-sky-700">
                      {formatDate(voter.transferredAt)}
                    </span>
                  )}
                </div>
              )}

              {/* Quick Officer Actions */}
              <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
                {!voter.isDeceased && voter.status !== "VERIFIED" && (
                  <button
                    disabled={busy}
                    onClick={() => updateStatus({ status: "VERIFIED" }, "Voter verified")}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" /> Verify
                  </button>
                )}
                <button
                  disabled={verifyingNadra}
                  onClick={runNadraVerify}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                >
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-300" />
                  {verifyingNadra ? "Verifying..." : "Verify NADRA"}
                </button>
                {!voter.isDeceased && voter.status !== "FLAGGED" && (
                  <button
                    disabled={busy}
                    onClick={() => updateStatus({ status: "FLAGGED" }, "Voter flagged for review")}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                  >
                    <Flag className="h-3.5 w-3.5" /> Flag
                  </button>
                )}
                {!voter.isDeceased && (
                  <button
                    onClick={() => setDeceasedFormOpen((prev) => !prev)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-zinc-700 hover:bg-zinc-100"
                  >
                    <Skull className="h-3.5 w-3.5" /> Mark Died
                  </button>
                )}
                <button
                  onClick={() => onEdit(voter)}
                  className="ml-auto inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                >
                  <Edit3 className="h-3.5 w-3.5" /> Edit
                </button>
              </div>

              {/* Inline Mark Deceased Panel */}
              {deceasedFormOpen && !voter.isDeceased && (
                <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-4 text-xs">
                  <p className="font-bold text-rose-950">Record Death / Mark Voter Deceased</p>
                  <div className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-rose-900">
                        Date of Death
                      </label>
                      <input
                        type="date"
                        value={dodInput}
                        onChange={(e) => setDodInput(e.target.value)}
                        className="w-full rounded-lg border border-rose-200 bg-white px-2.5 py-1.5 text-xs"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-rose-900">
                        Death Certificate # (CRMS)
                      </label>
                      <input
                        value={deathCertInput}
                        onChange={(e) => setDeathCertInput(e.target.value)}
                        className="w-full rounded-lg border border-rose-200 bg-white px-2.5 py-1.5 font-mono text-xs"
                      />
                    </div>
                  </div>
                  <div className="mt-3 flex justify-end gap-2">
                    <button
                      onClick={() => setDeceasedFormOpen(false)}
                      className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-semibold text-slate-700"
                    >
                      Cancel
                    </button>
                    <button
                      disabled={busy}
                      onClick={() =>
                        updateStatus(
                          {
                            isDeceased: true,
                            status: "DECEASED",
                            dateOfDeath: dodInput,
                            deathCertificateNo: deathCertInput,
                          },
                          "Marked Deceased (Died)"
                        )
                      }
                      className="rounded-lg bg-zinc-900 px-3.5 py-1.5 font-semibold text-white hover:bg-zinc-800"
                    >
                      Confirm Record Death
                    </button>
                  </div>
                </div>
              )}

              {/* CNIC, NADRA & Biometric Summary Card */}
              <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/25 p-4 text-xs">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-900">
                    <ShieldCheck className="h-3.5 w-3.5 text-emerald-700" />
                    CNIC, NADRA Pakistan & Biometrics
                  </p>
                  <NadraStatusBadge status={voter.nadraStatus ?? "UNVERIFIED"} />
                </div>

                <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  <div>
                    <dt className="text-[10px] font-semibold uppercase text-slate-500">
                      CNIC Number
                    </dt>
                    <dd className="mt-0.5 font-mono text-xs font-extrabold text-slate-950">
                      {voter.cnicNumber}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[10px] font-semibold uppercase text-slate-500">
                      Issue Date
                    </dt>
                    <dd className="mt-0.5 font-mono font-semibold text-slate-800">
                      {voter.cnicIssueDate}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[10px] font-semibold uppercase text-slate-500">
                      Expiry Date
                    </dt>
                    <dd
                      className={`mt-0.5 font-mono font-semibold ${
                        cnicExpired ? "text-rose-700" : "text-emerald-700"
                      }`}
                    >
                      {voter.cnicIsLifetime ? "LIFETIME" : voter.cnicExpiryDate}
                      {cnicExpired && " (EXPIRED)"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[10px] font-semibold uppercase text-slate-500">
                      NADRA Ref
                    </dt>
                    <dd className="mt-0.5 truncate font-mono text-[10.5px] text-slate-700">
                      {voter.nadraTrackingId || "Not run yet"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[10px] font-semibold uppercase text-slate-500">
                      Face Recognition
                    </dt>
                    <dd className="mt-0.5 flex items-center gap-1">
                      <ScanFace className="h-3.5 w-3.5 text-blue-600" />
                      <BiometricStatusBadge status={voter.faceBiometricStatus ?? "NOT_ENROLLED"} />
                      {voter.faceMatchScore && (
                        <span className="font-mono text-[10px] text-slate-500">
                          {voter.faceMatchScore}%
                        </span>
                      )}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[10px] font-semibold uppercase text-slate-500">
                      Thumb Print
                    </dt>
                    <dd className="mt-0.5 flex items-center gap-1">
                      <Fingerprint className="h-3.5 w-3.5 text-emerald-600" />
                      <BiometricStatusBadge status={voter.thumbBiometricStatus ?? "NOT_ENROLLED"} />
                      {voter.thumbMatchScore && (
                        <span className="font-mono text-[10px] text-slate-500">
                          {voter.thumbMatchScore}%
                        </span>
                      )}
                    </dd>
                  </div>
                </dl>

                {voter.nadraRemarks && (
                  <p className="mt-2.5 border-t border-emerald-200/60 pt-2 text-[11px] text-slate-600">
                    {voter.nadraRemarks}
                  </p>
                )}

                {nadraResult && (
                  <div className="mt-2.5 space-y-1 rounded-lg border border-emerald-200 bg-white p-2.5 text-[11px]">
                    <p className="font-bold text-slate-800">
                      Latest NADRA Verisys Receipt ({nadraResult.gatewayMode})
                    </p>
                    {nadraResult.checks.map((ck) => (
                      <div key={ck.key} className="flex items-start gap-1.5">
                        <span className={ck.passed ? "text-emerald-600" : "text-rose-600"}>
                          {ck.passed ? "✓" : "✗"}
                        </span>
                        <span className="text-slate-600">
                          <strong>{ck.label}:</strong> {ck.detail}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                <button
                  onClick={() => setTab("biometrics")}
                  className="mt-2.5 text-[11px] font-bold text-blue-700 hover:underline"
                >
                  Open Live Face & Thumb Biometric Scanner →
                </button>
              </div>

              {/* Personal, Membership Tenure, Family Count & معذوری + Residency */}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-xl border border-slate-200 bg-white p-3">
                  <p className="flex items-center gap-1 text-[10px] font-semibold text-slate-500">
                    <Calendar className="h-3 w-3 text-blue-600" /> Member From
                  </p>
                  <p className="mt-1 font-mono text-xs font-bold text-slate-900">
                    {voter.memberFromDate || "—"}
                  </p>
                  <p className="text-[10px] text-slate-400">
                    {computeTenureLabel(voter.memberFromDate)}
                  </p>
                </div>
                <button
                  onClick={() => setTab("family")}
                  className="rounded-xl border border-slate-200 bg-white p-3 text-left hover:border-blue-300"
                >
                  <p className="flex items-center gap-1 text-[10px] font-semibold text-slate-500">
                    <Users className="h-3 w-3 text-indigo-600" /> Family / Voters
                  </p>
                  <p className="mt-1 font-display text-sm font-extrabold text-slate-900 tabular-nums">
                    {voter.familyMembersCount ?? 1}{" "}
                    <span className="text-[11px] font-semibold text-blue-700">
                      ({voter.voterMembersCount ?? 1} voters)
                    </span>
                  </p>
                  <p className="truncate font-mono text-[9.5px] text-slate-400">
                    {voter.cnicFamilyNumber}
                  </p>
                </button>
                <div className="rounded-xl border border-slate-200 bg-white p-3">
                  <p className="flex items-center gap-1 text-[10px] font-semibold text-slate-500">
                    <Globe2 className="h-3 w-3 text-emerald-600" /> Location
                  </p>
                  <p className="mt-1 text-xs font-bold text-slate-900">
                    {voter.residencyStatus === "ABROAD" ? "Abroad" : "In Pakistan"}
                  </p>
                  <p className="truncate text-[10px] text-slate-500">
                    {voter.residencyStatus === "ABROAD"
                      ? `${voter.abroadCity ?? ""}, ${voter.abroadCountry ?? ""}`
                      : voter.stateOrRegion}
                  </p>
                </div>
                <div
                  className={`rounded-xl border p-3 ${
                    voter.hasDisability
                      ? "border-violet-200 bg-violet-50/60"
                      : "border-slate-200 bg-white"
                  }`}
                >
                  <p className="flex items-center gap-1 text-[10px] font-semibold text-slate-500">
                    <Accessibility className="h-3 w-3 text-violet-600" />
                    <span className="font-urdu" dir="rtl">
                      معذوری
                    </span>
                  </p>
                  <p className="mt-1 text-xs font-bold text-slate-900">
                    {voter.hasDisability ? "Yes (Special)" : "None"}
                  </p>
                  <p className="truncate text-[10px] text-violet-700">
                    {voter.hasDisability
                      ? DISABILITY_LABELS[voter.disabilityType ?? "PHYSICAL_MOBILITY"]?.en
                      : "No accommodation"}
                  </p>
                </div>
              </div>

              {/* Disability Details if present */}
              {voter.hasDisability && (
                <div className="rounded-xl border border-violet-200 bg-violet-50/50 p-3.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-violet-950">
                      Disability /{" "}
                      <span className="font-urdu" dir="rtl">
                        معذوری تفصیلات
                      </span>
                    </span>
                    <span className="font-mono text-[10px] font-semibold text-violet-800">
                      {voter.disabilityCertificateNo || "Special Voter"}
                    </span>
                  </div>
                  <p className="mt-1 text-violet-900">
                    Type: <strong>{DISABILITY_LABELS[voter.disabilityType ?? "PHYSICAL_MOBILITY"]?.en}</strong>{" "}
                    (
                    <span className="font-urdu" dir="rtl">
                      {DISABILITY_LABELS[voter.disabilityType ?? "PHYSICAL_MOBILITY"]?.ur}
                    </span>
                    )
                  </p>
                  {voter.disabilityNotes && (
                    <p className="mt-0.5 text-[11px] text-violet-800/90">{voter.disabilityNotes}</p>
                  )}
                </div>
              )}

              {/* Structured Permanent & Current Addresses with Street # & House # */}
              <div className="rounded-xl border border-slate-200 p-4 text-xs">
                <p className="mb-3 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  <Home className="h-3.5 w-3.5 text-blue-600" />
                  Addresses (Street # & House #)
                </p>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="rounded-lg border border-slate-100 bg-slate-50/80 p-3">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      Permanent Address
                    </p>
                    <p className="mt-1 font-mono text-[11px] font-bold text-slate-900">
                      House # {voter.houseNumber || "—"} · Street # {voter.streetNumber || "—"}
                    </p>
                    <p className="mt-1 leading-relaxed text-slate-700">
                      {voter.permanentAddress || voter.address}
                    </p>
                    <p className="mt-1 font-mono text-[10px] text-slate-400">
                      Postal: {voter.postalCode}
                      {voter.sectorOrBlock ? ` · ${voter.sectorOrBlock}` : ""}
                    </p>
                  </div>
                  <div className="rounded-lg border border-slate-100 bg-slate-50/80 p-3">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-blue-700">
                      Current Address
                    </p>
                    <p className="mt-1 font-mono text-[11px] font-bold text-slate-900">
                      House # {voter.currentHouseNumber || voter.houseNumber || "—"} · Street #{" "}
                      {voter.currentStreetNumber || voter.streetNumber || "—"}
                    </p>
                    <p className="mt-1 leading-relaxed text-slate-700">
                      {voter.currentAddress || voter.address}
                    </p>
                    {voter.residencyStatus === "ABROAD" && (
                      <p className="mt-1 inline-flex items-center gap-1 font-semibold text-indigo-700">
                        <Globe2 className="h-3 w-3" /> {voter.abroadCity}, {voter.abroadCountry}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {/* Education, Business Name, Occupation & NTN */}
              <div className="rounded-xl border border-slate-200 p-4 text-xs">
                <p className="mb-3 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  <Briefcase className="h-3.5 w-3.5 text-slate-600" />
                  Education, Business & Tax (NTN)
                </p>
                <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="flex items-start gap-2">
                    <GraduationCap className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
                    <div>
                      <dt className="text-[10px] uppercase text-slate-400">Education</dt>
                      <dd className="font-semibold text-slate-900">
                        {EDUCATION_LABELS[voter.educationLevel ?? "BACHELORS"] ??
                          voter.educationLevel}
                      </dd>
                      {voter.educationDetail && (
                        <dd className="text-[11px] text-slate-500">{voter.educationDetail}</dd>
                      )}
                    </div>
                  </div>
                  <div className="flex items-start gap-2">
                    <Briefcase className="mt-0.5 h-4 w-4 shrink-0 text-slate-600" />
                    <div>
                      <dt className="text-[10px] uppercase text-slate-400">
                        Business Name / Occupation
                      </dt>
                      <dd className="font-semibold text-slate-900">
                        {voter.businessName || "Not declared"}
                      </dd>
                      {voter.occupation && (
                        <dd className="text-[11px] text-slate-500">{voter.occupation}</dd>
                      )}
                    </div>
                  </div>
                  <div className="flex items-start gap-2 sm:col-span-2">
                    <Receipt className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    <div>
                      <dt className="text-[10px] uppercase text-slate-400">
                        FBR National Tax Number (NTN)
                      </dt>
                      <dd className="flex items-center gap-2 font-mono font-bold text-slate-900">
                        {voter.ntnNumber || "Not registered"}
                        {voter.ntnNumber && (
                          <span
                            className={`rounded px-1.5 py-0.5 font-sans text-[10px] font-semibold ${
                              voter.isTaxFiler
                                ? "bg-emerald-50 text-emerald-700"
                                : "bg-slate-100 text-slate-600"
                            }`}
                          >
                            {voter.isTaxFiler ? "Active ATL Filer" : "Non-Filer"}
                          </span>
                        )}
                      </dd>
                    </div>
                  </div>
                </dl>
              </div>

              {/* Personal & Contact */}
              <div className="rounded-xl border border-slate-200 p-4 text-xs">
                <p className="mb-3 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Identity & Contact
                </p>
                <dl className="grid grid-cols-2 gap-3">
                  <div>
                    <dt className="text-slate-500">Father / Guardian</dt>
                    <dd className="mt-0.5 font-semibold text-slate-900">{voter.guardianName}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">DOB & Age</dt>
                    <dd className="mt-0.5 font-mono font-semibold text-slate-900 tabular-nums">
                      {voter.dateOfBirth} ({voter.age} yrs)
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Gender</dt>
                    <dd className="mt-0.5 font-semibold text-slate-900">
                      {GENDER_LABELS[voter.gender] ?? voter.gender}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Elector Category</dt>
                    <dd className="mt-0.5 font-semibold text-slate-900">
                      {CATEGORY_LABELS[voter.voterCategory] ?? voter.voterCategory}
                    </dd>
                  </div>
                  <div className="col-span-2 flex flex-wrap items-center gap-4 border-t border-slate-100 pt-2.5">
                    <span className="inline-flex items-center gap-1.5 font-mono font-semibold text-slate-900">
                      <Phone className="h-3.5 w-3.5 text-slate-400" /> {voter.phone}
                    </span>
                    {voter.email && (
                      <span className="inline-flex items-center gap-1.5 text-slate-700">
                        <Mail className="h-3.5 w-3.5 text-slate-400" /> {voter.email}
                      </span>
                    )}
                  </div>
                </dl>
              </div>

              {/* Constituency & Polling Station */}
              <div className="rounded-xl border border-slate-200 p-4 text-xs">
                <div className="mb-2 flex items-center justify-between">
                  <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    <MapPin className="h-3.5 w-3.5 text-blue-600" /> Constituency & Booth
                  </p>
                  <Link
                    href={`/constituencies/${voter.constituencyId}`}
                    className="font-semibold text-blue-700 hover:underline"
                  >
                    Open District →
                  </Link>
                </div>
                <p className="font-semibold text-slate-900">
                  {voter.constituencyCode} — {voter.constituencyName} ({voter.stateOrRegion})
                </p>
                <p className="mt-0.5 text-slate-500">
                  Returning Officer: {voter.returningOfficer} · {voter.partNumber} / Serial #
                  {String(voter.serialNumber).padStart(4, "0")}
                </p>
                {voter.stationCode && (
                  <div className="mt-2.5 flex items-start gap-2 rounded-lg bg-slate-50 p-2.5">
                    <Building2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-500" />
                    <div>
                      <p className="font-semibold text-slate-800">
                        {voter.stationCode} — {voter.stationName}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {voter.wardNumber} · {voter.stationAddress}
                        {voter.stationAccessible ? " · Wheelchair Accessible" : ""}
                      </p>
                    </div>
                  </div>
                )}
              </div>

              {/* Delete danger zone */}
              <div className="rounded-xl border border-rose-200/70 bg-rose-50/40 p-3.5">
                {!confirmDelete ? (
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-semibold text-rose-900">Remove Voter Record</p>
                      <p className="text-[11px] text-rose-700/80">
                        For deceased electors, use &ldquo;Mark Died&rdquo; above to preserve audit history.
                      </p>
                    </div>
                    <button
                      onClick={() => setConfirmDelete(true)}
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Delete
                    </button>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-bold text-rose-900">
                      Permanently delete CNIC {voter.cnicNumber}?
                    </p>
                    <div className="flex gap-2">
                      <button
                        onClick={() => setConfirmDelete(false)}
                        className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700"
                      >
                        Cancel
                      </button>
                      <button
                        disabled={busy}
                        onClick={handleDelete}
                        className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700"
                      >
                        Confirm Delete
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          ) : tab === "biometrics" ? (
            <BiometricScannerPanel
              voterId={voter.id}
              fullName={voter.fullName}
              cnicNumber={voter.cnicNumber}
              photoUrl={voter.photoUrl}
              faceBiometricStatus={voter.faceBiometricStatus ?? "NOT_ENROLLED"}
              faceMatchScore={voter.faceMatchScore}
              faceTemplateHash={voter.faceTemplateHash}
              faceCaptureUrl={voter.faceCaptureUrl}
              thumbBiometricStatus={voter.thumbBiometricStatus ?? "NOT_ENROLLED"}
              thumbMatchScore={voter.thumbMatchScore}
              thumbFingerType={voter.thumbFingerType}
              thumbTemplateHash={voter.thumbTemplateHash}
              biometricVerifiedAt={voter.biometricVerifiedAt}
              onUpdated={async () => {
                await fetchDossier(voter.id, true);
                onMutated();
              }}
            />
          ) : tab === "family" ? (
            <div className="space-y-4">
              {/* FRC Summary Header */}
              <div className="grid grid-cols-3 gap-2.5">
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-center">
                  <p className="text-[10px] font-semibold uppercase text-slate-500">
                    Total Family Members
                  </p>
                  <p className="mt-0.5 font-display text-2xl font-extrabold text-slate-950 tabular-nums">
                    {voter.familyMembersCount ?? familyMembers.length + 1}
                  </p>
                </div>
                <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-3 text-center">
                  <p className="text-[10px] font-semibold uppercase text-blue-700">
                    Voter Members
                  </p>
                  <p className="mt-0.5 font-display text-2xl font-extrabold text-blue-800 tabular-nums">
                    {voter.voterMembersCount ?? 1}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-center">
                  <p className="text-[10px] font-semibold uppercase text-slate-500">NADRA FRC #</p>
                  <p className="mt-1.5 truncate font-mono text-xs font-bold text-slate-900">
                    {voter.cnicFamilyNumber}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between">
                <p className="text-xs font-bold text-slate-800">
                  Linked CNIC / B-Form Family Members ({familyMembers.length})
                </p>
                <button
                  onClick={() => setAddFamOpen((p) => !p)}
                  className="inline-flex items-center gap-1 rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Member
                </button>
              </div>

              {addFamOpen && (
                <form
                  onSubmit={handleAddFamilyMember}
                  className="space-y-3 rounded-2xl border border-blue-200 bg-blue-50/40 p-4 text-xs"
                >
                  <p className="font-bold text-slate-900">Link New CNIC / B-Form Family Member</p>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <input
                      required
                      value={famName}
                      onChange={(e) => setFamName(e.target.value)}
                      placeholder="Full Name *"
                      className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
                    />
                    <input
                      required
                      value={famCnic}
                      onChange={(e) => setFamCnic(formatCnicInput(e.target.value))}
                      placeholder="CNIC / B-Form (XXXXX-XXXXXXX-X) *"
                      className="rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-xs"
                    />
                    <select
                      value={famRelation}
                      onChange={(e) => setFamRelation(e.target.value)}
                      className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
                    >
                      {Object.entries(RELATION_LABELS).map(([k, lbl]) => (
                        <option key={k} value={k}>
                          {lbl}
                        </option>
                      ))}
                    </select>
                    <select
                      value={famGender}
                      onChange={(e) => setFamGender(e.target.value)}
                      className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
                    >
                      <option value="FEMALE">Female</option>
                      <option value="MALE">Male</option>
                      <option value="NON_BINARY">Other</option>
                    </select>
                    <input
                      type="date"
                      value={famDob}
                      onChange={(e) => setFamDob(e.target.value)}
                      className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
                    />
                    <input
                      value={famMobile}
                      onChange={(e) => setFamMobile(e.target.value)}
                      placeholder="Mobile # (optional)"
                      className="rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-xs"
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-4 pt-1">
                    <label className="inline-flex items-center gap-1.5 font-medium text-slate-700">
                      <input
                        type="checkbox"
                        checked={famIsVoter}
                        onChange={(e) => setFamIsVoter(e.target.checked)}
                      />
                      Registered Voter
                    </label>
                    <label className="inline-flex items-center gap-1.5 font-medium text-violet-800">
                      <input
                        type="checkbox"
                        checked={famDisability}
                        onChange={(e) => setFamDisability(e.target.checked)}
                      />
                      <span className="font-urdu">معذوری</span> (Disability)
                    </label>
                    <label className="inline-flex items-center gap-1.5 font-medium text-rose-800">
                      <input
                        type="checkbox"
                        checked={famDeceased}
                        onChange={(e) => setFamDeceased(e.target.checked)}
                      />
                      Deceased
                    </label>
                    <label className="inline-flex items-center gap-1.5 font-medium text-indigo-800">
                      <input
                        type="checkbox"
                        checked={famResidency === "ABROAD"}
                        onChange={(e) =>
                          setFamResidency(e.target.checked ? "ABROAD" : "IN_PAKISTAN")
                        }
                      />
                      Abroad
                    </label>
                  </div>
                  {famResidency === "ABROAD" && (
                    <input
                      value={famAbroadLoc}
                      onChange={(e) => setFamAbroadLoc(e.target.value)}
                      placeholder="Abroad City, Country (e.g. Dubai, UAE)"
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
                    />
                  )}
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setAddFamOpen(false)}
                      className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-semibold text-slate-700"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={busy}
                      className="rounded-lg bg-blue-700 px-4 py-1.5 font-semibold text-white hover:bg-blue-800"
                    >
                      {busy ? "Linking..." : "Save Family Member"}
                    </button>
                  </div>
                </form>
              )}

              {/* Primary Self Card */}
              <div className="flex items-center justify-between rounded-xl border border-blue-200 bg-blue-50/40 px-3.5 py-2.5 text-xs">
                <div>
                  <span className="rounded bg-blue-700 px-1.5 py-0.5 text-[9px] font-bold uppercase text-white">
                    PRIMARY / SELF
                  </span>
                  <span className="ml-2 font-bold text-slate-900">{voter.fullName}</span>
                  <p className="mt-0.5 font-mono text-[11px] text-slate-600">
                    {voter.cnicNumber} · {voter.age} yrs · {GENDER_LABELS[voter.gender]}
                  </p>
                </div>
                <VoterStatusBadge status={voter.status} />
              </div>

              {/* Family member cards */}
              <div className="space-y-2">
                {familyMembers.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">
                    No individual FRC family members linked yet. Click &ldquo;Add Member&rdquo; above.
                  </p>
                ) : (
                  familyMembers.map((m) => (
                    <div
                      key={m.id}
                      className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3.5 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-700">
                            {m.relation}
                          </span>
                          <span className="font-bold text-slate-900">{m.fullName}</span>
                          {m.isVoter && !m.isDeceased && (
                            <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 ring-1 ring-emerald-200">
                              Voter ✓
                            </span>
                          )}
                          {!m.isVoter && !m.isDeceased && (
                            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-500">
                              {(m.age ?? 0) < 18 ? "Minor (B-Form)" : "Non-Voter"}
                            </span>
                          )}
                          {m.isDeceased && (
                            <span className="rounded-full bg-zinc-900 px-2 py-0.5 text-[10px] font-semibold text-zinc-100">
                              Deceased
                            </span>
                          )}
                          {m.hasDisability && (
                            <span className="font-urdu rounded-full bg-violet-50 px-2 py-0.5 text-[10px] font-semibold text-violet-700 ring-1 ring-violet-200">
                              معذوری
                            </span>
                          )}
                          {m.residencyStatus === "ABROAD" && (
                            <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-700">
                              Abroad{m.abroadLocation ? `: ${m.abroadLocation}` : ""}
                            </span>
                          )}
                        </div>
                        <p className="mt-1 font-mono text-[11px] text-slate-600">
                          {m.cnicNumber}
                          {m.age !== null && ` · ${m.age} yrs`}
                          {m.mobileNumber && ` · ${m.mobileNumber}`}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        {m.linkedVoterId && onSwitchVoter && (
                          <button
                            onClick={() => onSwitchVoter(m.linkedVoterId!)}
                            className="rounded-lg border border-blue-200 bg-blue-50 px-2 py-1 text-[10px] font-semibold text-blue-700"
                          >
                            Open
                          </button>
                        )}
                        <button
                          disabled={busy}
                          onClick={() => handleRemoveFamilyMember(m.id, m.fullName)}
                          className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                          title="Unlink member"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>

              {/* Other registered voters sharing same FRC / Household */}
              {householdVoters.length > 0 && (
                <div className="border-t border-slate-100 pt-3">
                  <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Co-Registered Voters Sharing Same FRC / Household
                  </p>
                  <div className="space-y-1.5">
                    {householdVoters.map((hv) => (
                      <button
                        key={hv.id}
                        onClick={() => onSwitchVoter?.(hv.id)}
                        className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-left text-xs hover:border-blue-300 hover:bg-blue-50/40"
                      >
                        <div>
                          <p className="font-semibold text-slate-900">{hv.fullName}</p>
                          <p className="font-mono text-[10.5px] text-slate-500">
                            {hv.cnicNumber} · {hv.constituencyCode} · {hv.age} yrs
                          </p>
                        </div>
                        <VoterStatusBadge status={hv.status} />
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : tab === "card" ? (
            <div className="space-y-4">
              <p className="no-print text-xs leading-relaxed text-slate-600">
                Official printable smart voter slip generated directly from the verified Pakistan
                CNIC & constituency roll.
              </p>
              <DigitalVoterCard voter={voter} />
            </div>
          ) : tab === "transfer" ? (
            <form onSubmit={handleSubmitTransfer} className="space-y-4">
              <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-3.5 text-xs text-blue-900">
                <p className="font-semibold">
                  Move Voter to New Constituency (Vote Transferred · ECP Form-21)
                </p>
                <p className="mt-1 text-blue-800/90">
                  Current Seat: <strong className="font-mono">{voter.constituencyCode}</strong> —{" "}
                  {voter.constituencyName}. Once approved in the Transfer Queue, this voter&apos;s
                  seat moves atomically and records provenance (
                  <code>Moved from {voter.constituencyCode}</code>).
                </p>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  New Destination Constituency *
                </label>
                <select
                  required
                  value={toConstId}
                  onChange={(e) => {
                    const id = Number(e.target.value);
                    setToConstId(id);
                    const st = stations.find((s) => s.constituencyId === id);
                    setToStationId(st ? String(st.id) : "");
                  }}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                >
                  {constituencies
                    .filter((c) => c.id !== voter.constituencyId)
                    .map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.code} — {c.name}
                      </option>
                    ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Proposed Polling Station
                </label>
                <select
                  value={toStationId}
                  onChange={(e) => setToStationId(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                >
                  <option value="">Auto-assign primary station</option>
                  {targetStations.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.stationCode} — {s.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  ECP Form-21 / NADRA Address Proof Ref *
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
                  Relocation Justification *
                </label>
                <textarea
                  required
                  rows={3}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Permanent or current CNIC address changed to new constituency..."
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={busy || Boolean(voter.isDeceased)}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
              >
                <ArrowRightLeft className="h-3.5 w-3.5" />
                {voter.isDeceased
                  ? "Cannot transfer deceased elector"
                  : busy
                  ? "Filing Petition..."
                  : "Submit Vote Transfer Petition"}
              </button>
            </form>
          ) : (
            <div className="space-y-5">
              {transfers.length > 0 && (
                <div>
                  <p className="mb-2.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Vote Transfer Petitions ({transfers.length})
                  </p>
                  <div className="space-y-2">
                    {transfers.map((tr) => (
                      <div
                        key={tr.id}
                        className="rounded-xl border border-slate-200 bg-slate-50/60 p-3 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono font-bold text-slate-800">
                            {tr.referenceCode}
                          </span>
                          <TransferStatusBadge status={tr.status} />
                        </div>
                        <p className="mt-1 font-medium text-slate-800">
                          {tr.fromCode} → {tr.toCode} ({tr.toName})
                        </p>
                        <p className="mt-0.5 text-slate-600">{tr.reason}</p>
                        <p className="mt-1 font-mono text-[10px] text-slate-400">
                          {formatDateTime(tr.createdAt)}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <p className="mb-2.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Cryptographic SHA-256 Audit History
                </p>
                {auditLogs.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">
                    No direct mutation records yet for {voter.cnicNumber}.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {auditLogs.map((log) => (
                      <div key={log.id} className="rounded-xl border border-slate-200 p-3 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1 font-mono text-[11px] font-bold text-blue-700">
                            <Shield className="h-3 w-3" />
                            {log.action}
                          </span>
                          <span className="text-[10px] text-slate-400">
                            {formatDateTime(log.createdAt)}
                          </span>
                        </div>
                        <p className="mt-1 text-slate-700">{log.summary}</p>
                        <p className="mt-1.5 font-mono text-[10px] text-slate-400">
                          By {log.actorName} · SHA-256: {log.eventHash.slice(0, 14)}…
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

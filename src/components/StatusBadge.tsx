"use client";

import {
  BIOMETRIC_STATUS_META,
  CONSTITUENCY_STATUS_META,
  NADRA_STATUS_META,
  ROLE_LABELS,
  STATION_STATUS_META,
  VOTER_STATUS_META,
  cn,
} from "@/lib/format";

export function VoterStatusBadge({ status, className }: { status: string; className?: string }) {
  const m = VOTER_STATUS_META[status] ?? VOTER_STATUS_META.INACTIVE;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-medium",
        m.bg,
        m.text,
        m.border,
        className
      )}
    >
      <span className={cn("h-1.5 w-1.5 rounded-full", m.dot)} />
      {m.label}
    </span>
  );
}

export function NadraStatusBadge({
  status,
  compact = false,
  className,
}: {
  status: string;
  compact?: boolean;
  className?: string;
}) {
  const m = NADRA_STATUS_META[status] ?? NADRA_STATUS_META.UNVERIFIED;
  const short: Record<string, string> = {
    VERIFIED: "NADRA ✓",
    PENDING: "Pending",
    EXPIRED: "Expired",
    MISMATCH: "Mismatch",
    UNVERIFIED: "Unverified",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center whitespace-nowrap rounded-md border px-2 py-0.5 text-[10px] font-bold tracking-tight",
        m.bg,
        m.text,
        m.border,
        className
      )}
    >
      {compact ? short[status] ?? status : m.label}
    </span>
  );
}

export function BiometricStatusBadge({
  status,
  labelPrefix,
}: {
  status: string;
  labelPrefix?: string;
}) {
  const m = BIOMETRIC_STATUS_META[status] ?? BIOMETRIC_STATUS_META.NOT_ENROLLED;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 whitespace-nowrap rounded-md border px-2 py-0.5 text-[10px] font-semibold",
        m.bg,
        m.text,
        m.border
      )}
    >
      {labelPrefix ? `${labelPrefix}: ` : ""}
      {m.label}
    </span>
  );
}

export function ConstituencyStatusBadge({
  status,
  className,
}: {
  status: string;
  className?: string;
}) {
  const m = CONSTITUENCY_STATUS_META[status] ?? CONSTITUENCY_STATUS_META.ACTIVE;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-medium",
        m.bg,
        m.text,
        m.border,
        className
      )}
    >
      <span className={cn("h-1.5 w-1.5 rounded-full", m.dot)} />
      {m.label}
    </span>
  );
}

export function StationStatusBadge({
  status,
  className,
}: {
  status: string;
  className?: string;
}) {
  const m = STATION_STATUS_META[status] ?? STATION_STATUS_META.READY;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-medium",
        m.bg,
        m.text,
        m.border,
        className
      )}
    >
      <span className={cn("h-1.5 w-1.5 rounded-full", m.dot)} />
      {m.label}
    </span>
  );
}

export function TransferStatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    PENDING: "bg-amber-50 text-amber-800 border-amber-200",
    APPROVED: "bg-emerald-50 text-emerald-800 border-emerald-200",
    REJECTED: "bg-rose-50 text-rose-800 border-rose-200",
  };
  const dot: Record<string, string> = {
    PENDING: "bg-amber-500",
    APPROVED: "bg-emerald-500",
    REJECTED: "bg-rose-500",
  };
  const labels: Record<string, string> = {
    PENDING: "Pending Review",
    APPROVED: "Vote Transferred",
    REJECTED: "Rejected",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-medium",
        styles[status] ?? styles.PENDING
      )}
    >
      <span className={cn("h-1.5 w-1.5 rounded-full", dot[status] ?? dot.PENDING)} />
      {labels[status] ?? status}
    </span>
  );
}

export function RoleBadge({ role, compact = false }: { role: string; compact?: boolean }) {
  const styles: Record<string, string> = {
    CHIEF_ADMIN: "bg-slate-900 text-white border-slate-800",
    DISTRICT_OFFICER: "bg-blue-50 text-blue-800 border-blue-200",
    AUDITOR: "bg-amber-50 text-amber-800 border-amber-200",
  };
  const shortLabel: Record<string, string> = {
    CHIEF_ADMIN: "Chief Admin",
    DISTRICT_OFFICER: "Officer",
    AUDITOR: "Auditor (Read-Only)",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center whitespace-nowrap rounded-md border px-2 py-0.5 text-[11px] font-semibold tracking-tight",
        styles[role] ?? "bg-slate-100 text-slate-700 border-slate-200"
      )}
    >
      {compact ? shortLabel[role] ?? role : ROLE_LABELS[role] ?? role}
    </span>
  );
}

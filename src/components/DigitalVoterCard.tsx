"use client";

import React from "react";
import {
  Accessibility,
  ArrowRightLeft,
  CheckCircle2,
  Download,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  Fingerprint,
  Globe2,
  ScanFace,
  ShieldCheck,
} from "lucide-react";
import {
  CATEGORY_LABELS,
  DISABILITY_LABELS,
  GENDER_LABELS,
  TIER_LABELS,
  isCnicExpired,
} from "@/lib/format";

export interface VoterCardData {
  id?: number;
  epicNumber: string;
  cnicNumber?: string;
  cnicIssueDate?: string;
  cnicExpiryDate?: string;
  cnicIsLifetime?: boolean;
  nadraStatus?: string;
  nadraVerified?: boolean;
  faceBiometricStatus?: string;
  thumbBiometricStatus?: string;
  photoUrl?: string | null;
  fullName: string;
  guardianName: string;
  dateOfBirth?: string;
  age: number;
  gender: string;
  status: string;
  isDeceased?: boolean;
  dateOfDeath?: string | null;
  hasDisability?: boolean;
  disabilityType?: string | null;
  residencyStatus?: string;
  abroadCountry?: string | null;
  abroadCity?: string | null;
  memberFromDate?: string;
  ntnNumber?: string | null;
  houseNumber?: string;
  streetNumber?: string;
  familyMembersCount?: number;
  voterMembersCount?: number;
  previousConstituencyCode?: string | null;
  voterCategory: string;
  partNumber: string;
  serialNumber: number;
  constituencyCode: string;
  constituencyName: string;
  stateOrRegion: string;
  constituencyTier?: string;
  stationCode?: string | null;
  stationName?: string | null;
  wardNumber?: string | null;
  stationAddress?: string | null;
  nationalIdLast4?: string;
  nationalIdMasked?: string;
  postalCode?: string;
}

function DeterministicQrMatrix({ seed }: { seed: string }) {
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const size = 11;
  const cells: Array<{ x: number; y: number }> = [];

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const tl = x <= 2 && y <= 2;
      const tr = x >= size - 3 && y <= 2;
      const bl = x <= 2 && y >= size - 3;
      if (tl || tr || bl) {
        const lx = tr ? x - (size - 3) : x;
        const ly = bl ? y - (size - 3) : y;
        const border = lx === 0 || lx === 2 || ly === 0 || ly === 2;
        const center = lx === 1 && ly === 1;
        if (border || center) cells.push({ x, y });
        continue;
      }
      hash ^= (x * 37 + y * 91) >>> 0;
      hash = Math.imul(hash, 16777619);
      if ((hash >>> 0) % 100 < 52) {
        cells.push({ x, y });
      }
    }
  }

  return (
    <svg
      viewBox={`0 0 ${size} ${size}`}
      className="h-16 w-16 rounded-md bg-white p-1 ring-1 ring-slate-200"
      aria-label={`Verification matrix for ${seed}`}
    >
      {cells.map((c, idx) => (
        <rect key={idx} x={c.x} y={c.y} width={0.92} height={0.92} rx={0.12} fill="#0F172A" />
      ))}
    </svg>
  );
}

export function DigitalVoterCard({
  voter,
  showPrintButton = true,
  privacyMasked = false,
}: {
  voter: VoterCardData;
  showPrintButton?: boolean;
  privacyMasked?: boolean;
}) {
  const [pdfOrientation, setPdfOrientation] = React.useState<"portrait" | "landscape">("portrait");
  const cardKey = voter.id ? String(voter.id) : encodeURIComponent(voter.epicNumber);
  const basePdfUrl = `/api/reports/voter-card/${cardKey}?orientation=${pdfOrientation}${
    privacyMasked ? "&masked=1" : ""
  }`;
  const initials = voter.fullName
    .split(" ")
    .slice(0, 2)
    .map((n) => n[0])
    .join("")
    .toUpperCase();

  const expired = isCnicExpired(voter.cnicExpiryDate, voter.cnicIsLifetime);
  const deceased = Boolean(voter.isDeceased || voter.status === "DECEASED");
  const displayCnic =
    voter.cnicNumber ?? voter.nationalIdMasked ?? `XXXX-XXXX-${voter.nationalIdLast4 ?? "0000"}`;

  return (
    <div className="space-y-3">
      <div className="print-card relative overflow-hidden rounded-2xl border border-slate-300 bg-white shadow-md shadow-slate-900/10">
        {/* Deceased Archival Stamp */}
        {deceased && (
          <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-slate-950/10">
            <div className="-rotate-12 rounded-xl border-4 border-rose-700/70 bg-white/85 px-6 py-2 text-center shadow-lg">
              <p className="font-display text-lg font-black uppercase tracking-[0.2em] text-rose-700">
                DECEASED · ARCHIVED
              </p>
              {voter.dateOfDeath && (
                <p className="font-mono text-[10px] font-bold text-rose-800">
                  Date of Death: {voter.dateOfDeath}
                </p>
              )}
            </div>
          </div>
        )}

        {/* Sovereign Navy & Emerald Pakistan Civic Top Header */}
        <div className="relative flex items-center justify-between bg-slate-900 px-5 py-3.5 text-white">
          <div
            className="pointer-events-none absolute inset-0 opacity-15"
            style={{
              backgroundImage:
                "repeating-linear-gradient(135deg, rgba(255,255,255,0.25) 0px, rgba(255,255,255,0.25) 1px, transparent 1px, transparent 10px)",
            }}
          />
          <div className="relative flex items-center gap-3">
            <img
              src="/images/constituency-crest.png"
              alt="Official Seal"
              className="h-9 w-9 rounded-full object-cover ring-2 ring-amber-300/60"
            />
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-emerald-300">
                Election Commission · NADRA Verisys Linked
              </p>
              <p className="font-display text-sm font-bold tracking-tight text-white">
                Official Smart Voter Identity Slip (e-CNIC Roll)
              </p>
            </div>
          </div>
          <div className="relative flex flex-col items-end gap-1">
            <span
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${
                deceased
                  ? "border-rose-400/50 bg-rose-500/20 text-rose-200"
                  : voter.nadraVerified || voter.nadraStatus === "VERIFIED"
                  ? "border-emerald-400/50 bg-emerald-500/20 text-emerald-200"
                  : "border-amber-400/50 bg-amber-500/20 text-amber-200"
              }`}
            >
              {voter.nadraVerified || voter.nadraStatus === "VERIFIED" ? (
                <CheckCircle2 className="h-3 w-3" />
              ) : (
                <ShieldCheck className="h-3 w-3" />
              )}
              {deceased
                ? "DECEASED"
                : voter.nadraVerified || voter.nadraStatus === "VERIFIED"
                ? "NADRA VERIFIED"
                : voter.status}
            </span>
          </div>
        </div>

        {/* Fine gold-emerald institutional accent rule */}
        <div className="h-1 w-full bg-gradient-to-r from-emerald-600 via-amber-400 to-blue-700" />

        {/* Body */}
        <div className="relative p-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
            {/* Portrait Photo / Monogram */}
            <div className="flex shrink-0 flex-row items-center gap-3 sm:flex-col">
              <div className="relative h-24 w-22 overflow-hidden rounded-xl border border-slate-300 bg-gradient-to-br from-slate-100 to-slate-200 shadow-inner">
                {voter.photoUrl ? (
                  <img
                    src={voter.photoUrl}
                    alt={voter.fullName}
                    className={`h-full w-full object-cover ${deceased ? "grayscale" : ""}`}
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center font-display text-2xl font-extrabold text-slate-600">
                    {initials}
                  </div>
                )}
              </div>
              <div className="sm:text-center">
                <p className="text-[9px] font-bold uppercase tracking-wider text-slate-400">
                  Vote Serial ID
                </p>
                <p className="font-mono text-[11px] font-bold tracking-tight text-slate-900">
                  {voter.epicNumber}
                </p>
              </div>
            </div>

            {/* Key details */}
            <div className="grid min-w-0 flex-1 grid-cols-2 gap-x-4 gap-y-2 text-xs">
              <div className="col-span-2">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Elector Legal Name
                </p>
                <p className="font-display text-base font-bold text-slate-950">{voter.fullName}</p>
                <p className="text-[11px] text-slate-500">S/O · D/O · W/O {voter.guardianName}</p>
              </div>

              <div className="col-span-2 sm:col-span-1">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  CNIC Number
                </p>
                <p className="font-mono text-xs font-extrabold tracking-tight text-slate-950">
                  {displayCnic}
                </p>
              </div>

              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Age / Gender
                </p>
                <p className="font-medium text-slate-800 tabular-nums">
                  {voter.age} yrs · {GENDER_LABELS[voter.gender] ?? voter.gender}
                </p>
              </div>

              {voter.cnicIssueDate && (
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    CNIC Issue / Expiry
                  </p>
                  <p className="font-mono text-[10.5px] font-semibold text-slate-800">
                    {voter.cnicIssueDate} →{" "}
                    <span className={expired ? "text-rose-700" : "text-emerald-700"}>
                      {voter.cnicIsLifetime || voter.cnicExpiryDate === "LIFETIME"
                        ? "LIFETIME"
                        : voter.cnicExpiryDate}
                    </span>
                  </p>
                </div>
              )}

              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Category / Member Since
                </p>
                <p className="text-[11px] font-medium text-slate-800">
                  {CATEGORY_LABELS[voter.voterCategory] ?? voter.voterCategory}
                  {voter.memberFromDate ? ` · ${voter.memberFromDate.slice(0, 4)}` : ""}
                </p>
              </div>
            </div>

            {/* QR */}
            <div className="hidden shrink-0 flex-col items-center gap-1 sm:flex">
              <DeterministicQrMatrix seed={`${displayCnic}-${voter.constituencyCode}`} />
              <span className="font-mono text-[9px] text-slate-400">NADRA-QR</span>
            </div>
          </div>

          {/* Micro Badges Row: Biometrics, Abroad, Disability (معذوری), Transfer, Family */}
          <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[10px] font-semibold">
            {voter.faceBiometricStatus === "VERIFIED" && (
              <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-emerald-800">
                <ScanFace className="h-3 w-3" /> Face Verified
              </span>
            )}
            {voter.thumbBiometricStatus === "VERIFIED" && (
              <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-emerald-800">
                <Fingerprint className="h-3 w-3" /> Thumb Verified
              </span>
            )}
            {voter.residencyStatus === "ABROAD" && (
              <span className="inline-flex items-center gap-1 rounded-md border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-indigo-800">
                <Globe2 className="h-3 w-3" /> Abroad: {voter.abroadCity}
                {voter.abroadCountry ? `, ${voter.abroadCountry}` : ""}
              </span>
            )}
            {voter.hasDisability && (
              <span className="inline-flex items-center gap-1 rounded-md border border-violet-200 bg-violet-50 px-2 py-0.5 text-violet-800">
                <Accessibility className="h-3 w-3" />
                <span className="font-urdu" dir="rtl">
                  معذوری
                </span>{" "}
                · {DISABILITY_LABELS[voter.disabilityType ?? "PHYSICAL_MOBILITY"]?.en}
              </span>
            )}
            {voter.previousConstituencyCode && (
              <span className="inline-flex items-center gap-1 rounded-md border border-sky-200 bg-sky-50 px-2 py-0.5 text-sky-800">
                <ArrowRightLeft className="h-3 w-3" /> Moved from {voter.previousConstituencyCode}
              </span>
            )}
            {voter.ntnNumber && (
              <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-slate-700">
                NTN: {voter.ntnNumber}
              </span>
            )}
          </div>

          {/* Constitutional & Polling Assignment strip */}
          <div className="mt-3.5 grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5 sm:grid-cols-2">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Assigned Constituency
              </p>
              <p className="mt-0.5 text-xs font-bold text-slate-900">
                <span className="font-mono text-blue-700">{voter.constituencyCode}</span> ·{" "}
                {voter.constituencyName}
              </p>
              <p className="text-[11px] text-slate-500">
                {voter.stateOrRegion}
                {voter.constituencyTier
                  ? ` · ${TIER_LABELS[voter.constituencyTier] ?? voter.constituencyTier}`
                  : ""}
              </p>
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Polling Station & Ward
              </p>
              <p className="mt-0.5 text-xs font-semibold text-slate-900">
                {voter.stationCode
                  ? `${voter.stationCode} — ${voter.wardNumber ?? ""}`
                  : "Pending Booth Assignment"}
              </p>
              <p className="truncate text-[11px] text-slate-500">
                {voter.stationName ?? "Contact district returning officer"}
              </p>
            </div>
          </div>

          {/* Footer metadata */}
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-dashed border-slate-200 pt-2.5 font-mono text-[10px] text-slate-500">
            <span>
              BLOCK: <strong className="text-slate-800">{voter.partNumber}</strong> · SERIAL:{" "}
              <strong className="text-slate-800">
                #{String(voter.serialNumber).padStart(4, "0")}
              </strong>
              {voter.familyMembersCount !== undefined && (
                <>
                  {" "}
                  · FAMILY: {voter.voterMembersCount ?? 1}/{voter.familyMembersCount} VOTERS
                </>
              )}
            </span>
            <span>ECP REVISION 2026-R4 · CIVITASROLL PK</span>
          </div>
        </div>
      </div>

      {showPrintButton && (
        <div className="no-print flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-xs">
          <div className="flex items-center gap-1.5">
            <FileText className="h-3.5 w-3.5 text-blue-700" />
            <span className="text-[11px] font-semibold text-slate-700">Official A4 PDF:</span>
            <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-[10px]">
              <button
                type="button"
                onClick={() => setPdfOrientation("portrait")}
                className={`rounded-md px-2 py-0.5 font-semibold ${
                  pdfOrientation === "portrait"
                    ? "bg-slate-900 text-white"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Portrait
              </button>
              <button
                type="button"
                onClick={() => setPdfOrientation("landscape")}
                className={`rounded-md px-2 py-0.5 font-semibold ${
                  pdfOrientation === "landscape"
                    ? "bg-slate-900 text-white"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Landscape
              </button>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <a
              href={`${basePdfUrl}&format=xlsx`}
              download
              className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-900 hover:bg-emerald-100"
              title="Download styled A4 Excel (.xlsx) dossier"
            >
              <FileSpreadsheet className="h-3 w-3 text-emerald-700" />
              Excel
            </a>
            <a
              href={`${basePdfUrl}&inline=1`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-800 hover:bg-slate-100"
              title="Open generated vector A4 PDF for printing (no screen print)"
            >
              <ExternalLink className="h-3 w-3 text-blue-700" />
              Open PDF
            </a>
            <a
              href={basePdfUrl}
              download
              className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-slate-800"
            >
              <Download className="h-3 w-3" />
              PDF
            </a>
          </div>
        </div>
      )}
    </div>
  );
}

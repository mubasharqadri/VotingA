"use client";

import React, { useEffect, useState } from "react";
import {
  Accessibility,
  Building2,
  CheckCircle2,
  Globe2,
  Landmark,
  Lock,
  Mail,
  MapPin,
  Search,
  ShieldCheck,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { NadraStatusBadge, VoterStatusBadge } from "@/components/StatusBadge";
import { DigitalVoterCard } from "@/components/DigitalVoterCard";
import { TIER_LABELS, formatCnicInput } from "@/lib/format";

interface LookupResult {
  epicNumber: string;
  cnicMasked: string;
  nadraStatus: string;
  nadraVerified: boolean;
  cnicExpiryDate: string;
  faceBiometricStatus: string;
  thumbBiometricStatus: string;
  photoUrl: string | null;
  fullName: string;
  guardianName: string;
  age: number;
  gender: string;
  status: string;
  isDeceased: boolean;
  dateOfDeath: string | null;
  hasDisability: boolean;
  disabilityType: string | null;
  residencyStatus: string;
  abroadCountry: string | null;
  abroadCity: string | null;
  familyMembersCount: number;
  voterMembersCount: number;
  memberFromDate: string;
  previousConstituencyCode: string | null;
  voterCategory: string;
  partNumber: string;
  serialNumber: number;
  maskedPhone: string;
  nationalIdMasked: string;
  postalCode: string;
  constituency: {
    code: string;
    name: string;
    stateOrRegion: string;
    tier: string;
    reservationType: string;
    returningOfficer: string;
    officerContact: string;
    status: string;
  } | null;
  pollingStation: {
    stationCode: string;
    name: string;
    wardNumber: string;
    address: string;
    presidingOfficer: string;
    accessible: boolean;
    status: string;
  } | null;
}

const SAMPLE_IDS = [
  { label: "61101-4829104-1 (NA-48)", value: "61101-4829104-1" },
  { label: "35202-4126489-5 (NA-128)", value: "35202-4126489-5" },
  { label: "42301-4137766-5 (NA-241)", value: "42301-4137766-5" },
  { label: "17301-4142799-4 (NA-31)", value: "17301-4142799-4" },
];

export default function PublicLookupPage() {
  const [mode, setMode] = useState<"cnic" | "details">("cnic");
  const [queryId, setQueryId] = useState("61101-4829104-1");
  const [fullName, setFullName] = useState("");
  const [dob, setDob] = useState("");
  const [constituencyId, setConstituencyId] = useState("ALL");
  const [constituencies, setConstituencies] = useState<
    Array<{ id: number; code: string; name: string }>
  >([]);

  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [results, setResults] = useState<LookupResult[]>([]);

  useEffect(() => {
    fetch("/api/constituencies")
      .then((r) => r.json())
      .then((d) => setConstituencies(d.constituencies ?? []))
      .catch(() => {});
  }, []);

  const executeLookup = async (overrideId?: string) => {
    setLoading(true);
    setError(null);
    setSearched(true);
    try {
      const p = new URLSearchParams({ mode: overrideId ? "cnic" : mode });
      if (overrideId || mode === "cnic") {
        p.set("cnic", (overrideId ?? queryId).trim());
      } else {
        p.set("fullName", fullName.trim());
        if (dob) p.set("dob", dob);
        if (constituencyId !== "ALL") p.set("constituencyId", constituencyId);
      }
      const res = await fetch(`/api/lookup?${p.toString()}`, { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Lookup failed");
      setResults(data.results ?? []);
    } catch (err) {
      setResults([]);
      setError(err instanceof Error ? err.message : "Unable to search roll");
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    executeLookup();
  };

  return (
    <AppShell
      title="Public Roll Lookup Portal (8300)"
      subtitle="Privacy-preserving citizen verification of CNIC, NADRA status, constituency & polling booth"
    >
      <div className="mx-auto max-w-4xl space-y-6">
        <section className="no-print overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="bg-slate-900 px-6 py-6 text-white">
            <div className="flex items-center gap-3">
              <img
                src="/images/constituency-crest.png"
                alt="Electoral Seal"
                className="h-11 w-11 rounded-full object-cover ring-2 ring-amber-300/60"
              />
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-emerald-300">
                  Citizen Self-Service Portal · Pakistan 2026 Electoral Roll
                </p>
                <h2 className="font-display text-xl font-extrabold tracking-tight">
                  Verify Your CNIC Vote Registration & Polling Booth
                </h2>
              </div>
            </div>
            <p className="mt-2.5 flex items-center gap-1.5 text-xs text-slate-300">
              <Lock className="h-3.5 w-3.5 text-emerald-400" />
              Middle CNIC digits and mobile numbers are masked to protect citizen privacy.
            </p>
          </div>

          <div className="p-6">
            <div className="mb-5 inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1">
              <button
                type="button"
                onClick={() => setMode("cnic")}
                className={`rounded-lg px-4 py-2 text-xs font-semibold transition-all ${
                  mode === "cnic"
                    ? "bg-white text-slate-950 shadow-2xs ring-1 ring-slate-200"
                    : "text-slate-500 hover:text-slate-900"
                }`}
              >
                Search by CNIC / Vote Serial ID
              </button>
              <button
                type="button"
                onClick={() => setMode("details")}
                className={`rounded-lg px-4 py-2 text-xs font-semibold transition-all ${
                  mode === "details"
                    ? "bg-white text-slate-950 shadow-2xs ring-1 ring-slate-200"
                    : "text-slate-500 hover:text-slate-900"
                }`}
              >
                Search by Name & Constituency
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === "cnic" ? (
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                    13-Digit Pakistan CNIC Number or ECP Serial ID
                  </label>
                  <div className="flex flex-col gap-2.5 sm:flex-row">
                    <input
                      required
                      value={queryId}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (/^\d[\d-]*$/.test(val)) setQueryId(formatCnicInput(val));
                        else setQueryId(val.toUpperCase());
                      }}
                      placeholder="e.g. 61101-4829104-1 or ECP-048-100001"
                      className="flex-1 rounded-xl border border-slate-200 px-4 py-3 font-mono text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
                    />
                    <button
                      type="submit"
                      disabled={loading}
                      className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-700 px-6 py-3 text-xs font-bold text-white shadow-xs hover:bg-emerald-800 disabled:opacity-60"
                    >
                      <Search className="h-4 w-4" />
                      {loading ? "Checking Roll..." : "Check Vote & CNIC"}
                    </button>
                  </div>
                  <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
                    <span>Try verified records:</span>
                    {SAMPLE_IDS.map((sample) => (
                      <button
                        key={sample.value}
                        type="button"
                        onClick={() => {
                          setQueryId(sample.value);
                          executeLookup(sample.value);
                        }}
                        className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[10px] font-semibold text-blue-700 hover:border-blue-300 hover:bg-blue-50"
                      >
                        {sample.label}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="space-y-3.5">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Full or Partial Legal Name *
                      </label>
                      <input
                        required
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="e.g. Qureshi"
                        className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Date of Birth (Optional)
                      </label>
                      <input
                        type="date"
                        value={dob}
                        onChange={(e) => setDob(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-slate-700">
                        Constituency (Optional)
                      </label>
                      <select
                        value={constituencyId}
                        onChange={(e) => setConstituencyId(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm"
                      >
                        <option value="ALL">Any Constituency</option>
                        {constituencies.map((c) => (
                          <option key={c.id} value={String(c.id)}>
                            {c.code} — {c.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={loading}
                    className="inline-flex items-center gap-2 rounded-xl bg-blue-700 px-6 py-2.5 text-xs font-bold text-white hover:bg-blue-800 disabled:opacity-60"
                  >
                    <Search className="h-4 w-4" />
                    {loading ? "Searching Electoral Roll..." : "Search Roll"}
                  </button>
                </div>
              )}
            </form>

            {error && (
              <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800">
                {error}
              </div>
            )}
          </div>
        </section>

        {searched && !loading && results.length === 0 && !error && (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white py-14 text-center">
            <ShieldCheck className="mx-auto h-7 w-7 text-slate-300" />
            <p className="mt-2 text-sm font-semibold text-slate-800">
              No matching CNIC found on the 2026 Electoral Roll
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Check your 13-digit CNIC number or search by name & constituency.
            </p>
          </div>
        )}

        {results.map((r) => (
          <div key={r.epicNumber} className="space-y-4">
            <div className="no-print flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-900">
              <span className="inline-flex items-center gap-2 font-semibold">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                Roll Match Confirmed — <span className="font-mono">{r.cnicMasked}</span>
              </span>
              <div className="flex items-center gap-1.5">
                <NadraStatusBadge status={r.nadraStatus} />
                <VoterStatusBadge status={r.status} />
              </div>
            </div>

            <DigitalVoterCard
              privacyMasked
              voter={{
                epicNumber: r.epicNumber,
                nationalIdMasked: r.cnicMasked,
                cnicExpiryDate: r.cnicExpiryDate,
                nadraStatus: r.nadraStatus,
                nadraVerified: r.nadraVerified,
                faceBiometricStatus: r.faceBiometricStatus,
                thumbBiometricStatus: r.thumbBiometricStatus,
                photoUrl: r.photoUrl,
                fullName: r.fullName,
                guardianName: r.guardianName,
                age: r.age,
                gender: r.gender,
                status: r.status,
                isDeceased: r.isDeceased,
                dateOfDeath: r.dateOfDeath,
                hasDisability: r.hasDisability,
                disabilityType: r.disabilityType,
                residencyStatus: r.residencyStatus,
                abroadCountry: r.abroadCountry,
                abroadCity: r.abroadCity,
                familyMembersCount: r.familyMembersCount,
                voterMembersCount: r.voterMembersCount,
                memberFromDate: r.memberFromDate,
                previousConstituencyCode: r.previousConstituencyCode,
                voterCategory: r.voterCategory,
                partNumber: r.partNumber,
                serialNumber: r.serialNumber,
                constituencyCode: r.constituency?.code ?? "—",
                constituencyName: r.constituency?.name ?? "—",
                stateOrRegion: r.constituency?.stateOrRegion ?? "—",
                constituencyTier: r.constituency?.tier,
                stationCode: r.pollingStation?.stationCode,
                stationName: r.pollingStation?.name,
                wardNumber: r.pollingStation?.wardNumber,
                stationAddress: r.pollingStation?.address,
                postalCode: r.postalCode,
              }}
            />

            <div className="no-print grid grid-cols-1 gap-4 sm:grid-cols-2">
              {r.constituency && (
                <div className="rounded-2xl border border-slate-200 bg-white p-5 text-xs shadow-2xs">
                  <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    <Landmark className="h-3.5 w-3.5 text-blue-600" />
                    Constituency & Returning Officer
                  </p>
                  <p className="mt-2 font-display text-sm font-bold text-slate-950">
                    {r.constituency.code} — {r.constituency.name}
                  </p>
                  <p className="mt-0.5 text-slate-500">
                    {r.constituency.stateOrRegion} ·{" "}
                    {TIER_LABELS[r.constituency.tier] ?? r.constituency.tier}
                  </p>
                  <div className="mt-3 border-t border-slate-100 pt-3">
                    <p className="text-slate-500">
                      Returning Officer:{" "}
                      <strong className="text-slate-800">{r.constituency.returningOfficer}</strong>
                    </p>
                    <p className="mt-0.5 flex items-center gap-1 font-mono text-[11px] text-slate-500">
                      <Mail className="h-3 w-3" /> {r.constituency.officerContact}
                    </p>
                  </div>
                </div>
              )}

              {r.pollingStation && (
                <div className="rounded-2xl border border-slate-200 bg-white p-5 text-xs shadow-2xs">
                  <div className="flex items-center justify-between">
                    <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      <Building2 className="h-3.5 w-3.5 text-indigo-600" />
                      Assigned Polling Location
                    </p>
                    {r.pollingStation.accessible && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                        <Accessibility className="h-3 w-3" /> Ramp Ready
                      </span>
                    )}
                  </div>
                  <p className="mt-2 font-display text-sm font-bold text-slate-950">
                    {r.pollingStation.stationCode} — {r.pollingStation.name}
                  </p>
                  <p className="mt-1 flex items-start gap-1.5 text-slate-600">
                    <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                    {r.pollingStation.wardNumber} · {r.pollingStation.address}
                  </p>
                  <p className="mt-3 border-t border-slate-100 pt-3 text-slate-500">
                    Mobile on file: <span className="font-mono">{r.maskedPhone}</span>
                    {r.residencyStatus === "ABROAD" && (
                      <span className="ml-2 inline-flex items-center gap-1 font-semibold text-indigo-700">
                        <Globe2 className="h-3 w-3" /> {r.abroadCity}, {r.abroadCountry}
                      </span>
                    )}
                  </p>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </AppShell>
  );
}

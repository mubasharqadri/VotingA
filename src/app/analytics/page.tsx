"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Accessibility,
  AlertTriangle,
  CalendarX2,
  Download,
  FileSpreadsheet,
  FileText,
  Globe2,
  GraduationCap,
  PhoneCall,
  ShieldAlert,
  TrendingUp,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AppShell } from "@/components/AppShell";
import {
  DISABILITY_LABELS,
  EDUCATION_LABELS,
  formatNumber,
  formatPct,
} from "@/lib/format";

interface AnalyticsPayload {
  kpis: {
    totalVoters: number;
    verifiedPct: number;
    nadraVerifiedPct: number;
    expiredCnicCount: number;
    fullBiometricPct: number;
    abroadVotersCount: number;
    inPakistanCount: number;
    disabilityVotersCount: number;
    deceasedVoters: number;
    ntnRegisteredCount: number;
    avgHistoricalTurnoutPct: number;
    flaggedVoters: number;
    duplicatePhoneClusters: number;
  };
  regionalMetrics: Array<{
    region: string;
    constituencies: number;
    registered: number;
    verified: number;
    target: number;
    stations: number;
  }>;
  constituencyMetrics: Array<{
    id: number;
    code: string;
    name: string;
    age18_25: number;
    age26_40: number;
    age41_60: number;
    age60Plus: number;
  }>;
  educationBreakdown: Array<{ level: string; count: number }>;
  abroadBreakdown: Array<{ country: string; count: number }>;
  disabilityBreakdown: Array<{ type: string; count: number }>;
  registrationTrend: Array<{ month: string; registered: number; verified: number }>;
  anomalies: {
    duplicatePhones: Array<{
      phone: string;
      count: number;
      voters: Array<{
        id: number;
        cnicNumber: string;
        fullName: string;
        constituencyCode: string;
      }>;
    }>;
    expiredCnics: Array<{
      id: number;
      fullName: string;
      cnicNumber: string;
      cnicExpiryDate: string;
      constituencyCode: string;
    }>;
    flaggedVoters: Array<{
      id: number;
      cnicNumber: string;
      fullName: string;
      notes: string | null;
      constituencyCode: string;
    }>;
  };
}

export default function AnalyticsPage() {
  const [data, setData] = useState<AnalyticsPayload | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/analytics/overview", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setData(d))
      .finally(() => setLoading(false));
  }, []);

  return (
    <AppShell
      title="Analytics & Roll Hygiene"
      subtitle="NADRA compliance, overseas diaspora, education, معذوری accessibility & expired CNIC scanner"
      actions={
        <div className="flex items-center gap-1.5">
          <Link
            href="/reports?report=analytics-summary&orientation=portrait"
            className="hidden items-center gap-1.5 whitespace-nowrap rounded-xl border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-800 hover:bg-blue-100 md:inline-flex"
          >
            <FileText className="h-3.5 w-3.5" />
            A4 Report
          </Link>
          <a
            href="/api/reports/export?report=analytics-summary&format=xlsx&orientation=portrait"
            download
            className="hidden items-center gap-1.5 whitespace-nowrap rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-900 hover:bg-emerald-100 sm:inline-flex"
          >
            <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-700" />
            Excel (.xlsx)
          </a>
          <a
            href="/api/reports/export?report=analytics-summary&format=pdf&orientation=portrait"
            download
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800"
          >
            <Download className="h-3.5 w-3.5" />
            Brief PDF
          </a>
        </div>
      }
    >
      {loading || !data ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-72 animate-pulse rounded-2xl bg-white" />
          ))}
        </div>
      ) : (
        <div className="space-y-6">
          {/* KPI Strip */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
              <p className="text-[11px] font-semibold text-slate-500">NADRA Verified</p>
              <p className="mt-1 font-display text-2xl font-extrabold text-emerald-700 tabular-nums">
                {formatPct(data.kpis.nadraVerifiedPct)}
              </p>
              <p className="text-[10px] text-orange-700 tabular-nums">
                {data.kpis.expiredCnicCount} expired CNICs
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
              <p className="text-[11px] font-semibold text-slate-500">Dual Biometrics</p>
              <p className="mt-1 font-display text-2xl font-extrabold text-blue-700 tabular-nums">
                {formatPct(data.kpis.fullBiometricPct)}
              </p>
              <p className="text-[10px] text-slate-400">Face + Thumb verified</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
              <p className="text-[11px] font-semibold text-slate-500">Abroad / Overseas</p>
              <p className="mt-1 font-display text-2xl font-extrabold text-indigo-700 tabular-nums">
                {formatNumber(data.kpis.abroadVotersCount)}
              </p>
              <p className="text-[10px] text-slate-400 tabular-nums">
                {data.abroadBreakdown.length} countries
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
              <p className="text-[11px] font-semibold text-slate-500">
                <span className="font-urdu" dir="rtl">
                  معذوری
                </span>{" "}
                Special Voters
              </p>
              <p className="mt-1 font-display text-2xl font-extrabold text-violet-700 tabular-nums">
                {formatNumber(data.kpis.disabilityVotersCount)}
              </p>
              <p className="text-[10px] text-slate-400">Priority accessibility</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs">
              <p className="text-[11px] font-semibold text-slate-500">NTN Tax Registered</p>
              <p className="mt-1 font-display text-2xl font-extrabold text-slate-950 tabular-nums">
                {formatNumber(data.kpis.ntnRegisteredCount)}
              </p>
              <p className="text-[10px] text-slate-400 tabular-nums">
                {data.kpis.deceasedVoters} deceased archived
              </p>
            </div>
          </div>

          {/* Regional Coverage + Enrollment Trend */}
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
              <h3 className="font-display text-sm font-bold text-slate-950">
                Provincial Registration vs. Target
              </h3>
              <p className="mb-4 text-xs text-slate-500">
                Islamabad ICT, Punjab, Sindh, Khyber Pakhtunkhwa &amp; Balochistan
              </p>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={data.regionalMetrics}
                    margin={{ top: 8, right: 8, left: -12, bottom: 20 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                    <XAxis
                      dataKey="region"
                      tick={{ fontSize: 10, fill: "#64748B" }}
                      interval={0}
                      angle={-10}
                      textAnchor="end"
                    />
                    <YAxis tick={{ fontSize: 11, fill: "#64748B" }} allowDecimals={false} />
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: "11px" }} />
                    <Bar dataKey="target" name="Target" fill="#CBD5E1" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="registered" name="Registered" fill="#0F172A" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="verified" name="Verified" fill="#059669" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h3 className="font-display text-sm font-bold text-slate-950">
                    Overseas Pakistani Voters by Country
                  </h3>
                  <p className="text-xs text-slate-500">
                    {data.kpis.inPakistanCount} in Pakistan · {data.kpis.abroadVotersCount} currently
                    living abroad
                  </p>
                </div>
                <Globe2 className="h-4.5 w-4.5 text-indigo-600" />
              </div>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={data.abroadBreakdown}
                    layout="vertical"
                    margin={{ top: 4, right: 16, left: 24, bottom: 4 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#E2E8F0" />
                    <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: "#64748B" }} />
                    <YAxis
                      dataKey="country"
                      type="category"
                      width={118}
                      tick={{ fontSize: 10.5, fill: "#334155" }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip />
                    <Bar dataKey="count" name="Overseas Voters" fill="#4338CA" radius={[0, 6, 6, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Education + Disability (معذوری) + Enrollment Velocity */}
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs xl:col-span-4">
              <div className="mb-4 flex items-center gap-2">
                <GraduationCap className="h-4 w-4 text-blue-700" />
                <div>
                  <h3 className="font-display text-sm font-bold text-slate-950">
                    Education Qualifications
                  </h3>
                  <p className="text-xs text-slate-500">Declared academic attainment</p>
                </div>
              </div>
              <div className="space-y-2.5">
                {data.educationBreakdown.map((item) => {
                  const pct =
                    data.kpis.totalVoters > 0 ? (item.count / data.kpis.totalVoters) * 100 : 0;
                  return (
                    <div key={item.level}>
                      <div className="mb-1 flex items-center justify-between text-xs">
                        <span className="truncate pr-2 font-medium text-slate-700">
                          {(EDUCATION_LABELS[item.level] ?? item.level).split("(")[0].trim()}
                        </span>
                        <span className="shrink-0 font-mono text-[11px] font-semibold text-slate-900 tabular-nums">
                          {item.count} ({pct.toFixed(0)}%)
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-blue-700"
                          style={{ width: `${Math.min(100, pct)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs xl:col-span-3">
              <div className="mb-4 flex items-center gap-2">
                <Accessibility className="h-4 w-4 text-violet-700" />
                <div>
                  <h3 className="font-display text-sm font-bold text-slate-950">
                    <span className="font-urdu" dir="rtl">
                      معذوری
                    </span>{" "}
                    Breakdown
                  </h3>
                  <p className="text-xs text-slate-500">Polling accommodations</p>
                </div>
              </div>
              <div className="space-y-2.5">
                {data.disabilityBreakdown.map((d) => {
                  const lbl = DISABILITY_LABELS[d.type] ?? { en: d.type, ur: "" };
                  return (
                    <div
                      key={d.type}
                      className="flex items-center justify-between rounded-xl border border-violet-100 bg-violet-50/40 px-3 py-2 text-xs"
                    >
                      <div>
                        <p className="font-semibold text-slate-900">{lbl.en}</p>
                        <p className="font-urdu text-[11px] text-violet-800" dir="rtl">
                          {lbl.ur}
                        </p>
                      </div>
                      <span className="font-mono text-sm font-extrabold text-violet-800 tabular-nums">
                        {d.count}
                      </span>
                    </div>
                  );
                })}
              </div>
              <Link
                href="/voters?hasDisability=true"
                className="mt-4 block text-center text-xs font-semibold text-violet-700 hover:underline"
              >
                View all special voters →
              </Link>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs xl:col-span-5">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h3 className="font-display text-sm font-bold text-slate-950">
                    Enrollment Velocity
                  </h3>
                  <p className="text-xs text-slate-500">Monthly roll registrations</p>
                </div>
                <TrendingUp className="h-4 w-4 text-emerald-600" />
              </div>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={data.registrationTrend}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                    <XAxis dataKey="month" tick={{ fontSize: 11, fill: "#64748B" }} />
                    <YAxis tick={{ fontSize: 11, fill: "#64748B" }} allowDecimals={false} />
                    <Tooltip />
                    <Area
                      type="monotone"
                      dataKey="registered"
                      name="Enrolled"
                      stroke="#1D4ED8"
                      fill="#DBEAFE"
                      strokeWidth={2}
                    />
                    <Area
                      type="monotone"
                      dataKey="verified"
                      name="Verified"
                      stroke="#059669"
                      fill="#D1FAE5"
                      strokeWidth={2}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Hygiene & Anomaly Scanners: Duplicate Mobile + Expired CNICs */}
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
              <div className="mb-4 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <CalendarX2 className="h-4.5 w-4.5 text-orange-600" />
                  <div>
                    <h3 className="font-display text-sm font-bold text-slate-950">
                      Expired CNIC Renewal Queue
                    </h3>
                    <p className="text-xs text-slate-500">
                      Electors requiring NADRA Smart CNIC renewal
                    </p>
                  </div>
                </div>
                <Link
                  href="/voters?nadraStatus=EXPIRED"
                  className="text-xs font-semibold text-blue-700 hover:underline"
                >
                  Filter roll →
                </Link>
              </div>
              <div className="space-y-2">
                {data.anomalies.expiredCnics.slice(0, 6).map((ex) => (
                  <div
                    key={ex.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-orange-200/80 bg-orange-50/40 px-3.5 py-2.5 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-slate-900">{ex.fullName}</p>
                      <p className="font-mono text-[10.5px] text-slate-600">
                        {ex.cnicNumber} · {ex.constituencyCode} · Expired{" "}
                        <strong className="text-orange-800">{ex.cnicExpiryDate}</strong>
                      </p>
                    </div>
                    <Link
                      href={`/voters?inspect=${ex.id}`}
                      className="rounded-lg border border-orange-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-orange-800 hover:bg-orange-50"
                    >
                      Inspect
                    </Link>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs">
              <div className="mb-4 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <ShieldAlert className="h-4.5 w-4.5 text-rose-600" />
                  <div>
                    <h3 className="font-display text-sm font-bold text-slate-950">
                      Shared Mobile &amp; Flagged Anomalies
                    </h3>
                    <p className="text-xs text-slate-500">
                      Cross-constituency duplicate contact scanner
                    </p>
                  </div>
                </div>
                <Link
                  href="/voters?status=FLAGGED"
                  className="text-xs font-semibold text-blue-700 hover:underline"
                >
                  Flagged roll →
                </Link>
              </div>
              <div className="space-y-2.5">
                {data.anomalies.duplicatePhones.map((cluster) => (
                  <div
                    key={cluster.phone}
                    className="rounded-xl border border-amber-200 bg-amber-50/60 p-3 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 font-mono font-bold text-amber-900">
                        <PhoneCall className="h-3.5 w-3.5" /> {cluster.phone}
                      </span>
                      <span className="rounded-full bg-amber-200/70 px-2 py-0.5 text-[10px] font-bold text-amber-900">
                        {cluster.count} linked CNICs
                      </span>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {cluster.voters.map((v) => (
                        <Link
                          key={v.id}
                          href={`/voters?inspect=${v.id}`}
                          className="rounded-lg border border-amber-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-800 hover:text-blue-700"
                        >
                          <span className="font-mono font-bold text-blue-700">
                            {v.constituencyCode}
                          </span>{" "}
                          {v.fullName}
                        </Link>
                      ))}
                    </div>
                  </div>
                ))}

                {data.anomalies.flaggedVoters.slice(0, 3).map((fv) => (
                  <div
                    key={fv.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-rose-100 bg-rose-50/40 px-3.5 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="flex items-center gap-1.5 font-semibold text-slate-900">
                        <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-rose-600" />
                        {fv.fullName}{" "}
                        <span className="font-mono text-[10px] text-slate-500">
                          ({fv.cnicNumber})
                        </span>
                      </p>
                      <p className="truncate pl-5 text-[11px] text-slate-600">{fv.notes}</p>
                    </div>
                    <Link
                      href={`/voters?inspect=${fv.id}`}
                      className="shrink-0 rounded-lg border border-rose-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-rose-700"
                    >
                      Review
                    </Link>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}

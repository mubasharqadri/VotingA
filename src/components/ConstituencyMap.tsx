"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Building2, CheckCircle2, MapPin, Users } from "lucide-react";
import { ConstituencyStatusBadge } from "./StatusBadge";
import { TIER_LABELS, formatNumber, formatPct } from "@/lib/format";

export interface MapConstituencyMetric {
  id: number;
  code: string;
  name: string;
  shortName: string;
  stateOrRegion: string;
  tier: string;
  returningOfficer: string;
  status: string;
  mapCol: number;
  mapRow: number;
  targetPopulation: number;
  historicalTurnoutPct: number;
  stationCount: number;
  readyStations: number;
  registered: number;
  verified: number;
  pending: number;
  flagged: number;
  coveragePct: number;
  verifiedPct: number;
}

type Lens = "verifiedPct" | "coveragePct" | "historicalTurnoutPct" | "registered";

const LENS_META: Record<Lens, { label: string; short: string; unit: string }> = {
  verifiedPct: { label: "Verification Rate", short: "Verified %", unit: "%" },
  coveragePct: { label: "Target Coverage", short: "Coverage %", unit: "%" },
  historicalTurnoutPct: { label: "Historical Turnout", short: "Turnout %", unit: "%" },
  registered: { label: "Registered Volume", short: "Voters", unit: "" },
};

function getTileFill(ratio: number, lens: Lens): { bg: string; text: string; border: string } {
  const clamped = Math.max(0, Math.min(1, ratio));
  if (lens === "verifiedPct") {
    if (clamped >= 0.82) return { bg: "#065F46", text: "#FFFFFF", border: "#047857" };
    if (clamped >= 0.72) return { bg: "#059669", text: "#FFFFFF", border: "#10B981" };
    if (clamped >= 0.62) return { bg: "#34D399", text: "#0F172A", border: "#10B981" };
    return { bg: "#D1FAE5", text: "#065F46", border: "#6EE7B7" };
  }
  if (clamped >= 0.8) return { bg: "#0F172A", text: "#FFFFFF", border: "#1E293B" };
  if (clamped >= 0.62) return { bg: "#1D4ED8", text: "#FFFFFF", border: "#2563EB" };
  if (clamped >= 0.42) return { bg: "#3B82F6", text: "#FFFFFF", border: "#60A5FA" };
  return { bg: "#DBEAFE", text: "#1E3A8A", border: "#93C5FD" };
}

export function ConstituencyMap({
  metrics,
  selectedId,
  onSelect,
}: {
  metrics: MapConstituencyMetric[];
  selectedId?: number | null;
  onSelect?: (c: MapConstituencyMetric) => void;
}) {
  const [lens, setLens] = useState<Lens>("verifiedPct");
  const [hoveredId, setHoveredId] = useState<number | null>(null);
  const [internalSelected, setInternalSelected] = useState<number | null>(metrics[0]?.id ?? null);

  const activeId = hoveredId ?? selectedId ?? internalSelected ?? metrics[0]?.id ?? null;
  const activeItem = useMemo(
    () => metrics.find((m) => m.id === activeId) ?? metrics[0] ?? null,
    [metrics, activeId]
  );

  const maxRegistered = useMemo(
    () => Math.max(1, ...metrics.map((m) => m.registered)),
    [metrics]
  );

  // Arrange any extra created constituencies cleanly into the tile grid
  const positioned = useMemo(() => {
    const occupied = new Set<string>();
    return metrics.map((m, idx) => {
      let col = m.mapCol;
      let row = m.mapRow;
      const key = `${col}-${row}`;
      if (occupied.has(key) || col > 4 || row > 3) {
        col = idx % 5;
        row = Math.floor(idx / 5);
        while (occupied.has(`${col}-${row}`)) {
          col++;
          if (col > 4) {
            col = 0;
            row++;
          }
        }
      }
      occupied.add(`${col}-${row}`);
      return { ...m, _col: col, _row: row };
    });
  }, [metrics]);

  const maxRow = Math.max(2, ...positioned.map((p) => p._row));
  const tileW = 132;
  const tileH = 78;
  const gapX = 12;
  const gapY = 12;
  const padX = 20;
  const padY = 26;
  const svgW = padX * 2 + 5 * tileW + 4 * gapX;
  const svgH = padY * 2 + (maxRow + 1) * tileH + maxRow * gapY + 18;

  const getValueDisplay = (m: MapConstituencyMetric) => {
    if (lens === "registered") return formatNumber(m.registered);
    return formatPct(m[lens], 0);
  };

  const getRatio = (m: MapConstituencyMetric) => {
    if (lens === "registered") return m.registered / maxRegistered;
    if (lens === "historicalTurnoutPct") return (m.historicalTurnoutPct - 50) / 35;
    return m[lens] / 100;
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white shadow-2xs">
      {/* Header & lens toggles */}
      <div className="flex flex-col justify-between gap-3 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2">
            <MapPin className="h-4 w-4 text-blue-700" />
            <h2 className="font-display text-sm font-bold tracking-tight text-slate-950">
              National Constituency Cartogram
            </h2>
          </div>
          <p className="mt-0.5 text-xs text-slate-500">
            Interactive electoral district heatmap across 5 regions · Click any tile to inspect
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1">
          {(Object.keys(LENS_META) as Lens[]).map((key) => (
            <button
              key={key}
              onClick={() => setLens(key)}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-all ${
                lens === key
                  ? "bg-white text-slate-950 shadow-2xs ring-1 ring-slate-200"
                  : "text-slate-500 hover:text-slate-900"
              }`}
            >
              {LENS_META[key].short}
            </button>
          ))}
        </div>
      </div>

      {/* Main split: SVG Cartogram + Live Dossier Preview */}
      <div className="grid grid-cols-1 gap-0 xl:grid-cols-12">
        <div className="relative overflow-x-auto bg-slate-50/50 p-4 xl:col-span-8 xl:border-r xl:border-slate-100">
          {/* Subtle grid backdrop label */}
          <div className="mb-2 flex items-center justify-between px-1 text-[10px] font-semibold uppercase tracking-widest text-slate-400">
            <span>KP / Balochistan ← ICT &amp; Punjab → East / Sindh</span>
            <span>{LENS_META[lens].label}</span>
          </div>

          <svg
            viewBox={`0 0 ${svgW} ${svgH}`}
            className="h-auto w-full min-w-[540px]"
            role="img"
            aria-label="Interactive Constituency Map"
          >
            {/* Subtle meridian guide lines */}
            {[0, 1, 2, 3, 4].map((c) => (
              <line
                key={c}
                x1={padX + c * (tileW + gapX) + tileW / 2}
                y1={10}
                x2={padX + c * (tileW + gapX) + tileW / 2}
                y2={svgH - 22}
                stroke="#E2E8F0"
                strokeDasharray="3 4"
                strokeWidth="1"
              />
            ))}

            {/* Compass label */}
            <text x={padX} y={16} fontSize="9" fontWeight="700" fill="#94A3B8" letterSpacing="1.2">
              KP · ISLAMABAD ICT · UPPER PUNJAB
            </text>
            <text
              x={padX + 2 * (tileW + gapX)}
              y={svgH - 6}
              fontSize="9"
              fontWeight="700"
              fill="#94A3B8"
              letterSpacing="1.2"
              textAnchor="middle"
            >
              BALOCHISTAN · SOUTH PUNJAB · SINDH COAST
            </text>

            {positioned.map((m) => {
              const x = padX + m._col * (tileW + gapX);
              const y = padY + m._row * (tileH + gapY);
              const palette = getTileFill(getRatio(m), lens);
              const isSelected = activeItem?.id === m.id;
              return (
                <g
                  key={m.id}
                  transform={`translate(${x}, ${y})`}
                  onMouseEnter={() => setHoveredId(m.id)}
                  onMouseLeave={() => setHoveredId(null)}
                  onClick={() => {
                    setInternalSelected(m.id);
                    onSelect?.(m);
                  }}
                  className="cursor-pointer transition-opacity"
                >
                  {isSelected && (
                    <rect
                      x={-3.5}
                      y={-3.5}
                      width={tileW + 7}
                      height={tileH + 7}
                      rx={14}
                      fill="none"
                      stroke="#1D4ED8"
                      strokeWidth="2.5"
                    />
                  )}
                  <rect
                    x={0}
                    y={0}
                    width={tileW}
                    height={tileH}
                    rx={11}
                    fill={palette.bg}
                    stroke={palette.border}
                    strokeWidth="1"
                  />
                  {/* Status dot */}
                  <circle
                    cx={tileW - 13}
                    cy={15}
                    r={3.5}
                    fill={
                      m.status === "ACTIVE"
                        ? "#34D399"
                        : m.status === "DELIMITATION_REVIEW"
                        ? "#FBBF24"
                        : "#CBD5E1"
                    }
                  />
                  <text
                    x={12}
                    y={19}
                    fontSize="9.5"
                    fontWeight="700"
                    fontFamily="var(--font-mono), monospace"
                    fill={palette.text}
                    opacity={0.85}
                  >
                    {m.code}
                  </text>
                  <text
                    x={12}
                    y={38}
                    fontSize="11"
                    fontWeight="700"
                    fill={palette.text}
                  >
                    {m.shortName.length > 15 ? `${m.shortName.slice(0, 14)}…` : m.shortName}
                  </text>
                  <text
                    x={12}
                    y={62}
                    fontSize="16"
                    fontWeight="800"
                    fontFamily="var(--font-display), sans-serif"
                    fill={palette.text}
                  >
                    {getValueDisplay(m)}
                  </text>
                  <text
                    x={tileW - 12}
                    y={61}
                    fontSize="9"
                    fontWeight="600"
                    textAnchor="end"
                    fill={palette.text}
                    opacity={0.8}
                  >
                    {m.registered} reg
                  </text>
                </g>
              );
            })}
          </svg>

          {/* Scale legend */}
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 px-1 text-[11px] text-slate-500">
            <div className="flex items-center gap-2">
              <span>Low</span>
              <div className="flex overflow-hidden rounded-full border border-slate-200">
                {(lens === "verifiedPct"
                  ? ["#D1FAE5", "#34D399", "#059669", "#065F46"]
                  : ["#DBEAFE", "#3B82F6", "#1D4ED8", "#0F172A"]
                ).map((hex) => (
                  <span key={hex} className="h-2.5 w-6" style={{ backgroundColor: hex }} />
                ))}
              </div>
              <span>High</span>
            </div>
            <div className="flex items-center gap-3 text-[10px]">
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-emerald-400" /> Active
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-amber-400" /> Review
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-slate-300" /> Sealed
              </span>
            </div>
          </div>
        </div>

        {/* Selected constituency inline dossier */}
        <div className="flex flex-col justify-between p-5 xl:col-span-4">
          {activeItem ? (
            <>
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-xs font-bold text-slate-700">
                    {activeItem.code}
                  </span>
                  <ConstituencyStatusBadge status={activeItem.status} />
                </div>

                <h3 className="mt-3 font-display text-lg font-bold tracking-tight text-slate-950">
                  {activeItem.name}
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  {activeItem.stateOrRegion} · {TIER_LABELS[activeItem.tier] ?? activeItem.tier}
                </p>

                <div className="mt-4 grid grid-cols-2 gap-2.5">
                  <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                    <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
                      <Users className="h-3.5 w-3.5 text-blue-600" />
                      Registered
                    </div>
                    <p className="mt-1 font-display text-xl font-extrabold text-slate-950 tabular-nums">
                      {formatNumber(activeItem.registered)}
                    </p>
                    <p className="text-[10px] text-slate-500 tabular-nums">
                      Target: {formatNumber(activeItem.targetPopulation)} ({activeItem.coveragePct}%)
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                    <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                      Verified Rate
                    </div>
                    <p className="mt-1 font-display text-xl font-extrabold text-emerald-700 tabular-nums">
                      {formatPct(activeItem.verifiedPct)}
                    </p>
                    <p className="text-[10px] text-slate-500 tabular-nums">
                      {activeItem.verified} verified · {activeItem.pending} pending
                    </p>
                  </div>
                </div>

                {/* Progress bar */}
                <div className="mt-4 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-600">Roll Coverage</span>
                    <span className="font-mono font-semibold text-slate-900 tabular-nums">
                      {formatPct(activeItem.coveragePct)}
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-blue-700 transition-all duration-300"
                      style={{ width: `${Math.min(100, activeItem.coveragePct)}%` }}
                    />
                  </div>
                </div>

                <dl className="mt-4 space-y-2 border-t border-slate-100 pt-3.5 text-xs">
                  <div className="flex items-center justify-between">
                    <dt className="text-slate-500">Returning Officer</dt>
                    <dd className="font-semibold text-slate-800">{activeItem.returningOfficer}</dd>
                  </div>
                  <div className="flex items-center justify-between">
                    <dt className="flex items-center gap-1 text-slate-500">
                      <Building2 className="h-3.5 w-3.5" /> Polling Booths
                    </dt>
                    <dd className="font-mono font-semibold text-slate-800 tabular-nums">
                      {activeItem.readyStations}/{activeItem.stationCount} ready
                    </dd>
                  </div>
                  <div className="flex items-center justify-between">
                    <dt className="text-slate-500">Prior Turnout</dt>
                    <dd className="font-mono font-semibold text-slate-800 tabular-nums">
                      {formatPct(activeItem.historicalTurnoutPct)}
                    </dd>
                  </div>
                  {activeItem.flagged > 0 && (
                    <div className="flex items-center justify-between text-rose-700">
                      <dt className="font-medium">Flagged Anomalies</dt>
                      <dd className="font-mono font-bold tabular-nums">{activeItem.flagged}</dd>
                    </div>
                  )}
                </dl>
              </div>

              <div className="mt-5 flex items-center gap-2 pt-2">
                <Link
                  href={`/constituencies/${activeItem.id}`}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-slate-800"
                >
                  Open District Dossier
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
                <Link
                  href={`/voters?constituencyId=${activeItem.id}`}
                  className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  View Roll
                </Link>
              </div>
            </>
          ) : (
            <div className="flex h-full items-center justify-center text-xs text-slate-400">
              Hover or click a constituency tile to inspect.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

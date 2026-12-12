"use client";

import React, { useEffect, useState } from "react";
import { AlertCircle, Landmark, Save, X } from "lucide-react";
import { useApp } from "./ToastProvider";

export interface EditableConstituency {
  id?: number;
  code: string;
  name: string;
  stateOrRegion: string;
  tier: string;
  reservationType: string;
  returningOfficer: string;
  officerContact: string;
  targetPopulation: number;
  pollingWardsCount: number;
  historicalTurnoutPct: number;
  areaSqKm: number;
  status: string;
  description?: string | null;
}

const DEFAULT_REGIONS = [
  "Islamabad ICT",
  "Punjab",
  "Sindh",
  "Khyber Pakhtunkhwa",
  "Balochistan",
  "Gilgit-Baltistan",
  "Azad Jammu & Kashmir",
];

export function ConstituencyFormModal({
  open,
  onClose,
  onSaved,
  constituency,
}: {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
  constituency?: EditableConstituency | null;
}) {
  const { toast, openAuthModal } = useApp();
  const isEdit = Boolean(constituency?.id);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [stateOrRegion, setStateOrRegion] = useState("Capital Territory");
  const [tier, setTier] = useState("PARLIAMENTARY");
  const [reservationType, setReservationType] = useState("GENERAL");
  const [returningOfficer, setReturningOfficer] = useState("");
  const [officerContact, setOfficerContact] = useState("");
  const [targetPopulation, setTargetPopulation] = useState(25);
  const [pollingWardsCount, setPollingWardsCount] = useState(12);
  const [historicalTurnoutPct, setHistoricalTurnoutPct] = useState(72.0);
  const [areaSqKm, setAreaSqKm] = useState(145.0);
  const [status, setStatus] = useState("ACTIVE");
  const [description, setDescription] = useState("");

  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => {
      setError(null);
      if (constituency) {
        setCode(constituency.code);
        setName(constituency.name);
        setStateOrRegion(constituency.stateOrRegion);
        setTier(constituency.tier);
        setReservationType(constituency.reservationType);
        setReturningOfficer(constituency.returningOfficer);
        setOfficerContact(constituency.officerContact);
        setTargetPopulation(constituency.targetPopulation);
        setPollingWardsCount(constituency.pollingWardsCount);
        setHistoricalTurnoutPct(constituency.historicalTurnoutPct);
        setAreaSqKm(constituency.areaSqKm);
        setStatus(constituency.status);
        setDescription(constituency.description ?? "");
      } else {
        setCode(`NA-${Math.floor(130 + Math.random() * 120)}`);
        setName("");
        setStateOrRegion("Islamabad ICT");
        setTier("PARLIAMENTARY");
        setReservationType("GENERAL");
        setReturningOfficer("");
        setOfficerContact("");
        setTargetPopulation(25);
        setPollingWardsCount(12);
        setHistoricalTurnoutPct(60.5);
        setAreaSqKm(140.0);
        setStatus("ACTIVE");
        setDescription("");
      }
    }, 0);
    return () => clearTimeout(t);
  }, [open, constituency]);

  if (!open) return null;

  const handleSubmit = async (e: React.SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const payload = {
        code,
        name,
        stateOrRegion,
        tier,
        reservationType,
        returningOfficer,
        officerContact,
        targetPopulation: Number(targetPopulation),
        pollingWardsCount: Number(pollingWardsCount),
        historicalTurnoutPct: Number(historicalTurnoutPct),
        areaSqKm: Number(areaSqKm),
        status,
        description: description.trim() || null,
      };
      const url = isEdit ? `/api/constituencies/${constituency!.id}` : "/api/constituencies";
      const method = isEdit ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (res.status === 401) {
        setError(data.error);
        openAuthModal();
        return;
      }
      if (!res.ok) throw new Error(data.error || "Failed to save constituency.");

      toast(isEdit ? "Constituency updated" : "Constituency gazetted", {
        description: `${code} — ${name} saved and logged to immutable audit trail.`,
      });
      onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-900 text-white">
              <Landmark className="h-4.5 w-4.5" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-slate-950">
                {isEdit ? "Edit Electoral Constituency" : "Gazette New Constituency"}
              </h2>
              <p className="text-xs text-slate-500">
                Define constitutional district code, jurisdiction tier, and returning officer
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
          {error && (
            <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800">
              <AlertCircle className="h-4 w-4 shrink-0" />
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                District Code *
              </label>
              <input
                required
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                placeholder="CON-115"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-sm uppercase focus:border-blue-600 focus:outline-none"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Official Constituency Name *
              </label>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Westgate Commons Parliamentary"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                State / Province *
              </label>
              <input
                list="region-suggestions"
                required
                value={stateOrRegion}
                onChange={(e) => setStateOrRegion(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
              />
              <datalist id="region-suggestions">
                {DEFAULT_REGIONS.map((r) => (
                  <option key={r} value={r} />
                ))}
              </datalist>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Roll Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
              >
                <option value="ACTIVE">Active Roll</option>
                <option value="DELIMITATION_REVIEW">Delimitation Review</option>
                <option value="SEALED">Roll Sealed</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Constitutional Tier
              </label>
              <select
                value={tier}
                onChange={(e) => setTier(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
              >
                <option value="PARLIAMENTARY">Parliamentary</option>
                <option value="ASSEMBLY">State Assembly</option>
                <option value="MUNICIPAL">Municipal Ward</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Reservation Type
              </label>
              <select
                value={reservationType}
                onChange={(e) => setReservationType(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
              >
                <option value="GENERAL">General Open</option>
                <option value="RESERVED_A">Reserved Cat-A</option>
                <option value="RESERVED_B">Reserved Cat-B</option>
                <option value="WOMEN_QUOTA">Women Representation</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Returning Officer *
              </label>
              <input
                required
                value={returningOfficer}
                onChange={(e) => setReturningOfficer(e.target.value)}
                placeholder="Dr. Alistair Reed"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Officer Email / Phone *
              </label>
              <input
                required
                value={officerContact}
                onChange={(e) => setOfficerContact(e.target.value)}
                placeholder="a.reed@civitasroll.gov"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                Target Electors
              </label>
              <input
                type="number"
                min={1}
                max={5000000}
                value={targetPopulation}
                onChange={(e) => setTargetPopulation(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-200 px-2.5 py-2 font-mono text-sm focus:border-blue-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-700">Wards</label>
              <input
                type="number"
                min={1}
                max={500}
                value={pollingWardsCount}
                onChange={(e) => setPollingWardsCount(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-200 px-2.5 py-2 font-mono text-sm focus:border-blue-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                Turnout %
              </label>
              <input
                type="number"
                step="0.1"
                min={0}
                max={100}
                value={historicalTurnoutPct}
                onChange={(e) => setHistoricalTurnoutPct(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-200 px-2.5 py-2 font-mono text-sm focus:border-blue-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-700">
                Area (km²)
              </label>
              <input
                type="number"
                step="0.1"
                min={1}
                value={areaSqKm}
                onChange={(e) => setAreaSqKm(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-200 px-2.5 py-2 font-mono text-sm focus:border-blue-600 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Jurisdiction Profile / Boundary Notes
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Summarize geographic boundaries, key wards, and statutory notes..."
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-5 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
            >
              <Save className="h-3.5 w-3.5" />
              {submitting ? "Saving..." : isEdit ? "Save Constituency" : "Create Constituency"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

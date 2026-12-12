"use client";

import React, { useEffect, useState } from "react";
import { AlertCircle, Building2, Save, X } from "lucide-react";
import { useApp } from "./ToastProvider";
import type { ConstituencyOption } from "./VoterFormModal";

export interface EditableStation {
  id?: number;
  constituencyId: number;
  stationCode: string;
  name: string;
  wardNumber: string;
  address: string;
  presidingOfficer: string;
  capacity: number;
  accessible: boolean;
  evmUnits: number;
  status: string;
}

export function StationFormModal({
  open,
  onClose,
  onSaved,
  constituencies,
  defaultConstituencyId,
  station,
}: {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
  constituencies: ConstituencyOption[];
  defaultConstituencyId?: number;
  station?: EditableStation | null;
}) {
  const { toast, openAuthModal } = useApp();
  const isEdit = Boolean(station?.id);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [constituencyId, setConstituencyId] = useState<number>(
    defaultConstituencyId ?? constituencies[0]?.id ?? 1
  );
  const [stationCode, setStationCode] = useState("");
  const [name, setName] = useState("");
  const [wardNumber, setWardNumber] = useState("Ward 04");
  const [address, setAddress] = useState("");
  const [presidingOfficer, setPresidingOfficer] = useState("");
  const [capacity, setCapacity] = useState(20);
  const [evmUnits, setEvmUnits] = useState(3);
  const [accessible, setAccessible] = useState(true);
  const [status, setStatus] = useState("READY");

  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => {
      setError(null);
      if (station) {
        setConstituencyId(station.constituencyId);
        setStationCode(station.stationCode);
        setName(station.name);
        setWardNumber(station.wardNumber);
        setAddress(station.address);
        setPresidingOfficer(station.presidingOfficer);
        setCapacity(station.capacity);
        setEvmUnits(station.evmUnits);
        setAccessible(station.accessible);
        setStatus(station.status);
      } else {
        const cid = defaultConstituencyId ?? constituencies[0]?.id ?? 1;
        const c = constituencies.find((x) => x.id === cid);
        const digits = ((c?.code ?? "048").replace(/\D/g, "") || "048").padStart(3, "0");
        const letter = String.fromCharCode(68 + Math.floor(Math.random() * 12));
        setConstituencyId(cid);
        setStationCode(`PS-${digits}-${letter}`);
        setName("");
        setWardNumber("UC-06");
        setAddress("");
        setPresidingOfficer("");
        setCapacity(25);
        setEvmUnits(3);
        setAccessible(true);
        setStatus("READY");
      }
    }, 0);
    return () => clearTimeout(t);
  }, [open, station, defaultConstituencyId, constituencies]);

  if (!open) return null;

  const handleSubmit = async (e: React.SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const payload = {
        constituencyId: Number(constituencyId),
        stationCode,
        name,
        wardNumber,
        address,
        presidingOfficer,
        capacity: Number(capacity),
        evmUnits: Number(evmUnits),
        accessible,
        status,
      };
      const url = isEdit ? `/api/polling-stations/${station!.id}` : "/api/polling-stations";
      const method = isEdit ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (res.status === 401) {
        openAuthModal();
        return;
      }
      if (!res.ok) throw new Error(data.error || "Unable to save station.");
      toast(isEdit ? "Polling station updated" : "Polling station provisioned", {
        description: `${stationCode} — ${name}`,
      });
      onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save station");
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
        className="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-700 text-white">
              <Building2 className="h-4.5 w-4.5" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-slate-950">
                {isEdit ? "Edit Polling Station" : "Provision Polling Station"}
              </h2>
              <p className="text-xs text-slate-500">Assign booth capacity, EVM units & officer</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5 px-6 py-5">
          {error && (
            <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800">
              <AlertCircle className="h-4 w-4 shrink-0" />
              {error}
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Constituency *</label>
            <select
              required
              value={constituencyId}
              onChange={(e) => setConstituencyId(Number(e.target.value))}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
            >
              {constituencies.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code} — {c.name}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Station Code *
              </label>
              <input
                required
                value={stationCode}
                onChange={(e) => setStationCode(e.target.value.toUpperCase())}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-sm uppercase focus:border-blue-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Ward No. *</label>
              <input
                required
                value={wardNumber}
                onChange={(e) => setWardNumber(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Venue & Booth Name *
            </label>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Central Public Library — Booth 04"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Physical Address *
            </label>
            <input
              required
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="215 Liberty Square, Capital Territory"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Presiding Officer *
              </label>
              <input
                required
                value={presidingOfficer}
                onChange={(e) => setPresidingOfficer(e.target.value)}
                placeholder="Dr. Samuel Cho"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Readiness</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
              >
                <option value="READY">Ready</option>
                <option value="INSPECTION">Inspection</option>
                <option value="MAINTENANCE">Maintenance</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-3 items-end gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Capacity</label>
              <input
                type="number"
                min={10}
                max={20000}
                value={capacity}
                onChange={(e) => setCapacity(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-sm focus:border-blue-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">EVM Units</label>
              <input
                type="number"
                min={1}
                max={30}
                value={evmUnits}
                onChange={(e) => setEvmUnits(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-sm focus:border-blue-600 focus:outline-none"
              />
            </div>
            <label className="flex cursor-pointer items-center gap-2 pb-2 text-xs font-medium text-slate-700">
              <input
                type="checkbox"
                checked={accessible}
                onChange={(e) => setAccessible(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-blue-700"
              />
              Accessible
            </label>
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
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-700 px-5 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
            >
              <Save className="h-3.5 w-3.5" />
              {submitting ? "Saving..." : isEdit ? "Save Station" : "Add Station"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

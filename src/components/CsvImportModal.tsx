"use client";

import React, { useMemo, useState } from "react";
import { AlertCircle, CheckCircle2, FileSpreadsheet, Upload, X } from "lucide-react";
import { useApp } from "./ToastProvider";

const SAMPLE_CSV = `cnicNumber,cnicIssueDate,cnicExpiryDate,fullName,guardianName,dateOfBirth,gender,phone,houseNumber,streetNumber,permanentAddress,currentAddress,ntnNumber,educationLevel,businessName,memberFromDate,familyMembersCount,voterMembersCount,hasDisability,residencyStatus,abroadCountry,abroadCity,constituencyCode,status
61101-8812301-1,2021-04-10,2031-04-10,Hamza Raza Gillani,Syed Raza Gillani,1993-08-19,MALE,+92-300-8812301,29-A,St-14,"House 29-A, St-14, Sector F-8/3, Islamabad","House 29-A, St-14, Sector F-8/3, Islamabad",5120984-2,MASTERS,Gillani Engineering Works,2019-06-01,5,3,NO,IN_PAKISTAN,,,NA-48,VERIFIED
35202-8812302-2,2022-01-18,2032-01-18,Maham Tariq Chaudhry,Tariq Ali Chaudhry,1997-03-11,FEMALE,+92-321-8812302,104,St-7,"House 104, St-7, Gulberg III, Lahore","Marina Residence 402, Dubai, UAE",6190441-5,BACHELORS,Emirates FinTech Solutions,2021-02-15,4,3,NO,ABROAD,United Arab Emirates,Dubai,NA-128,PENDING
42301-8812303-3,2019-11-24,2029-11-24,Farooq Ahmed Memon,Abdul Qadir Memon,1961-11-24,MALE,+92-333-8812303,12-C,St-3,"House 12-C, St-3, Clifton Blk 4, Karachi","House 12-C, St-3, Clifton Blk 4, Karachi",3019882-9,MASTERS,Memon Maritime Trading,2014-09-10,6,4,YES,IN_PAKISTAN,,,NA-241,VERIFIED`;

function parseCsvLines(raw: string): Array<Record<string, string>> {
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return [];

  const splitRow = (line: string) => {
    const out: string[] = [];
    let cur = "";
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"' && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = !inQuotes;
      } else if (ch === "," && !inQuotes) {
        out.push(cur.trim());
        cur = "";
      } else {
        cur += ch;
      }
    }
    out.push(cur.trim());
    return out;
  };

  const headers = splitRow(lines[0]);
  return lines.slice(1).map((line) => {
    const vals = splitRow(line);
    const obj: Record<string, string> = {};
    headers.forEach((h, idx) => {
      obj[h] = vals[idx] ?? "";
    });
    return obj;
  });
}

export function CsvImportModal({
  open,
  onClose,
  onImported,
}: {
  open: boolean;
  onClose: () => void;
  onImported: () => void;
}) {
  const { toast, openAuthModal } = useApp();
  const [csvText, setCsvText] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<{
    importedCount: number;
    skippedCount: number;
    errors: Array<{ row: number; message: string }>;
  } | null>(null);

  const parsedRows = useMemo(() => parseCsvLines(csvText), [csvText]);

  if (!open) return null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setCsvText(String(reader.result ?? ""));
      setResult(null);
    };
    reader.readAsText(file);
  };

  const handleImport = async () => {
    if (parsedRows.length === 0) return;
    setSubmitting(true);
    setResult(null);
    try {
      const res = await fetch("/api/voters/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rows: parsedRows }),
      });
      const data = await res.json();
      if (res.status === 401) {
        openAuthModal();
        return;
      }
      if (!res.ok) throw new Error(data.error || "Import failed");
      setResult(data);
      if (data.importedCount > 0) {
        toast(`Imported ${data.importedCount} voters`, {
          description:
            data.skippedCount > 0
              ? `${data.skippedCount} rows skipped due to validation rules.`
              : "All rows validated, assigned EPIC IDs, and recorded in audit log.",
          tone: data.skippedCount > 0 ? "warning" : "success",
        });
        onImported();
      } else {
        toast("No rows imported", {
          description: "Review row validation errors below.",
          tone: "warning",
        });
      }
    } catch (err) {
      toast("Import denied", {
        description: err instanceof Error ? err.message : "Failed to import CSV",
        tone: "error",
      });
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
        className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-700 text-white">
              <FileSpreadsheet className="h-4.5 w-4.5" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-slate-950">
                Batch CSV Electoral Roll Ingestion
              </h2>
              <p className="text-xs text-slate-500">
                Auto-validates 18+ eligibility, resolves constituency codes, and generates EPIC IDs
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

        <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">
              <Upload className="h-3.5 w-3.5 text-blue-600" />
              Upload .CSV file
              <input type="file" accept=".csv,text/csv" onChange={handleFileChange} className="hidden" />
            </label>
            <button
              type="button"
              onClick={() => {
                setCsvText(SAMPLE_CSV);
                setResult(null);
              }}
              className="text-xs font-semibold text-blue-700 hover:underline"
            >
              Load verified 3-row sample batch
            </button>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              CSV Content (required columns:{" "}
              <span className="font-mono text-[11px] font-normal text-slate-500">
                fullName, dateOfBirth, phone, address, constituencyCode
              </span>
              )
            </label>
            <textarea
              rows={6}
              value={csvText}
              onChange={(e) => {
                setCsvText(e.target.value);
                setResult(null);
              }}
              placeholder="Paste CSV rows with header line here..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50/50 p-3 font-mono text-xs text-slate-800 focus:border-blue-600 focus:bg-white focus:outline-none"
            />
          </div>

          {parsedRows.length > 0 && (
            <div className="overflow-hidden rounded-xl border border-slate-200">
              <div className="border-b border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700">
                Preview: {parsedRows.length} row{parsedRows.length === 1 ? "" : "s"} detected
              </div>
              <div className="max-h-44 overflow-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-white text-[10px] uppercase tracking-wider text-slate-400">
                    <tr>
                      <th className="px-3 py-2">Name</th>
                      <th className="px-3 py-2">DOB</th>
                      <th className="px-3 py-2">District</th>
                      <th className="px-3 py-2">Phone</th>
                      <th className="px-3 py-2">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {parsedRows.slice(0, 10).map((r, i) => (
                      <tr key={i}>
                        <td className="px-3 py-1.5 font-medium text-slate-900">{r.fullName || "—"}</td>
                        <td className="px-3 py-1.5 font-mono text-slate-600">{r.dateOfBirth || "—"}</td>
                        <td className="px-3 py-1.5 font-mono font-semibold text-blue-700">
                          {r.constituencyCode || "—"}
                        </td>
                        <td className="px-3 py-1.5 font-mono text-slate-600">{r.phone || "—"}</td>
                        <td className="px-3 py-1.5 text-slate-600">{r.status || "PENDING"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {result && (
            <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs">
              <div className="flex items-center gap-4">
                <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700">
                  <CheckCircle2 className="h-4 w-4" />
                  {result.importedCount} imported
                </span>
                {result.skippedCount > 0 && (
                  <span className="inline-flex items-center gap-1.5 font-semibold text-rose-700">
                    <AlertCircle className="h-4 w-4" />
                    {result.skippedCount} skipped
                  </span>
                )}
              </div>
              {result.errors.length > 0 && (
                <ul className="mt-2 space-y-1 text-rose-700">
                  {result.errors.map((e, i) => (
                    <li key={i}>
                      Row {e.row}: {e.message}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2.5 border-t border-slate-200 bg-slate-50 px-6 py-3.5">
          <button
            onClick={onClose}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            Close
          </button>
          <button
            disabled={submitting || parsedRows.length === 0}
            onClick={handleImport}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-700 px-5 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
          >
            <Upload className="h-3.5 w-3.5" />
            {submitting
              ? "Ingesting Batch..."
              : `Import ${parsedRows.length || ""} Record${parsedRows.length === 1 ? "" : "s"}`}
          </button>
        </div>
      </div>
    </div>
  );
}

"use client";

import React, { useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Upload,
  X,
} from "lucide-react";
import { useApp } from "./ToastProvider";

export type ImportEntity =
  | "voters"
  | "constituencies"
  | "polling-stations"
  | "family-members"
  | "transfers";

const ENTITY_META: Record<
  ImportEntity,
  { title: string; subtitle: string; requiredHint: string }
> = {
  voters: {
    title: "Upload Voters List (Excel .xlsx)",
    subtitle:
      "Ingest structured Pakistan CNIC voter batches with automatic 18+ age check, duplicate guard & booth auto-assignment",
    requiredHint: "fullName, dateOfBirth (YYYY-MM-DD), phone, permanentAddress, constituencyCode",
  },
  constituencies: {
    title: "Upload Constituencies List (Excel .xlsx)",
    subtitle:
      "Bulk gazette electoral seats (NA / PP / PS / PK / UC) from a formatted OpenXML Excel workbook",
    requiredHint: "code, name, stateOrRegion, returningOfficer",
  },
  "polling-stations": {
    title: "Upload Polling Stations List (Excel .xlsx)",
    subtitle:
      "Bulk provision polling stations with ward, capacity, ADA ramp accessibility & EVM counts",
    requiredHint: "constituencyCode, stationCode, name, address",
  },
  "family-members": {
    title: "Upload CNIC Family Members List (FRC Excel .xlsx)",
    subtitle:
      "Batch link CNIC / B-Form relatives to existing voters and auto-sync family & voter member counts",
    requiredHint: "primaryVoterCnic, fullName, cnicNumber, relation",
  },
  transfers: {
    title: "Upload Vote Transfer Petitions (Form-21 Excel .xlsx)",
    subtitle:
      "Queue inter-constituency relocation petitions for Returning Officer review & atomic transfer",
    requiredHint: "voterCnic, toConstituencyCode, proofDocumentRef, reason",
  },
};

export function ExcelImportModal({
  open,
  onClose,
  onImported,
  entity = "voters",
}: {
  open: boolean;
  onClose: () => void;
  onImported: () => void;
  entity?: ImportEntity;
}) {
  const { toast, openAuthModal } = useApp();
  const meta = ENTITY_META[entity];

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [parsing, setParsing] = useState(false);
  const [importing, setImporting] = useState(false);
  const [previewCols, setPreviewCols] = useState<string[]>([]);
  const [previewRows, setPreviewRows] = useState<Array<Record<string, string>>>([]);
  const [totalRows, setTotalRows] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{
    importedCount: number;
    skippedCount: number;
    errors: Array<{ row: number; message: string }>;
  } | null>(null);

  if (!open) return null;

  const resetState = () => {
    setSelectedFile(null);
    setPreviewCols([]);
    setPreviewRows([]);
    setTotalRows(0);
    setError(null);
    setResult(null);
  };

  const handleClose = () => {
    resetState();
    onClose();
  };

  const handleFilePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setResult(null);

    if (!file.name.toLowerCase().endsWith(".xlsx")) {
      setError("Please select a valid .xlsx Excel workbook (or download our template first).");
      return;
    }

    setSelectedFile(file);
    setParsing(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("entity", entity);
      fd.append("preview", "1");
      const res = await fetch("/api/excel/import", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Unable to read Excel workbook.");
      setTotalRows(data.totalRows ?? 0);
      setPreviewCols((data.columns ?? []).slice(0, 7));
      setPreviewRows(data.previewRows ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to parse .xlsx file.");
      setSelectedFile(null);
      setPreviewRows([]);
      setTotalRows(0);
    } finally {
      setParsing(false);
    }
  };

  const handleCommitImport = async () => {
    if (!selectedFile) return;
    setImporting(true);
    setError(null);
    try {
      const fd = new FormData();
      fd.append("file", selectedFile);
      fd.append("entity", entity);
      const res = await fetch("/api/excel/import", { method: "POST", body: fd });
      const data = await res.json();
      if (res.status === 401) {
        openAuthModal();
        return;
      }
      if (!res.ok) throw new Error(data.error || "Excel import failed.");
      setResult(data);
      if (data.importedCount > 0) {
        toast(`Imported ${data.importedCount} record(s) from Excel`, {
          description:
            data.skippedCount > 0
              ? `${data.skippedCount} row(s) skipped due to validation rules.`
              : `Workbook "${selectedFile.name}" synced to PostgreSQL & audit ledger.`,
          tone: data.skippedCount > 0 ? "warning" : "success",
        });
        onImported();
      } else {
        toast("No rows imported", {
          description: "Inspect the row validation feedback below.",
          tone: "warning",
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Excel upload denied.");
    } finally {
      setImporting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-xs"
      onClick={handleClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-900 px-6 py-4 text-white">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-600 text-white">
              <FileSpreadsheet className="h-4.5 w-4.5" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold tracking-tight">{meta.title}</h2>
              <p className="text-xs text-slate-300">{meta.subtitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
          {/* Step 1: Download official Excel template */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 text-xs">
            <div>
              <p className="font-bold text-emerald-950">
                Step 1: Download Formatted Excel Template (.xlsx)
              </p>
              <p className="mt-0.5 text-emerald-800">
                Includes green required columns, verified sample rows &amp; a live{" "}
                <code>Instructions_&amp;_Codes</code> sheet.
              </p>
            </div>
            <a
              href={`/api/excel/template?entity=${entity}`}
              download={`civitasroll-${entity}-import-template.xlsx`}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-emerald-800"
            >
              <Download className="h-3.5 w-3.5" />
              Download Template (.xlsx)
            </a>
          </div>

          {/* Step 2: Upload .xlsx workbook */}
          <div className="rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50/70 p-6 text-center transition-colors hover:border-blue-400 hover:bg-blue-50/30">
            <FileSpreadsheet className="mx-auto h-9 w-9 text-emerald-600" />
            <p className="mt-2 text-sm font-bold text-slate-900">
              {selectedFile
                ? `${selectedFile.name} (${(selectedFile.size / 1024).toFixed(1)} KB)`
                : "Step 2: Select an Excel (.xlsx) Workbook to Upload"}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Required columns: <span className="font-mono text-[11px]">{meta.requiredHint}</span>
            </p>
            <p className="mt-0.5 text-[11px] text-slate-400">
              Supports up to 200 rows per batch · Also accepts re-uploaded CivitasRoll exported Excel sheets
            </p>
            <div className="mt-4 flex items-center justify-center gap-2">
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800">
                <Upload className="h-3.5 w-3.5" />
                {parsing
                  ? "Reading Workbook..."
                  : selectedFile
                  ? "Choose Different .xlsx File"
                  : "Browse .xlsx File"}
                <input
                  type="file"
                  accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                  onChange={handleFilePick}
                  className="hidden"
                />
              </label>
              {selectedFile && (
                <button
                  type="button"
                  onClick={resetState}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100"
                >
                  Clear
                </button>
              )}
            </div>
          </div>

          {error && (
            <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800">
              <AlertCircle className="h-4 w-4 shrink-0" />
              {error}
            </div>
          )}

          {/* Live parsed preview */}
          {previewRows.length > 0 && (
            <div className="overflow-hidden rounded-xl border border-slate-200">
              <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-800">
                <span>
                  Previewing first {previewRows.length} of{" "}
                  <strong className="font-mono text-blue-700">{totalRows}</strong> rows detected in
                  Excel sheet
                </span>
                <span className="font-mono text-[10px] text-slate-500">
                  Showing {previewCols.length} columns
                </span>
              </div>
              <div className="max-h-52 overflow-auto">
                <table className="w-full text-left text-[11px]">
                  <thead className="sticky top-0 bg-white text-[10px] font-bold uppercase tracking-wider text-slate-500 shadow-2xs">
                    <tr>
                      <th className="px-2.5 py-2">#</th>
                      {previewCols.map((col) => (
                        <th key={col} className="whitespace-nowrap px-2.5 py-2">
                          {col}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {previewRows.map((row, idx) => (
                      <tr key={idx} className="hover:bg-slate-50">
                        <td className="px-2.5 py-1.5 font-mono text-slate-400">{idx + 1}</td>
                        {previewCols.map((col) => (
                          <td
                            key={col}
                            className="max-w-[160px] truncate px-2.5 py-1.5 text-slate-700"
                          >
                            {row[col] || "—"}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Commit Result */}
          {result && (
            <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs">
              <div className="flex flex-wrap items-center gap-4">
                <span className="inline-flex items-center gap-1.5 font-bold text-emerald-700">
                  <CheckCircle2 className="h-4 w-4" />
                  {result.importedCount} imported successfully
                </span>
                {result.skippedCount > 0 && (
                  <span className="inline-flex items-center gap-1.5 font-bold text-rose-700">
                    <AlertCircle className="h-4 w-4" />
                    {result.skippedCount} skipped
                  </span>
                )}
              </div>
              {result.errors.length > 0 && (
                <ul className="max-h-32 space-y-1 overflow-y-auto border-t border-slate-200 pt-2 text-[11px] text-rose-700">
                  {result.errors.map((e, i) => (
                    <li key={i}>
                      <strong>Row {e.row}:</strong> {e.message}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2.5 border-t border-slate-200 bg-slate-50 px-6 py-3.5">
          <button
            type="button"
            onClick={handleClose}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            Close
          </button>
          <button
            type="button"
            disabled={importing || parsing || !selectedFile || totalRows === 0}
            onClick={handleCommitImport}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-5 py-2 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
          >
            <Upload className="h-3.5 w-3.5" />
            {importing
              ? "Importing Excel Batch..."
              : `Import ${totalRows || ""} Row${totalRows === 1 ? "" : "s"} to DB`}
          </button>
        </div>
      </div>
    </div>
  );
}

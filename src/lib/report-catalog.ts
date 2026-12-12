export type ReportSlug =
  | "voters-roll"
  | "constituencies-summary"
  | "polling-stations"
  | "nadra-compliance"
  | "biometrics-audit"
  | "overseas-voters"
  | "disability-pwd"
  | "transfer-petitions"
  | "deceased-roll"
  | "family-frc"
  | "hygiene-anomalies"
  | "audit-ledger"
  | "analytics-summary";

export type ReportOrientation = "portrait" | "landscape";
export type ReportFormat = "json" | "pdf" | "xlsx";

export interface ReportCatalogItem {
  slug: ReportSlug;
  code: string;
  title: string;
  subtitle: string;
  category: "Electoral Roll" | "Verification & Biometrics" | "Demographics & Special" | "Operations & Compliance";
  defaultOrientation: ReportOrientation;
  description: string;
  filters: Array<"constituency" | "status" | "nadraStatus" | "residency" | "disability" | "transferStatus" | "entityType" | "stationStatus" | "region" | "search">;
}

export interface ReportColumnDef {
  key: string;
  header: string;
  pdfHeader?: string;
  widthPct: number;
  excelWidth: number;
  align?: "left" | "center" | "right";
  hideInPortrait?: boolean;
  mono?: boolean;
}

export interface ReportKpiItem {
  label: string;
  value: string;
  sub?: string;
  tone?: "default" | "emerald" | "blue" | "amber" | "rose" | "violet" | "indigo";
}

export interface ReportDataset {
  slug: ReportSlug;
  code: string;
  title: string;
  subtitle: string;
  category: string;
  orientation: ReportOrientation;
  printedBy: string;
  printedByRole: string;
  printedByBadge: string;
  printedAt: string;
  printedAtIso: string;
  filterSummary: string;
  recordCount: number;
  verificationDigest: string;
  summaryKpis: ReportKpiItem[];
  columns: ReportColumnDef[];
  rows: Array<Record<string, string | number>>;
  totalsRow?: Record<string, string | number>;
  notes: string[];
}

export const REPORT_CATALOG: ReportCatalogItem[] = [
  {
    slug: "voters-roll",
    code: "ECP-RPT-01",
    title: "Master Voter Roll Report",
    subtitle: "Constituency-indexed CNIC voter registry with addresses, NADRA, biometrics & status",
    category: "Electoral Roll",
    defaultOrientation: "landscape",
    description:
      "Complete electoral roll report displaying CNIC, Issue/Expiry, NADRA verification, Face/Thumb status, House # & Street #, Mobile, Education, Business, NTN, Family/Voter counts & status. Excel download includes all 53 columns.",
    filters: ["constituency", "status", "nadraStatus", "residency", "disability", "search"],
  },
  {
    slug: "constituencies-summary",
    code: "ECP-RPT-02",
    title: "Constituency Summary & Coverage Report",
    subtitle: "Provincial seat statistics, target coverage, verification rate, booths & turnout",
    category: "Electoral Roll",
    defaultOrientation: "landscape",
    description:
      "Executive comparison across National Assembly (NA), Provincial Assembly (PP/PS/PK), and Municipal seats with totals row, Returning Officers, gender split, NADRA %, overseas & disability counts.",
    filters: ["region", "search"],
  },
  {
    slug: "polling-stations",
    code: "ECP-RPT-03",
    title: "Polling Stations & Booth Capacity Report",
    subtitle: "Precinct venue readiness, presiding officers, capacity utilization, ADA ramps & EVMs",
    category: "Operations & Compliance",
    defaultOrientation: "landscape",
    description:
      "Operational readiness matrix for all polling stations with assigned elector load, utilization percentage, EVM allocation, wheelchair accessibility, and maintenance inspection tracking.",
    filters: ["constituency", "stationStatus", "search"],
  },
  {
    slug: "nadra-compliance",
    code: "ECP-RPT-04",
    title: "NADRA Verification & Expired CNIC Report",
    subtitle: "Smart CNIC issue/expiry status, lifetime validity & NADRA Verisys tracking receipts",
    category: "Verification & Biometrics",
    defaultOrientation: "landscape",
    description:
      "Tracks 13-digit Pakistan CNIC verification status, expired card renewal alerts, gender check-digit mismatches, lifetime senior CNICs, and NADRA Verisys tracking reference numbers.",
    filters: ["constituency", "nadraStatus", "search"],
  },
  {
    slug: "biometrics-audit",
    code: "ECP-RPT-05",
    title: "Face & Thumb Biometric Audit Report",
    subtitle: "Dual-modality recognition scores, finger types & SHA-256 template verification",
    category: "Verification & Biometrics",
    defaultOrientation: "landscape",
    description:
      "Comprehensive biometric compliance roll showing Facial Recognition confidence %, Thumb/Fingerprint minutiae match %, finger captured, template hash prefixes, and last sync timestamp.",
    filters: ["constituency", "search"],
  },
  {
    slug: "overseas-voters",
    code: "ECP-RPT-06",
    title: "Overseas Pakistani Voters Report (Abroad)",
    subtitle: "Electors currently residing outside Pakistan indexed by country, city & constituency",
    category: "Demographics & Special",
    defaultOrientation: "landscape",
    description:
      "Directory of all voters currently living abroad detailing destination Country, City, foreign/current address, permanent Pakistani address, CNIC expiry, mobile contact & occupation.",
    filters: ["constituency", "search"],
  },
  {
    slug: "disability-pwd",
    code: "ECP-RPT-07",
    title: "Special Persons / Disability (معذوری) Report",
    subtitle: "Electors requiring wheelchair ramps, Braille ballots or priority polling accommodations",
    category: "Demographics & Special",
    defaultOrientation: "landscape",
    description:
      "Bilingual English/Urdu accommodation roll for polling day accessibility planning, including NADRA Special CNIC certificate numbers, disability classification, booth ramp readiness & officer notes.",
    filters: ["constituency", "search"],
  },
  {
    slug: "transfer-petitions",
    code: "ECP-RPT-08",
    title: "Vote Transfer Petitions Report (ECP Form-21)",
    subtitle: "Inter-constituency voter relocation requests, approvals & decision remarks",
    category: "Operations & Compliance",
    defaultOrientation: "landscape",
    description:
      "Full register of Form-21 relocation petitions displaying origin and destination constituencies, proof document reference, filer/reviewer names, review timestamps & status.",
    filters: ["transferStatus", "search"],
  },
  {
    slug: "deceased-roll",
    code: "ECP-RPT-09",
    title: "Deceased (Died) Archival Vital Roll",
    subtitle: "Archived elector records marked deceased per NADRA CRMS death certificates",
    category: "Demographics & Special",
    defaultOrientation: "portrait",
    description:
      "Statutory archival register of deceased electors excluded from ballot casting while preserved for electoral audit integrity, including Date of Death & CRMS Death Certificate numbers.",
    filters: ["constituency", "search"],
  },
  {
    slug: "family-frc",
    code: "ECP-RPT-10",
    title: "CNIC Family Tree (NADRA FRC) Report",
    subtitle: "Household family registration groups linking CNIC/B-Form members to primary voters",
    category: "Electoral Roll",
    defaultOrientation: "landscape",
    description:
      "Relational listing of NADRA FRC family records showing primary elector, FRC #, member CNIC / B-Form, relationship, age, voter eligibility, disability, overseas location & deceased flag.",
    filters: ["constituency", "search"],
  },
  {
    slug: "hygiene-anomalies",
    code: "ECP-RPT-11",
    title: "Roll Hygiene & Duplicate Anomaly Report",
    subtitle: "Automated exceptions: shared mobile numbers, expired CNICs & flagged voter entries",
    category: "Verification & Biometrics",
    defaultOrientation: "portrait",
    description:
      "Consolidated data-quality exception report highlighting duplicate cross-constituency mobile clusters, expired CNIC cards, and officer-flagged records requiring adjudication.",
    filters: ["constituency"],
  },
  {
    slug: "audit-ledger",
    code: "ECP-RPT-12",
    title: "Immutable SHA-256 Audit Ledger Report",
    subtitle: "Tamper-evident chronological governance log of all system actions & exports",
    category: "Operations & Compliance",
    defaultOrientation: "landscape",
    description:
      "Official compliance audit printout listing UTC timestamp, actor name, RBAC clearance role, action code, entity reference, event summary, and chained SHA-256 verification digest.",
    filters: ["entityType", "search"],
  },
  {
    slug: "analytics-summary",
    code: "ECP-RPT-13",
    title: "Executive Demographic & Analytics Summary",
    subtitle: "Consolidated breakdown: provinces, age cohorts, education, overseas countries & معذوری",
    category: "Demographics & Special",
    defaultOrientation: "portrait",
    description:
      "One-stop executive statistical brief consolidating national electorate composition across Gender, Age Brackets, Education Qualifications, Overseas Countries, Disability (معذوری) Categories, NTN Tax Status & NADRA Compliance.",
    filters: ["constituency"],
  },
];

export function getReportCatalogItem(slug: string): ReportCatalogItem | undefined {
  return REPORT_CATALOG.find((r) => r.slug === slug);
}

/**
 * Replaces non-Latin scripts cleanly for standard PDF Helvetica output while preserving readable bilingual intent.
 */
export function toPdfSafeText(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return "";
  return String(value)
    .replace(/معذوری/g, "Mazoori (PWD)")
    .replace(/جسمانی/g, "Physical")
    .replace(/بصارت کی/g, "Visual")
    .replace(/سماعت کی/g, "Hearing")
    .replace(/گویائی کی/g, "Speech")
    .replace(/ذہنی/g, "Intellectual")
    .replace(/متعدد معذوریاں/g, "Multiple")
    .replace(/دائیں انگوٹھا/g, "Right Thumb")
    .replace(/بائیں انگوٹھا/g, "Left Thumb")
    .replace(/وفات/g, "Deceased")
    .replace(/→/g, "->")
    .replace(/←/g, "<-")
    .replace(/↳/g, "->")
    .replace(/✓/g, "OK")
    .replace(/✗/g, "X")
    .replace(/•/g, "*")
    .replace(/·/g, "|")
    .replace(/—/g, "-")
    .replace(/–/g, "-")
    .replace(/…/g, "...")
    .replace(/[^\x20-\x7E]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

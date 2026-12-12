import ExcelJS from "exceljs";
import type {
  ConstituencyRecord,
  PollingStationRecord,
  VoterFamilyMemberRecord,
  VoterRecord,
} from "@/db/schema";
import type { ReportDataset, ReportOrientation } from "./report-catalog";

function applyA4PageSetup(
  sheet: ExcelJS.Worksheet,
  opts: {
    orientation: ReportOrientation;
    title: string;
    printedBy: string;
    printedAt: string;
    digest: string;
    headerRowIndex: number;
  }
) {
  // Paper size 9 = ISO A4 (210 × 297 mm)
  sheet.pageSetup = {
    paperSize: 9,
    orientation: opts.orientation,
    fitToPage: true,
    fitToWidth: 1,
    fitToHeight: 0,
    horizontalCentered: true,
    margins: {
      left: 0.35,
      right: 0.35,
      top: 0.72,
      bottom: 0.55,
      header: 0.25,
      footer: 0.22,
    },
    printTitlesRow: `${opts.headerRowIndex}:${opts.headerRowIndex}`,
  };

  const safeTitle = opts.title.replace(/&/g, "&&");
  const safeBy = opts.printedBy.replace(/&/g, "&&");
  const safeTime = opts.printedAt.replace(/&/g, "&&");

  // Native Excel print headers/footers: Printed by, Print time, and Page X of Y on TOP of every page
  sheet.headerFooter = {
    oddHeader: `&L&"Calibri,Bold"&8Printed by: ${safeBy}&C&"Calibri,Bold"&9CIVITASROLL PAKISTAN — ${safeTitle}&R&"Calibri,Regular"&8Print time: ${safeTime}\n&"Calibri,Bold"Page &P of &N`,
    oddFooter: `&L&8Revision 2026-R4 | Digest: ${opts.digest}&C&8Official Electoral Commission Report (A4 ${opts.orientation.toUpperCase()})&R&"Calibri,Bold"&8Page &P of &N`,
  };
}

function styleBannerBlock(
  sheet: ExcelJS.Worksheet,
  colCount: number,
  opts: {
    code: string;
    title: string;
    subtitle: string;
    printedBy: string;
    printedAt: string;
    orientation: ReportOrientation;
    filterSummary: string;
    digest: string;
    recordCount: number;
  }
) {
  const lastCol = Math.max(1, colCount);

  // Row 1: Top metadata line (Printed by | Print time | Page Size)
  const r1 = sheet.getRow(1);
  r1.height = 20;
  sheet.mergeCells(1, 1, 1, lastCol);
  const c1 = sheet.getCell(1, 1);
  c1.value = `Printed by: ${opts.printedBy}   |   Print time: ${opts.printedAt}   |   Format: A4 ${opts.orientation.toUpperCase()}   |   Records: ${opts.recordCount}`;
  c1.font = { name: "Calibri", size: 9.5, bold: true, color: { argb: "FF0F172A" } };
  c1.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF1F5F9" } };
  c1.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
  c1.border = { bottom: { style: "thin", color: { argb: "FFCBD5E1" } } };

  // Row 2: Sovereign Navy Masthead Title
  const r2 = sheet.getRow(2);
  r2.height = 28;
  sheet.mergeCells(2, 1, 2, lastCol);
  const c2 = sheet.getCell(2, 1);
  c2.value = `ELECTION COMMISSION · CIVITASROLL PAKISTAN  [${opts.code}] — ${opts.title}`;
  c2.font = { name: "Calibri", size: 13.5, bold: true, color: { argb: "FFFFFFFF" } };
  c2.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0F172A" } };
  c2.alignment = { vertical: "middle", horizontal: "left", indent: 1 };

  // Row 3: Subtitle
  const r3 = sheet.getRow(3);
  r3.height = 18;
  sheet.mergeCells(3, 1, 3, lastCol);
  const c3 = sheet.getCell(3, 1);
  c3.value = opts.subtitle;
  c3.font = { name: "Calibri", size: 9.5, italic: true, color: { argb: "FFD1FAE5" } };
  c3.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1E293B" } };
  c3.alignment = { vertical: "middle", horizontal: "left", indent: 1 };

  // Row 4: Active Filters & Verification Digest
  const r4 = sheet.getRow(4);
  r4.height = 19;
  sheet.mergeCells(4, 1, 4, lastCol);
  const c4 = sheet.getCell(4, 1);
  c4.value = `Active Filters: ${opts.filterSummary}   |   SHA-256 Digest: ${opts.digest}`;
  c4.font = { name: "Calibri", size: 9, color: { argb: "FF334155" } };
  c4.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF8FAFC" } };
  c4.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
  c4.border = { bottom: { style: "medium", color: { argb: "FF059669" } } };

  // Row 5: Blank spacer
  sheet.getRow(5).height = 8;
}

export async function generateReportExcel(
  dataset: ReportDataset,
  extraFullVotersSheet?: {
    voters: VoterRecord[];
    constMap: Map<number, ConstituencyRecord>;
    stationMap: Map<number, PollingStationRecord>;
  }
): Promise<Uint8Array> {
  const wb = new ExcelJS.Workbook();
  wb.creator = `${dataset.printedBy} (${dataset.printedByBadge})`;
  wb.created = new Date(dataset.printedAtIso);
  wb.company = "CivitasRoll Pakistan · Election Commission";
  wb.title = `${dataset.code} - ${dataset.title}`;

  const sheetName = dataset.title.replace(/[\\/*?:[\]]/g, "").slice(0, 31) || "Report";
  const sheet = wb.addWorksheet(sheetName, {
    views: [{ state: "frozen", ySplit: 6 }],
  });

  const printedByFull = `${dataset.printedBy} (${dataset.printedByBadge} · ${dataset.printedByRole})`;
  styleBannerBlock(sheet, dataset.columns.length, {
    code: dataset.code,
    title: dataset.title,
    subtitle: dataset.subtitle,
    printedBy: printedByFull,
    printedAt: dataset.printedAt,
    orientation: dataset.orientation,
    filterSummary: dataset.filterSummary,
    digest: dataset.verificationDigest,
    recordCount: dataset.recordCount,
  });

  // Set column widths
  dataset.columns.forEach((col, i) => {
    sheet.getColumn(i + 1).width = col.excelWidth;
  });

  // Row 6: Table headers
  const headerRow = sheet.getRow(6);
  headerRow.height = 24;
  dataset.columns.forEach((col, i) => {
    const cell = headerRow.getCell(i + 1);
    cell.value = col.header;
    cell.font = { name: "Calibri", size: 9.5, bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1D4ED8" } };
    cell.alignment = {
      vertical: "middle",
      horizontal: col.align ?? "left",
      wrapText: true,
    };
    cell.border = {
      top: { style: "thin", color: { argb: "FF0F172A" } },
      bottom: { style: "medium", color: { argb: "FF0F172A" } },
      left: { style: "thin", color: { argb: "FF3B82F6" } },
      right: { style: "thin", color: { argb: "FF3B82F6" } },
    };
  });

  // Data rows
  dataset.rows.forEach((rowObj, rIdx) => {
    const row = sheet.getRow(7 + rIdx);
    row.height = 19;
    const isEven = rIdx % 2 === 1;
    dataset.columns.forEach((col, cIdx) => {
      const cell = row.getCell(cIdx + 1);
      const rawVal = rowObj[col.key] ?? "";
      cell.value = rawVal;
      cell.font = {
        name: col.mono ? "Consolas" : "Calibri",
        size: 9,
        color: { argb: "FF1E293B" },
      };
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: isEven ? "FFF8FAFC" : "FFFFFFFF" },
      };
      cell.alignment = {
        vertical: "middle",
        horizontal: col.align ?? "left",
        wrapText: false,
      };
      cell.border = {
        bottom: { style: "hair", color: { argb: "FFCBD5E1" } },
        left: { style: "hair", color: { argb: "FFE2E8F0" } },
        right: { style: "hair", color: { argb: "FFE2E8F0" } },
      };

      const upper = String(rawVal).toUpperCase();
      if (["VERIFIED", "READY", "APPROVED", "RAMP READY", "VALID", "VOTER"].includes(upper)) {
        cell.font = { ...cell.font, bold: true, color: { argb: "FF065F46" } };
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFECFDF5" } };
      } else if (["EXPIRED", "FLAGGED", "MISMATCH", "REJECTED", "NEEDS RAMP", "HIGH"].includes(upper)) {
        cell.font = { ...cell.font, bold: true, color: { argb: "FF9F1239" } };
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFFF1F2" } };
      } else if (["PENDING", "INSPECTION", "MEDIUM"].includes(upper)) {
        cell.font = { ...cell.font, bold: true, color: { argb: "FF92400E" } };
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFFFBEB" } };
      } else if (upper === "TRANSFERRED") {
        cell.font = { ...cell.font, bold: true, color: { argb: "FF0369A1" } };
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF0F9FF" } };
      } else if (upper === "DECEASED") {
        cell.font = { ...cell.font, bold: true, color: { argb: "FFFFFFFF" } };
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF27272A" } };
      }
    });
  });

  // Optional totals row
  if (dataset.totalsRow) {
    const tRow = sheet.getRow(7 + dataset.rows.length);
    tRow.height = 22;
    dataset.columns.forEach((col, cIdx) => {
      const cell = tRow.getCell(cIdx + 1);
      cell.value = dataset.totalsRow?.[col.key] ?? "";
      cell.font = { name: "Calibri", size: 9.5, bold: true, color: { argb: "FF0F172A" } };
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE2E8F0" } };
      cell.alignment = { vertical: "middle", horizontal: col.align ?? "left" };
      cell.border = {
        top: { style: "medium", color: { argb: "FF0F172A" } },
        bottom: { style: "double", color: { argb: "FF0F172A" } },
      };
    });
  }

  // AutoFilter
  if (dataset.rows.length > 0) {
    sheet.autoFilter = {
      from: { row: 6, column: 1 },
      to: { row: 6 + dataset.rows.length, column: dataset.columns.length },
    };
  }

  // Summary KPIs companion sheet
  const kpiSheet = wb.addWorksheet("Executive_Summary");
  kpiSheet.getColumn(1).width = 30;
  kpiSheet.getColumn(2).width = 24;
  kpiSheet.getColumn(3).width = 50;
  kpiSheet.addRow(["CIVITASROLL PAKISTAN — REPORT METADATA & SUMMARY KPIs"]).font = {
    size: 13,
    bold: true,
    color: { argb: "FF0F172A" },
  };
  kpiSheet.addRow(["Report Code", dataset.code, dataset.title]);
  kpiSheet.addRow(["Printed By", printedByFull, ""]);
  kpiSheet.addRow(["Print Time", dataset.printedAt, ""]);
  kpiSheet.addRow(["Page Format", `A4 ${dataset.orientation.toUpperCase()}`, "Native Excel Page &P of &N configured"]);
  kpiSheet.addRow(["Active Filters", dataset.filterSummary, ""]);
  kpiSheet.addRow(["Verification Digest", dataset.verificationDigest, "SHA-256 checksum"]);
  kpiSheet.addRow([]);
  const kh = kpiSheet.addRow(["KPI Metric", "Value", "Category"]);
  kh.font = { bold: true, color: { argb: "FFFFFFFF" } };
  kh.eachCell((cell) => {
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0F172A" } };
  });
  for (const k of dataset.summaryKpis) {
    kpiSheet.addRow([k.label, k.value, dataset.category]);
  }
  applyA4PageSetup(kpiSheet, {
    orientation: "portrait",
    title: `${dataset.title} — Summary`,
    printedBy: printedByFull,
    printedAt: dataset.printedAt,
    digest: dataset.verificationDigest,
    headerRowIndex: 9,
  });

  // Optional 53-Column Complete Sheet for Voters Roll exports
  if (extraFullVotersSheet) {
    appendFull53ColumnVoterSheet(wb, {
      rows: extraFullVotersSheet.voters,
      constMap: extraFullVotersSheet.constMap,
      stationMap: extraFullVotersSheet.stationMap,
      printedBy: printedByFull,
      printedAt: dataset.printedAt,
      orientation: dataset.orientation,
      filterSummary: dataset.filterSummary,
      digest: dataset.verificationDigest,
      sheetName: "Full_53_Col_Voter_Roll",
    });
  }

  applyA4PageSetup(sheet, {
    orientation: dataset.orientation,
    title: dataset.title,
    printedBy: printedByFull,
    printedAt: dataset.printedAt,
    digest: dataset.verificationDigest,
    headerRowIndex: 6,
  });

  const buffer = await wb.xlsx.writeBuffer();
  return new Uint8Array(buffer);
}

const FULL_53_HEADERS = [
  "CNIC Number",
  "CNIC Issue Date",
  "CNIC Expiry Date",
  "Lifetime CNIC",
  "NADRA Status",
  "NADRA Tracking ID",
  "Face Recognition",
  "Face Score %",
  "Thumb Recognition",
  "Thumb Score %",
  "Vote Serial / EPIC ID",
  "Full Name",
  "Father / Guardian Name",
  "Date of Birth",
  "Age",
  "Gender",
  "Mobile Number",
  "Email",
  "NTN Number",
  "Tax Filer",
  "Education Level",
  "Education Detail",
  "Occupation",
  "Business Name",
  "House #",
  "Street #",
  "Sector / Block",
  "Permanent Address",
  "Current Address",
  "Postal Code",
  "FRC Family #",
  "Family Members",
  "Voter Members",
  "Member From Date",
  "Disability (معذوری)",
  "Disability Type",
  "Disability Cert #",
  "Residency (Pakistan/Abroad)",
  "Abroad Country",
  "Abroad City",
  "Deceased (Died)",
  "Date of Death",
  "Death Certificate #",
  "Roll Status",
  "Moved From Constituency",
  "Constituency Code",
  "Constituency Name",
  "Province / Region",
  "Polling Station Code",
  "Polling Station Name",
  "Ward / UC",
  "Block / Part",
  "Serial",
];

function appendFull53ColumnVoterSheet(
  wb: ExcelJS.Workbook,
  opts: {
    rows: VoterRecord[];
    constMap: Map<number, ConstituencyRecord>;
    stationMap: Map<number, PollingStationRecord>;
    printedBy: string;
    printedAt: string;
    orientation: ReportOrientation;
    filterSummary: string;
    digest: string;
    sheetName: string;
  }
) {
  const sheet = wb.addWorksheet(opts.sheetName, {
    views: [{ state: "frozen", xSplit: 2, ySplit: 6 }],
  });

  styleBannerBlock(sheet, FULL_53_HEADERS.length, {
    code: "ECP-ROLL-53",
    title: "Complete 53-Column Pakistan CNIC Master Voter List",
    subtitle: "Full official Excel data export including Urdu معذوری, NADRA, biometrics, addresses & tax data",
    printedBy: opts.printedBy,
    printedAt: opts.printedAt,
    orientation: opts.orientation,
    filterSummary: opts.filterSummary,
    digest: opts.digest,
    recordCount: opts.rows.length,
  });

  const hRow = sheet.getRow(6);
  hRow.height = 24;
  FULL_53_HEADERS.forEach((h, idx) => {
    sheet.getColumn(idx + 1).width = Math.max(12, Math.min(34, h.length + 5));
    const cell = hRow.getCell(idx + 1);
    cell.value = h;
    cell.font = { name: "Calibri", size: 9, bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0F172A" } };
    cell.alignment = { vertical: "middle", horizontal: "left", wrapText: true };
  });

  opts.rows.forEach((v, rIdx) => {
    const c = opts.constMap.get(v.constituencyId);
    const s = v.pollingStationId ? opts.stationMap.get(v.pollingStationId) : null;
    const vals = [
      v.cnicNumber,
      v.cnicIssueDate,
      v.cnicIsLifetime ? "LIFETIME" : v.cnicExpiryDate,
      v.cnicIsLifetime ? "YES" : "NO",
      v.nadraStatus,
      v.nadraTrackingId ?? "",
      v.faceBiometricStatus,
      v.faceMatchScore ? Number(v.faceMatchScore) : "",
      v.thumbBiometricStatus,
      v.thumbMatchScore ? Number(v.thumbMatchScore) : "",
      v.epicNumber,
      v.fullName,
      v.guardianName,
      v.dateOfBirth,
      v.age,
      v.gender,
      v.phone,
      v.email ?? "",
      v.ntnNumber ?? "",
      v.isTaxFiler ? "YES" : "NO",
      v.educationLevel,
      v.educationDetail ?? "",
      v.occupation ?? "",
      v.businessName ?? "",
      v.houseNumber,
      v.streetNumber,
      v.sectorOrBlock ?? "",
      v.permanentAddress,
      v.currentAddress,
      v.postalCode,
      v.cnicFamilyNumber,
      v.familyMembersCount,
      v.voterMembersCount,
      v.memberFromDate,
      v.hasDisability ? "YES" : "NO",
      v.disabilityType ?? "NONE",
      v.disabilityCertificateNo ?? "",
      v.residencyStatus,
      v.abroadCountry ?? "",
      v.abroadCity ?? "",
      v.isDeceased ? "YES" : "NO",
      v.dateOfDeath ?? "",
      v.deathCertificateNo ?? "",
      v.status,
      v.previousConstituencyCode ?? "",
      c?.code ?? "",
      c?.name ?? "",
      c?.stateOrRegion ?? "",
      s?.stationCode ?? "",
      s?.name ?? "",
      s?.wardNumber ?? "",
      v.partNumber,
      v.serialNumber,
    ];
    const row = sheet.getRow(7 + rIdx);
    row.values = vals;
    row.height = 18;
    if (rIdx % 2 === 1) {
      row.eachCell((cell) => {
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF8FAFC" } };
      });
    }
  });

  if (opts.rows.length > 0) {
    sheet.autoFilter = {
      from: { row: 6, column: 1 },
      to: { row: 6 + opts.rows.length, column: FULL_53_HEADERS.length },
    };
  }

  applyA4PageSetup(sheet, {
    orientation: opts.orientation,
    title: "Complete 53-Column Voter Roll",
    printedBy: opts.printedBy,
    printedAt: opts.printedAt,
    digest: opts.digest,
    headerRowIndex: 6,
  });
}

export async function generateVoterCardExcel(opts: {
  voter: VoterRecord;
  constituency: ConstituencyRecord | null;
  station: PollingStationRecord | null;
  familyMembers: VoterFamilyMemberRecord[];
  printedBy: string;
  printedAt: string;
  orientation: ReportOrientation;
  privacyMasked?: boolean;
  displayCnic: string;
  displayPhone: string;
  digest: string;
}): Promise<Uint8Array> {
  const { voter, constituency, station, familyMembers, privacyMasked } = opts;
  const wb = new ExcelJS.Workbook();
  wb.creator = opts.printedBy;
  wb.created = new Date();
  wb.title = `e-CNIC Dossier - ${voter.fullName}`;

  const sheet = wb.addWorksheet("Voter_eCNIC_Dossier", {
    views: [{ state: "frozen", ySplit: 6 }],
  });
  sheet.getColumn(1).width = 24;
  sheet.getColumn(2).width = 38;
  sheet.getColumn(3).width = 24;
  sheet.getColumn(4).width = 38;

  styleBannerBlock(sheet, 4, {
    code: privacyMasked ? "ECP-SLIP-8300" : "ECP-DOSSIER",
    title: privacyMasked
      ? `Public Voter Verification Slip — ${voter.fullName}`
      : `Official Smart Voter Dossier & e-CNIC — ${voter.fullName}`,
    subtitle: `${opts.displayCnic} · ${constituency?.code ?? "-"} ${constituency?.name ?? ""}`,
    printedBy: opts.printedBy,
    printedAt: opts.printedAt,
    orientation: opts.orientation,
    filterSummary: privacyMasked
      ? "Public 8300 privacy-masked verification copy"
      : `Complete officer dossier incl. FRC ${voter.cnicFamilyNumber} (${familyMembers.length} linked family members)`,
    digest: opts.digest,
    recordCount: 1,
  });

  const hRow = sheet.getRow(6);
  hRow.height = 22;
  ["Attribute", "Recorded Value", "Attribute", "Recorded Value"].forEach((lbl, i) => {
    const cell = hRow.getCell(i + 1);
    cell.value = lbl;
    cell.font = { bold: true, size: 9.5, color: { argb: "FFFFFFFF" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1D4ED8" } };
    cell.alignment = { vertical: "middle" };
  });

  const pairs: Array<[string, string | number, string, string | number]> = [
    ["Elector Legal Name", voter.fullName, "Father / Guardian Name", voter.guardianName],
    ["CNIC Number", opts.displayCnic, "Vote Serial / EPIC ID", voter.epicNumber],
    [
      "CNIC Issue / Expiry",
      `${voter.cnicIssueDate} → ${voter.cnicIsLifetime ? "LIFETIME" : voter.cnicExpiryDate}`,
      "NADRA Status & Ref",
      `${voter.nadraStatus}${voter.nadraTrackingId ? ` (${voter.nadraTrackingId})` : ""}`,
    ],
    ["Date of Birth", voter.dateOfBirth, "Age / Gender", `${voter.age} yrs · ${voter.gender}`],
    ["Mobile Number", opts.displayPhone, "Roll Status", voter.status],
    [
      "Constituency",
      constituency ? `${constituency.code} — ${constituency.name}` : "-",
      "Province / Region",
      constituency?.stateOrRegion ?? "-",
    ],
    [
      "Polling Station",
      station ? `${station.stationCode} — ${station.name}` : "Unassigned",
      "Ward / Block / Serial",
      `${station?.wardNumber ?? "-"} · ${voter.partNumber} · #${voter.serialNumber}`,
    ],
    [
      "Face Recognition",
      `${voter.faceBiometricStatus}${voter.faceMatchScore ? ` (${voter.faceMatchScore}%)` : ""}`,
      "Thumb Recognition",
      `${voter.thumbBiometricStatus}${voter.thumbMatchScore ? ` (${voter.thumbMatchScore}% · ${voter.thumbFingerType ?? "Thumb"})` : ""}`,
    ],
    [
      "Member From Date",
      voter.memberFromDate,
      "Family / Voter Members",
      `${voter.voterMembersCount} Voters / ${voter.familyMembersCount} Family (${voter.cnicFamilyNumber})`,
    ],
    [
      "Residency Status",
      voter.residencyStatus === "ABROAD"
        ? `ABROAD — ${voter.abroadCity ?? ""}, ${voter.abroadCountry ?? ""}`
        : "Currently in Pakistan",
      "Disability (معذوری)",
      voter.hasDisability
        ? `YES — ${voter.disabilityType ?? "Special"} (${voter.disabilityCertificateNo ?? "No Cert"})`
        : "None",
    ],
    [
      "Vote Transfer Provenance",
      voter.previousConstituencyCode
        ? `Moved from ${voter.previousConstituencyCode} (${voter.previousConstituencyName ?? ""})`
        : "Original Constituency",
      "Vital Status (Died)",
      voter.isDeceased
        ? `DECEASED (DOD: ${voter.dateOfDeath ?? "-"}, Cert: ${voter.deathCertificateNo ?? "-"})`
        : "Living / Active",
    ],
  ];

  if (!privacyMasked) {
    pairs.push(
      ["House # / Street #", `H# ${voter.houseNumber}, St# ${voter.streetNumber}`, "Sector / Postal Code", `${voter.sectorOrBlock ?? "-"} · ${voter.postalCode}`],
      ["Permanent Address", voter.permanentAddress || voter.address, "Current Address", voter.currentAddress || voter.address],
      ["Education Level", `${voter.educationLevel}${voter.educationDetail ? ` — ${voter.educationDetail}` : ""}`, "Business / Occupation", `${voter.businessName ?? "Not declared"}${voter.occupation ? ` (${voter.occupation})` : ""}`],
      ["NTN Number", voter.ntnNumber ? `${voter.ntnNumber} (${voter.isTaxFiler ? "Active ATL Filer" : "Non-Filer"})` : "Not registered", "Email", voter.email ?? "Not provided"]
    );
  }

  pairs.forEach((p, idx) => {
    const row = sheet.getRow(7 + idx);
    row.height = 20;
    p.forEach((val, ci) => {
      const cell = row.getCell(ci + 1);
      cell.value = val;
      const isLabel = ci === 0 || ci === 2;
      cell.font = { size: 9.5, bold: isLabel, color: { argb: isLabel ? "FF334155" : "FF0F172A" } };
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: isLabel ? "FFF1F5F9" : "FFFFFFFF" },
      };
      cell.alignment = { vertical: "middle", wrapText: true };
      cell.border = {
        bottom: { style: "thin", color: { argb: "FFE2E8F0" } },
        right: { style: "thin", color: { argb: "FFE2E8F0" } },
      };
    });
  });

  applyA4PageSetup(sheet, {
    orientation: opts.orientation,
    title: `e-CNIC Dossier — ${voter.fullName}`,
    printedBy: opts.printedBy,
    printedAt: opts.printedAt,
    digest: opts.digest,
    headerRowIndex: 6,
  });

  if (!privacyMasked && familyMembers.length > 0) {
    const famSheet = wb.addWorksheet("CNIC_Family_Members_FRC", {
      views: [{ state: "frozen", ySplit: 6 }],
    });
    const famHeaders = ["#", "Relation", "Full Name", "CNIC / B-Form", "DOB", "Age", "Gender", "Is Voter", "Disability (معذوری)", "Deceased", "Residency", "Abroad Location", "Mobile"];
    styleBannerBlock(famSheet, famHeaders.length, {
      code: "ECP-FRC-TREE",
      title: `NADRA FRC Family Tree — ${voter.fullName} (${voter.cnicFamilyNumber})`,
      subtitle: `${voter.voterMembersCount} Registered Voters out of ${voter.familyMembersCount} Total Family Members`,
      printedBy: opts.printedBy,
      printedAt: opts.printedAt,
      orientation: "landscape",
      filterSummary: `Primary CNIC: ${voter.cnicNumber}`,
      digest: opts.digest,
      recordCount: familyMembers.length,
    });
    const fh = famSheet.getRow(6);
    fh.height = 22;
    famHeaders.forEach((h, i) => {
      famSheet.getColumn(i + 1).width = Math.max(11, h.length + 6);
      const cell = fh.getCell(i + 1);
      cell.value = h;
      cell.font = { bold: true, size: 9, color: { argb: "FFFFFFFF" } };
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0F172A" } };
    });
    familyMembers.forEach((m, i) => {
      famSheet.addRow([
        i + 1, m.relation, m.fullName, m.cnicNumber, m.dateOfBirth ?? "", m.age ?? "",
        m.gender, m.isVoter ? "YES" : "NO", m.hasDisability ? "YES" : "NO",
        m.isDeceased ? "YES" : "NO", m.residencyStatus, m.abroadLocation ?? "", m.mobileNumber ?? "",
      ]);
    });
    applyA4PageSetup(famSheet, {
      orientation: "landscape",
      title: `FRC Family Tree — ${voter.cnicFamilyNumber}`,
      printedBy: opts.printedBy,
      printedAt: opts.printedAt,
      digest: opts.digest,
      headerRowIndex: 6,
    });
  }

  const buf = await wb.xlsx.writeBuffer();
  return new Uint8Array(buf);
}

export async function generateImportTemplateExcel(
  entity: "voters" | "constituencies" | "polling-stations" | "family-members" | "transfers",
  constituencyCodes: Array<{ code: string; name: string; region: string }>
): Promise<Uint8Array> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "CivitasRoll Pakistan";
  wb.created = new Date();

  const dataSheet = wb.addWorksheet("Import_Data", {
    views: [{ state: "frozen", ySplit: 1 }],
  });

  if (entity === "voters") {
    const cols = [
      { key: "cnicNumber", label: "cnicNumber", req: false, width: 18 },
      { key: "cnicIssueDate", label: "cnicIssueDate", req: false, width: 15 },
      { key: "cnicExpiryDate", label: "cnicExpiryDate", req: false, width: 15 },
      { key: "fullName", label: "fullName", req: true, width: 24 },
      { key: "guardianName", label: "guardianName", req: false, width: 24 },
      { key: "dateOfBirth", label: "dateOfBirth", req: true, width: 14 },
      { key: "gender", label: "gender", req: false, width: 11 },
      { key: "phone", label: "phone", req: true, width: 18 },
      { key: "email", label: "email", req: false, width: 24 },
      { key: "houseNumber", label: "houseNumber", req: false, width: 12 },
      { key: "streetNumber", label: "streetNumber", req: false, width: 12 },
      { key: "permanentAddress", label: "permanentAddress", req: true, width: 38 },
      { key: "currentAddress", label: "currentAddress", req: false, width: 38 },
      { key: "postalCode", label: "postalCode", req: false, width: 11 },
      { key: "ntnNumber", label: "ntnNumber", req: false, width: 14 },
      { key: "educationLevel", label: "educationLevel", req: false, width: 16 },
      { key: "occupation", label: "occupation", req: false, width: 18 },
      { key: "businessName", label: "businessName", req: false, width: 26 },
      { key: "memberFromDate", label: "memberFromDate", req: false, width: 15 },
      { key: "cnicFamilyNumber", label: "cnicFamilyNumber", req: false, width: 17 },
      { key: "familyMembersCount", label: "familyMembersCount", req: false, width: 18 },
      { key: "voterMembersCount", label: "voterMembersCount", req: false, width: 17 },
      { key: "hasDisability", label: "hasDisability", req: false, width: 14 },
      { key: "disabilityType", label: "disabilityType", req: false, width: 18 },
      { key: "residencyStatus", label: "residencyStatus", req: false, width: 16 },
      { key: "abroadCountry", label: "abroadCountry", req: false, width: 20 },
      { key: "abroadCity", label: "abroadCity", req: false, width: 14 },
      { key: "isDeceased", label: "isDeceased", req: false, width: 12 },
      { key: "dateOfDeath", label: "dateOfDeath", req: false, width: 14 },
      { key: "constituencyCode", label: "constituencyCode", req: true, width: 17 },
      { key: "status", label: "status", req: false, width: 13 },
    ];
    const hRow = dataSheet.getRow(1);
    hRow.height = 24;
    cols.forEach((c, i) => {
      dataSheet.getColumn(i + 1).width = c.width;
      const cell = hRow.getCell(i + 1);
      cell.value = c.label;
      cell.font = { bold: true, size: 9.5, color: { argb: "FFFFFFFF" } };
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: c.req ? "FF059669" : "FF0F172A" },
      };
      cell.alignment = { vertical: "middle" };
    });

    const c1 = constituencyCodes[0]?.code ?? "NA-48";
    const c2 = constituencyCodes[2]?.code ?? c1;
    const c3 = constituencyCodes[7]?.code ?? c1;
    dataSheet.addRow([
      "61101-7712301-1", "2021-04-10", "2031-04-10", "Hamza Raza Gillani", "Syed Raza Gillani",
      "1993-08-19", "MALE", "+92-300-7712301", "hamza.gillani@example.pk", "29-A", "St-14",
      "House 29-A, St-14, Sector F-8/3, Islamabad", "House 29-A, St-14, Sector F-8/3, Islamabad",
      "44000", "5120984-2", "MASTERS", "Business Owner", "Gillani Engineering Works",
      "2019-06-01", "FRC-611-77123", 5, 3, "NO", "NONE", "IN_PAKISTAN", "", "", "NO", "", c1, "VERIFIED",
    ]);
    dataSheet.addRow([
      "35202-7712302-2", "2022-01-18", "2032-01-18", "Maham Tariq Chaudhry", "Tariq Ali Chaudhry",
      "1997-03-11", "FEMALE", "+92-321-7712302", "maham.ch@example.pk", "104", "St-7",
      "House 104, St-7, Gulberg III, Lahore", "Marina Residence 402, Dubai, UAE",
      "54000", "6190441-5", "BACHELORS", "Software Engineer", "Emirates FinTech Solutions",
      "2021-02-15", "FRC-352-77124", 4, 3, "NO", "NONE", "ABROAD", "United Arab Emirates", "Dubai", "NO", "", c2, "PENDING",
    ]);
    dataSheet.addRow([
      "42301-7712303-3", "2019-11-24", "2029-11-24", "Farooq Ahmed Memon", "Abdul Qadir Memon",
      "1961-11-24", "MALE", "+92-333-7712303", "farooq.memon@example.pk", "12-C", "St-3",
      "House 12-C, St-3, Clifton Block 4, Karachi", "House 12-C, St-3, Clifton Block 4, Karachi",
      "75600", "3019882-9", "MASTERS", "Exporter", "Memon Maritime Trading",
      "2014-09-10", "FRC-423-77125", 6, 4, "YES", "PHYSICAL_MOBILITY", "IN_PAKISTAN", "", "", "NO", "", c3, "VERIFIED",
    ]);
  } else if (entity === "constituencies") {
    const headers = [
      "code", "name", "stateOrRegion", "tier", "reservationType", "returningOfficer",
      "officerContact", "targetPopulation", "pollingWardsCount", "historicalTurnoutPct",
      "areaSqKm", "status", "description",
    ];
    const hRow = dataSheet.getRow(1);
    hRow.height = 24;
    headers.forEach((h, i) => {
      dataSheet.getColumn(i + 1).width = Math.max(14, h.length + 6);
      const cell = hRow.getCell(i + 1);
      cell.value = h;
      cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0F172A" } };
    });
    dataSheet.addRow([
      "NA-135", "Lahore-XIX Raiwind", "Punjab", "PARLIAMENTARY", "GENERAL",
      "Dr. Asadullah Khan", "a.khan@civitasroll.gov.pk", 25, 16, 60.5, 195.4, "ACTIVE",
      "Sample constituency row — edit code before uploading.",
    ]);
  } else if (entity === "polling-stations") {
    const headers = [
      "constituencyCode", "stationCode", "name", "wardNumber", "address",
      "presidingOfficer", "capacity", "accessible", "evmUnits", "status",
    ];
    const hRow = dataSheet.getRow(1);
    hRow.height = 24;
    headers.forEach((h, i) => {
      dataSheet.getColumn(i + 1).width = Math.max(14, h.length + 6);
      const cell = hRow.getCell(i + 1);
      cell.value = h;
      cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: i < 3 || i === 4 ? "FF059669" : "FF0F172A" } };
    });
    dataSheet.addRow([
      constituencyCodes[0]?.code ?? "NA-48", "PS-048-D", "Islamabad Model College — Booth 04",
      "UC-08", "Plot 45, Sector F-8/2, Islamabad", "Prof. Khalid Javed", 25, "YES", 3, "READY",
    ]);
  } else if (entity === "family-members") {
    const headers = [
      "primaryVoterCnic", "fullName", "cnicNumber", "relation", "dateOfBirth",
      "gender", "isVoter", "hasDisability", "isDeceased", "residencyStatus",
      "abroadLocation", "mobileNumber",
    ];
    const hRow = dataSheet.getRow(1);
    hRow.height = 24;
    headers.forEach((h, i) => {
      dataSheet.getColumn(i + 1).width = Math.max(14, h.length + 6);
      const cell = hRow.getCell(i + 1);
      cell.value = h;
      cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: i <= 3 ? "FF059669" : "FF0F172A" } };
    });
    dataSheet.addRow([
      "61101-4829104-1", "Bilal Tariq Qureshi", "61101-8854201-5", "BROTHER",
      "1994-04-18", "MALE", "YES", "NO", "NO", "ABROAD", "London, United Kingdom", "+92-300-8854201",
    ]);
  } else {
    // transfers (ECP Form-21 vote transfer petitions)
    const headers = [
      "voterCnic", "toConstituencyCode", "proofDocumentRef", "reason",
    ];
    const hRow = dataSheet.getRow(1);
    hRow.height = 24;
    headers.forEach((h, i) => {
      dataSheet.getColumn(i + 1).width = i === 3 ? 44 : 22;
      const cell = hRow.getCell(i + 1);
      cell.value = h;
      cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF059669" } };
    });
    dataSheet.addRow([
      "61101-4829104-1",
      constituencyCodes[2]?.code ?? "NA-128",
      "ECP-F21-2026-9901",
      "Permanent household relocation supported by updated NADRA Smart CNIC & utility bill.",
    ]);
  }

  // Instructions & Live Reference Codes Sheet
  const info = wb.addWorksheet("Instructions_&_Codes");
  info.getColumn(1).width = 24;
  info.getColumn(2).width = 36;
  info.getColumn(3).width = 28;
  info.addRow(["CIVITASROLL PAKISTAN — EXCEL IMPORT TEMPLATE GUIDE"]).font = { bold: true, size: 12 };
  info.addRow(["Green Headers", "Required columns — must not be empty."]);
  info.addRow(["Date Format", "YYYY-MM-DD (e.g., 1992-05-14). Excel date cells are auto-converted."]);
  info.addRow(["CNIC Format", "13-digit Pakistan CNIC: XXXXX-XXXXXXX-X (leading digit 1-8)."]);
  info.addRow(["Boolean Columns", "Use YES / NO (or TRUE / FALSE)."]);
  info.addRow(["Max Batch Size", "200 rows per upload."]);
  info.addRow([]);
  const ch = info.addRow(["Valid Constituency Code", "Official Name", "Province / Region"]);
  ch.font = { bold: true, color: { argb: "FFFFFFFF" } };
  ch.eachCell((cell) => {
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1D4ED8" } };
  });
  for (const c of constituencyCodes) {
    info.addRow([c.code, c.name, c.region]);
  }

  const buf = await wb.xlsx.writeBuffer();
  return new Uint8Array(buf);
}

function cellValueToString(val: ExcelJS.CellValue): string {
  if (val === null || val === undefined) return "";
  if (val instanceof Date) {
    return val.toISOString().slice(0, 10);
  }
  if (typeof val === "object") {
    if ("richText" in val && Array.isArray(val.richText)) {
      return val.richText.map((rt) => rt.text).join("").trim();
    }
    if ("result" in val && val.result !== undefined) {
      return cellValueToString(val.result as ExcelJS.CellValue);
    }
    if ("text" in val && typeof val.text === "string") {
      return val.text.trim();
    }
    if ("hyperlink" in val && typeof val.hyperlink === "string") {
      return val.hyperlink.trim();
    }
  }
  return String(val).trim();
}

export async function parseExcelWorkbook(
  arrayBuffer: ArrayBuffer
): Promise<Array<Record<string, string>>> {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(arrayBuffer);

  const sheet = wb.getWorksheet("Import_Data") ?? wb.worksheets[0];
  if (!sheet) return [];

  // Auto-detect header row (supports both raw row-1 template AND our exported 53-col styled sheets where row 6 has headers)
  let headerRowIdx = 1;
  for (let r = 1; r <= Math.min(8, sheet.rowCount); r++) {
    const rowVals: string[] = [];
    sheet.getRow(r).eachCell((cell) => rowVals.push(cellValueToString(cell.value).toLowerCase()));
    if (
      rowVals.some(
        (v) =>
          v === "fullname" ||
          v === "full name" ||
          v === "cnicnumber" ||
          v === "cnic number" ||
          v === "stationcode" ||
          v === "primaryvotercnic" ||
          v === "votercnic" ||
          v === "code"
      )
    ) {
      headerRowIdx = r;
      break;
    }
  }

  const HEADER_ALIASES: Record<string, string> = {
    "cnic number": "cnicNumber",
    "cnic issue date": "cnicIssueDate",
    "cnic expiry date": "cnicExpiryDate",
    "vote serial / epic id": "epicNumber",
    "full name": "fullName",
    "father / guardian name": "guardianName",
    "date of birth": "dateOfBirth",
    "mobile number": "phone",
    "ntn number": "ntnNumber",
    "education level": "educationLevel",
    "business name": "businessName",
    "house #": "houseNumber",
    "street #": "streetNumber",
    "permanent address": "permanentAddress",
    "current address": "currentAddress",
    "postal code": "postalCode",
    "frc family #": "cnicFamilyNumber",
    "family members": "familyMembersCount",
    "voter members": "voterMembersCount",
    "member from date": "memberFromDate",
    "disability (معذوری)": "hasDisability",
    "disability type": "disabilityType",
    "residency (pakistan/abroad)": "residencyStatus",
    "abroad country": "abroadCountry",
    "abroad city": "abroadCity",
    "deceased (died)": "isDeceased",
    "date of death": "dateOfDeath",
    "roll status": "status",
    "constituency code": "constituencyCode",
  };

  const headers: Array<{ col: number; key: string }> = [];
  sheet.getRow(headerRowIdx).eachCell((cell, colNumber) => {
    const raw = cellValueToString(cell.value);
    if (!raw) return;
    const mapped = HEADER_ALIASES[raw.toLowerCase()] ?? raw;
    headers.push({ col: colNumber, key: mapped });
  });

  if (headers.length === 0) return [];

  const records: Array<Record<string, string>> = [];
  for (let r = headerRowIdx + 1; r <= sheet.rowCount; r++) {
    const row = sheet.getRow(r);
    const obj: Record<string, string> = {};
    let hasAny = false;
    for (const h of headers) {
      const val = cellValueToString(row.getCell(h.col).value);
      obj[h.key] = val;
      if (val !== "") hasAny = true;
    }
    if (hasAny) records.push(obj);
  }
  return records;
}

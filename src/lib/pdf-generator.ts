import fs from "fs/promises";
import path from "path";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import type {
  ConstituencyRecord,
  PollingStationRecord,
  VoterFamilyMemberRecord,
  VoterRecord,
} from "@/db/schema";
import {
  CATEGORY_LABELS,
  DISABILITY_LABELS,
  EDUCATION_LABELS,
  GENDER_LABELS,
  TIER_LABELS,
  computeTenureLabel,
  isCnicExpired,
} from "@/lib/format";
import { ReportDataset, ReportOrientation, toPdfSafeText } from "./report-catalog";

const NAVY: [number, number, number] = [15, 23, 42];
const BLUE: [number, number, number] = [29, 78, 216];
const EMERALD: [number, number, number] = [5, 150, 105];
const AMBER: [number, number, number] = [217, 119, 6];
const ROSE: [number, number, number] = [190, 18, 60];
const SLATE_50: [number, number, number] = [248, 250, 252];
const SLATE_100: [number, number, number] = [241, 245, 249];
const SLATE_200: [number, number, number] = [226, 232, 240];
const SLATE_500: [number, number, number] = [100, 116, 139];
const SLATE_700: [number, number, number] = [51, 65, 85];

function drawPageChrome(
  doc: jsPDF,
  opts: {
    pageNumber: number;
    totalPages: number;
    code: string;
    title: string;
    subtitle: string;
    filterSummary: string;
    printedBy: string;
    printedByBadge: string;
    printedByRole: string;
    printedAt: string;
    orientation: ReportOrientation;
    digest: string;
  }
) {
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const marginX = 11;

  // Top 3-segment sovereign accent rule
  const segW = pageW / 3;
  doc.setFillColor(...EMERALD);
  doc.rect(0, 0, segW, 2.2, "F");
  doc.setFillColor(...AMBER);
  doc.rect(segW, 0, segW, 2.2, "F");
  doc.setFillColor(...BLUE);
  doc.rect(segW * 2, 0, segW, 2.2, "F");

  // Top metadata strip (Printed by | Print time | Page X of Y) — ON TOP OF EVERY PAGE
  doc.setFillColor(...SLATE_100);
  doc.rect(0, 2.2, pageW, 7.2, "F");
  doc.setDrawColor(...SLATE_200);
  doc.setLineWidth(0.2);
  doc.line(0, 9.4, pageW, 9.4);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(7);
  doc.setTextColor(...NAVY);
  const printedByLine = toPdfSafeText(
    `Printed by: ${opts.printedBy} (${opts.printedByBadge} | ${opts.printedByRole})`
  );
  doc.text(printedByLine, marginX, 6.8);

  const printTimeLine = toPdfSafeText(`Print time: ${opts.printedAt}`);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(...SLATE_700);
  doc.text(printTimeLine, pageW / 2, 6.8, { align: "center" });

  // Exact Page X of Y at top-right of every page
  doc.setFont("helvetica", "bold");
  doc.setTextColor(...BLUE);
  doc.text(
    `Page ${opts.pageNumber} of ${opts.totalPages}`,
    pageW - marginX,
    6.8,
    { align: "right" }
  );

  // Dark Navy institutional masthead band
  doc.setFillColor(...NAVY);
  doc.rect(marginX, 11.4, pageW - marginX * 2, 16.5, "F");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(6.5);
  doc.setTextColor(110, 231, 183); // emerald-300
  doc.text(
    `ELECTION COMMISSION  |  CIVITASROLL PAKISTAN  |  ${toPdfSafeText(opts.code)}`,
    marginX + 4,
    16
  );

  doc.setFont("helvetica", "bold");
  doc.setFontSize(11.5);
  doc.setTextColor(255, 255, 255);
  doc.text(toPdfSafeText(opts.title), marginX + 4, 21.8, {
    maxWidth: pageW - marginX * 2 - 58,
  });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(7);
  doc.setTextColor(203, 213, 225);
  doc.text(toPdfSafeText(opts.subtitle), marginX + 4, 25.8, {
    maxWidth: pageW - marginX * 2 - 58,
  });

  // Right badge inside masthead showing A4 orientation & page status
  const orientLabel =
    opts.orientation === "landscape"
      ? "A4 LANDSCAPE (297 x 210 mm)"
      : "A4 PORTRAIT (210 x 297 mm)";
  doc.setFillColor(30, 41, 59);
  doc.roundedRect(pageW - marginX - 51, 14.2, 47, 10.8, 1.5, 1.5, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(6);
  doc.setTextColor(147, 197, 253);
  doc.text("OFFICIAL VECTOR REPORT", pageW - marginX - 27.5, 18.2, { align: "center" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(6);
  doc.setTextColor(226, 232, 240);
  doc.text(orientLabel, pageW - marginX - 27.5, 22.3, { align: "center" });

  // Active filter line below masthead
  doc.setFillColor(...SLATE_50);
  doc.setDrawColor(...SLATE_200);
  doc.rect(marginX, 28.4, pageW - marginX * 2, 5.4, "FD");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(6.5);
  doc.setTextColor(...SLATE_500);
  doc.text("FILTERS:", marginX + 2.5, 31.9);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(...SLATE_700);
  const filterTxt = toPdfSafeText(opts.filterSummary);
  doc.text(
    filterTxt.length > (opts.orientation === "landscape" ? 155 : 95)
      ? filterTxt.slice(0, opts.orientation === "landscape" ? 152 : 92) + "..."
      : filterTxt,
    marginX + 16,
    31.9
  );

  // Bottom Footer bar on every page
  doc.setDrawColor(...SLATE_200);
  doc.setLineWidth(0.25);
  doc.line(marginX, pageH - 10.5, pageW - marginX, pageH - 10.5);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(6.5);
  doc.setTextColor(...SLATE_500);
  doc.text(
    `CivitasRoll Pakistan | Revision 2026-R4 | SHA-256 Digest: ${opts.digest}`,
    marginX,
    pageH - 6.3
  );
  doc.text(
    "GENERATED VECTOR PDF - OFFICIAL ELECTORAL COMMISSION OUTPUT",
    pageW / 2,
    pageH - 6.3,
    { align: "center" }
  );
  doc.setFont("helvetica", "bold");
  doc.setTextColor(...NAVY);
  doc.text(
    `Page ${opts.pageNumber} of ${opts.totalPages}`,
    pageW - marginX,
    pageH - 6.3,
    { align: "right" }
  );
}

export function generateReportPdf(dataset: ReportDataset): Uint8Array {
  const orientation = dataset.orientation;
  const doc = new jsPDF({
    orientation,
    unit: "mm",
    format: "a4",
    compress: true,
  });

  doc.setProperties({
    title: `${dataset.code} - ${toPdfSafeText(dataset.title)}`,
    subject: toPdfSafeText(dataset.subtitle),
    author: toPdfSafeText(`${dataset.printedBy} (${dataset.printedByBadge})`),
    creator: "CivitasRoll Pakistan Vector Reporting Engine",
  });

  const pageW = doc.internal.pageSize.getWidth();
  const marginX = 11;
  const contentW = pageW - marginX * 2;
  const headerTopMargin = 36.5;

  // Draw KPI summary strip on page 1
  let startY = headerTopMargin;
  if (dataset.summaryKpis.length > 0) {
    const kpis = dataset.summaryKpis.slice(0, 6);
    const gap = 2.5;
    const cardW = (contentW - gap * (kpis.length - 1)) / kpis.length;
    const cardH = 12.2;

    kpis.forEach((k, idx) => {
      const x = marginX + idx * (cardW + gap);
      doc.setFillColor(...SLATE_50);
      doc.setDrawColor(...SLATE_200);
      doc.setLineWidth(0.25);
      doc.roundedRect(x, startY, cardW, cardH, 1.5, 1.5, "FD");

      doc.setFont("helvetica", "bold");
      doc.setFontSize(5.8);
      doc.setTextColor(...SLATE_500);
      doc.text(toPdfSafeText(k.label).toUpperCase(), x + 2.5, startY + 4.2, {
        maxWidth: cardW - 5,
      });

      const toneColor: [number, number, number] =
        k.tone === "emerald"
          ? EMERALD
          : k.tone === "blue"
          ? BLUE
          : k.tone === "amber"
          ? AMBER
          : k.tone === "rose"
          ? ROSE
          : NAVY;
      doc.setFont("helvetica", "bold");
      doc.setFontSize(10);
      doc.setTextColor(...toneColor);
      doc.text(toPdfSafeText(k.value), x + 2.5, startY + 10.1, { maxWidth: cardW - 5 });
    });
    startY += cardH + 3.5;
  }

  // Columns adapted for A4 Portrait vs A4 Landscape readability
  const visibleCols =
    orientation === "portrait"
      ? dataset.columns.filter((c) => !c.hideInPortrait)
      : dataset.columns;

  const totalPct = visibleCols.reduce((acc, c) => acc + c.widthPct, 0) || 100;
  const columnStyles: Record<
    number,
    { cellWidth: number; halign: "left" | "center" | "right"; font?: string }
  > = {};
  visibleCols.forEach((col, i) => {
    columnStyles[i] = {
      cellWidth: Number(((col.widthPct / totalPct) * contentW).toFixed(2)),
      halign: col.align ?? "left",
      ...(col.mono ? { font: "courier" } : {}),
    };
  });

  const head = [visibleCols.map((c) => toPdfSafeText(c.pdfHeader ?? c.header))];
  const body =
    dataset.rows.length > 0
      ? dataset.rows.map((r) => visibleCols.map((c) => toPdfSafeText(r[c.key])))
      : [visibleCols.map((_, idx) => (idx === 0 ? "No matching records found for active filters." : ""))];

  const foot = dataset.totalsRow
    ? [visibleCols.map((c) => toPdfSafeText(dataset.totalsRow?.[c.key] ?? ""))]
    : undefined;

  autoTable(doc, {
    startY,
    head,
    body,
    foot,
    showHead: "everyPage",
    showFoot: "lastPage",
    margin: { top: headerTopMargin, left: marginX, right: marginX, bottom: 13.5 },
    tableWidth: contentW,
    styles: {
      font: "helvetica",
      fontSize: orientation === "landscape" ? 6.6 : 6.9,
      cellPadding: { top: 1.8, right: 1.5, bottom: 1.8, left: 1.5 },
      textColor: [30, 41, 59],
      lineColor: SLATE_200,
      lineWidth: 0.12,
      overflow: "linebreak",
      valign: "middle",
    },
    headStyles: {
      fillColor: NAVY,
      textColor: [255, 255, 255],
      fontStyle: "bold",
      fontSize: orientation === "landscape" ? 6.4 : 6.6,
      halign: "left",
      cellPadding: { top: 2.3, right: 1.5, bottom: 2.3, left: 1.5 },
    },
    footStyles: {
      fillColor: [226, 232, 240],
      textColor: NAVY,
      fontStyle: "bold",
      fontSize: 6.7,
    },
    alternateRowStyles: {
      fillColor: SLATE_50,
    },
    columnStyles,
    didParseCell(hookData) {
      if (hookData.section === "body") {
        const val = String(hookData.cell.raw ?? "").toUpperCase();
        if (val === "VERIFIED" || val === "READY" || val === "APPROVED" || val === "RAMP READY" || val === "VALID") {
          hookData.cell.styles.textColor = [6, 95, 70];
          hookData.cell.styles.fontStyle = "bold";
        } else if (val === "EXPIRED" || val === "FLAGGED" || val === "MISMATCH" || val === "REJECTED" || val === "NEEDS RAMP" || val === "HIGH") {
          hookData.cell.styles.textColor = [159, 18, 57];
          hookData.cell.styles.fontStyle = "bold";
        } else if (val === "PENDING" || val === "INSPECTION" || val === "MEDIUM") {
          hookData.cell.styles.textColor = [146, 64, 14];
          hookData.cell.styles.fontStyle = "bold";
        } else if (val === "TRANSFERRED") {
          hookData.cell.styles.textColor = [3, 105, 161];
          hookData.cell.styles.fontStyle = "bold";
        } else if (val === "DECEASED") {
          hookData.cell.styles.fillColor = [244, 244, 245];
          hookData.cell.styles.textColor = [24, 24, 27];
          hookData.cell.styles.fontStyle = "bold";
        }
      }
    },
  });

  // Compliance footnotes after final table
  if (dataset.notes.length > 0) {
    const finalY = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? startY + 20;
    const pageH = doc.internal.pageSize.getHeight();
    let noteY = finalY + 5;
    if (noteY + dataset.notes.length * 4 + 8 > pageH - 13) {
      doc.addPage();
      noteY = headerTopMargin + 2;
    }
    doc.setFillColor(...SLATE_50);
    doc.setDrawColor(...SLATE_200);
    doc.roundedRect(marginX, noteY, contentW, 5.5 + dataset.notes.length * 3.8, 1.2, 1.2, "FD");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(6.5);
    doc.setTextColor(...NAVY);
    doc.text("COMPLIANCE NOTES & LEGEND:", marginX + 3, noteY + 4);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(6.2);
    doc.setTextColor(...SLATE_700);
    dataset.notes.forEach((line, idx) => {
      doc.text(`- ${toPdfSafeText(line)}`, marginX + 3, noteY + 7.6 + idx * 3.6, {
        maxWidth: contentW - 6,
      });
    });
  }

  // Two-pass chrome: Stamp EXACT "Page X of Y", "Printed by", and "Print time" on TOP of EVERY page
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    drawPageChrome(doc, {
      pageNumber: p,
      totalPages,
      code: dataset.code,
      title: dataset.title,
      subtitle: dataset.subtitle,
      filterSummary: dataset.filterSummary,
      printedBy: dataset.printedBy,
      printedByBadge: dataset.printedByBadge,
      printedByRole: dataset.printedByRole,
      printedAt: dataset.printedAt,
      orientation,
      digest: dataset.verificationDigest,
    });
  }

  return new Uint8Array(doc.output("arraybuffer"));
}

async function resolveImageBase64(photoUrl: string | null | undefined): Promise<{ data: string; format: "JPEG" | "PNG" } | null> {
  if (!photoUrl) return null;
  try {
    if (photoUrl.startsWith("data:image/jpeg;base64,") || photoUrl.startsWith("data:image/jpg;base64,")) {
      return { data: photoUrl, format: "JPEG" };
    }
    if (photoUrl.startsWith("data:image/png;base64,")) {
      return { data: photoUrl, format: "PNG" };
    }
    if (photoUrl.startsWith("/images/")) {
      const safeName = path.basename(photoUrl);
      const absPath = path.join(process.cwd(), "public", "images", safeName);
      const buf = await fs.readFile(absPath);
      const isPng = buf[0] === 0x89 && buf[1] === 0x50;
      const mime = isPng ? "image/png" : "image/jpeg";
      return {
        data: `data:${mime};base64,${buf.toString("base64")}`,
        format: isPng ? "PNG" : "JPEG",
      };
    }
  } catch {
    return null;
  }
  return null;
}

function drawVectorQr(doc: jsPDF, seed: string, x: number, y: number, totalMm: number) {
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const size = 11;
  const cell = totalMm / size;
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(...SLATE_200);
  doc.rect(x - 1, y - 1, totalMm + 2, totalMm + 2, "FD");
  doc.setFillColor(...NAVY);

  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      const tl = col <= 2 && row <= 2;
      const tr = col >= size - 3 && row <= 2;
      const bl = col <= 2 && row >= size - 3;
      if (tl || tr || bl) {
        const lx = tr ? col - (size - 3) : col;
        const ly = bl ? row - (size - 3) : row;
        if (lx === 0 || lx === 2 || ly === 0 || ly === 2 || (lx === 1 && ly === 1)) {
          doc.rect(x + col * cell, y + row * cell, cell * 0.94, cell * 0.94, "F");
        }
        continue;
      }
      hash ^= (col * 37 + row * 91) >>> 0;
      hash = Math.imul(hash, 16777619);
      if ((hash >>> 0) % 100 < 52) {
        doc.rect(x + col * cell, y + row * cell, cell * 0.94, cell * 0.94, "F");
      }
    }
  }
}

export async function generateVoterCardPdf(opts: {
  voter: VoterRecord;
  constituency: ConstituencyRecord | null;
  station: PollingStationRecord | null;
  familyMembers: VoterFamilyMemberRecord[];
  printedBy: string;
  printedByBadge: string;
  printedByRole: string;
  printedAt: string;
  orientation: ReportOrientation;
  privacyMasked?: boolean;
  displayCnic: string;
  displayPhone: string;
  digest: string;
}): Promise<Uint8Array> {
  const { voter, constituency, station, familyMembers, orientation, privacyMasked } = opts;
  const doc = new jsPDF({ orientation, unit: "mm", format: "a4", compress: true });
  const pageW = doc.internal.pageSize.getWidth();
  const marginX = 11;
  const contentW = pageW - marginX * 2;
  const topY = 38;

  const portrait = await resolveImageBase64(voter.photoUrl);
  const crest = await resolveImageBase64("/images/constituency-crest.png");
  const expired = isCnicExpired(voter.cnicExpiryDate, voter.cnicIsLifetime);
  const deceased = Boolean(voter.isDeceased || voter.status === "DECEASED");

  // e-CNIC Identity Card Container
  const cardH = 66;
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(148, 163, 184);
  doc.setLineWidth(0.4);
  doc.roundedRect(marginX, topY, contentW, cardH, 2.5, 2.5, "FD");

  // Card dark header
  doc.setFillColor(...NAVY);
  doc.rect(marginX, topY, contentW, 13, "F");
  if (crest) {
    doc.addImage(crest.data, crest.format, marginX + 3.5, topY + 2, 9, 9, "crest-seal", "FAST");
  }
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7);
  doc.setTextColor(110, 231, 183);
  doc.text("ELECTION COMMISSION OF PAKISTAN  |  NADRA VERISYS LINKED", marginX + 15, topY + 5.5);
  doc.setFontSize(10);
  doc.setTextColor(255, 255, 255);
  doc.text("OFFICIAL SMART VOTER IDENTITY SLIP (e-CNIC ROLL)", marginX + 15, topY + 10.5);

  doc.setFontSize(7.5);
  doc.setTextColor(deceased ? 253 : 167, deceased ? 164 : 243, deceased ? 175 : 208);
  doc.text(
    deceased ? "STATUS: DECEASED (ARCHIVED)" : `NADRA: ${voter.nadraStatus} | ROLL: ${voter.status}`,
    marginX + contentW - 4,
    topY + 8,
    { align: "right" }
  );

  // Portrait Photo Frame
  const photoX = marginX + 5;
  const photoY = topY + 17;
  const photoW = 30;
  const photoH = 34;
  doc.setFillColor(...SLATE_100);
  doc.setDrawColor(...SLATE_200);
  doc.rect(photoX, photoY, photoW, photoH, "FD");
  if (portrait) {
    doc.addImage(
      portrait.data,
      portrait.format,
      photoX + 0.5,
      photoY + 0.5,
      photoW - 1,
      photoH - 1,
      "voter-portrait",
      "FAST"
    );
  } else {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(18);
    doc.setTextColor(...SLATE_500);
    const initials = voter.fullName
      .split(" ")
      .slice(0, 2)
      .map((n) => n[0])
      .join("")
      .toUpperCase();
    doc.text(initials, photoX + photoW / 2, photoY + photoH / 2 + 2, { align: "center" });
  }
  doc.setFont("courier", "bold");
  doc.setFontSize(7);
  doc.setTextColor(...NAVY);
  doc.text(voter.epicNumber, photoX + photoW / 2, photoY + photoH + 4.5, { align: "center" });

  // QR Matrix on right
  const qrSize = 24;
  const qrX = marginX + contentW - qrSize - 6;
  drawVectorQr(doc, `${opts.displayCnic}-${constituency?.code ?? "PK"}`, qrX, photoY + 1, qrSize);
  doc.setFont("courier", "normal");
  doc.setFontSize(6);
  doc.setTextColor(...SLATE_500);
  doc.text("NADRA-QR SEAL", qrX + qrSize / 2, photoY + qrSize + 4.5, { align: "center" });

  // Center Identity Columns
  const infoX = photoX + photoW + 6;
  const col2X = infoX + (qrX - infoX) / 2;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(6.5);
  doc.setTextColor(...SLATE_500);
  doc.text("ELECTOR LEGAL NAME", infoX, photoY + 3);
  doc.setFontSize(13);
  doc.setTextColor(...NAVY);
  doc.text(toPdfSafeText(voter.fullName), infoX, photoY + 8.5);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(...SLATE_700);
  doc.text(toPdfSafeText(`S/O | D/O | W/O: ${voter.guardianName}`), infoX, photoY + 13);

  const drawField = (lbl: string, val: string, fx: number, fy: number, mono = false, color = NAVY) => {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(6);
    doc.setTextColor(...SLATE_500);
    doc.text(lbl.toUpperCase(), fx, fy);
    doc.setFont(mono ? "courier" : "helvetica", "bold");
    doc.setFontSize(8);
    doc.setTextColor(...color);
    doc.text(toPdfSafeText(val), fx, fy + 4);
  };

  drawField("CNIC Number", opts.displayCnic, infoX, photoY + 19, true);
  drawField("Age / Gender", `${voter.age} yrs | ${GENDER_LABELS[voter.gender] ?? voter.gender}`, col2X, photoY + 19);
  drawField(
    "CNIC Issue / Expiry",
    `${voter.cnicIssueDate} -> ${voter.cnicIsLifetime ? "LIFETIME" : voter.cnicExpiryDate}`,
    infoX,
    photoY + 28,
    true,
    expired ? ROSE : EMERALD
  );
  drawField("Mobile Number", opts.displayPhone, col2X, photoY + 28, true);
  drawField(
    "Member From Date",
    `${voter.memberFromDate} (${computeTenureLabel(voter.memberFromDate)})`,
    infoX,
    photoY + 37,
    false
  );
  drawField(
    "Family / Voters",
    `${voter.voterMembersCount} Voters / ${voter.familyMembersCount} Family (${voter.cnicFamilyNumber})`,
    col2X,
    photoY + 37
  );

  // Bottom strip inside card
  doc.setFillColor(...SLATE_50);
  doc.rect(marginX + 0.5, topY + cardH - 8.5, contentW - 1, 8, "F");
  doc.setFont("courier", "bold");
  doc.setFontSize(7);
  doc.setTextColor(...BLUE);
  doc.text(
    toPdfSafeText(
      `CONSTITUENCY: ${constituency?.code ?? "-"} - ${constituency?.name ?? "-"}  |  BOOTH: ${station?.stationCode ?? "Pending"} (${station?.wardNumber ?? "-"})  |  BLOCK: ${voter.partNumber}  |  SERIAL #${String(voter.serialNumber).padStart(4, "0")}`
    ),
    marginX + 4,
    topY + cardH - 3.3
  );

  if (deceased) {
    doc.setDrawColor(...ROSE);
    doc.setLineWidth(1);
    doc.roundedRect(marginX + contentW / 2 - 36, topY + 26, 72, 16, 2, 2, "S");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.setTextColor(...ROSE);
    doc.text("DECEASED - ARCHIVED", marginX + contentW / 2, topY + 33.5, { align: "center" });
    doc.setFontSize(7);
    doc.text(`Date of Death: ${voter.dateOfDeath ?? "Recorded"}`, marginX + contentW / 2, topY + 39, {
      align: "center",
    });
  }

  // Structured Details Table below card
  const detailRows: Array<[string, string, string, string]> = [
    [
      "Constituency & Tier",
      toPdfSafeText(`${constituency?.code ?? "-"} - ${constituency?.name ?? "-"} (${TIER_LABELS[constituency?.tier ?? ""] ?? ""})`),
      "Province / Region",
      toPdfSafeText(constituency?.stateOrRegion ?? "-"),
    ],
    [
      "Returning Officer",
      toPdfSafeText(`${constituency?.returningOfficer ?? "-"} (${constituency?.officerContact ?? "-"})`),
      "Polling Station",
      toPdfSafeText(station ? `${station.stationCode} - ${station.name}` : "Unassigned"),
    ],
    [
      "Station Address",
      toPdfSafeText(station?.address ?? "-"),
      "Station Accessible",
      station?.accessible ? "YES (Wheelchair Ramp Ready)" : "Standard",
    ],
    [
      "NADRA Status & Ref",
      toPdfSafeText(`${voter.nadraStatus} (${voter.nadraTrackingId ?? "Not Verified"})`),
      "Category",
      toPdfSafeText(CATEGORY_LABELS[voter.voterCategory] ?? voter.voterCategory),
    ],
    [
      "Face Recognition",
      toPdfSafeText(`${voter.faceBiometricStatus}${voter.faceMatchScore ? ` (${voter.faceMatchScore}%)` : ""}`),
      "Thumb Recognition",
      toPdfSafeText(`${voter.thumbBiometricStatus}${voter.thumbMatchScore ? ` (${voter.thumbMatchScore}% - ${voter.thumbFingerType ?? "Thumb"})` : ""}`),
    ],
    [
      "Residency Location",
      voter.residencyStatus === "ABROAD"
        ? toPdfSafeText(`ABROAD: ${voter.abroadCity ?? ""}, ${voter.abroadCountry ?? ""}`)
        : "Currently in Pakistan",
      "Disability (Mazoori)",
      voter.hasDisability
        ? toPdfSafeText(`YES - ${DISABILITY_LABELS[voter.disabilityType ?? "PHYSICAL_MOBILITY"]?.en ?? ""} (${voter.disabilityCertificateNo ?? "No Cert"})`)
        : "None",
    ],
    [
      "Vote Transfer History",
      voter.previousConstituencyCode
        ? toPdfSafeText(`Transferred from ${voter.previousConstituencyCode} (${voter.previousConstituencyName ?? ""})`)
        : "Original Registered Constituency",
      "Vital Status",
      deceased
        ? toPdfSafeText(`DECEASED (DOD: ${voter.dateOfDeath ?? "-"}, Cert: ${voter.deathCertificateNo ?? "-"})`)
        : "Living / Active Citizen",
    ],
  ];

  if (!privacyMasked) {
    detailRows.push(
      [
        "House # / Street #",
        toPdfSafeText(`House # ${voter.houseNumber}, Street # ${voter.streetNumber} (${voter.sectorOrBlock ?? "-"})`),
        "Postal Code",
        voter.postalCode,
      ],
      [
        "Permanent Address",
        toPdfSafeText(voter.permanentAddress || voter.address),
        "Current Address",
        toPdfSafeText(voter.currentAddress || voter.address),
      ],
      [
        "Education",
        toPdfSafeText(`${EDUCATION_LABELS[voter.educationLevel] ?? voter.educationLevel}${voter.educationDetail ? ` - ${voter.educationDetail}` : ""}`),
        "Business / Occupation",
        toPdfSafeText(`${voter.businessName ?? "Not declared"}${voter.occupation ? ` (${voter.occupation})` : ""}`),
      ],
      [
        "FBR NTN Number",
        voter.ntnNumber ? `${voter.ntnNumber} (${voter.isTaxFiler ? "Active ATL Filer" : "Non-Filer"})` : "Not registered",
        "Email",
        toPdfSafeText(voter.email ?? "Not provided"),
      ]
    );
  }

  autoTable(doc, {
    startY: topY + cardH + 5,
    head: [["Attribute", "Recorded Value", "Attribute", "Recorded Value"]],
    body: detailRows,
    margin: { top: 36.5, left: marginX, right: marginX, bottom: 13.5 },
    tableWidth: contentW,
    styles: { fontSize: 7.2, cellPadding: 2, lineColor: SLATE_200, lineWidth: 0.15 },
    headStyles: { fillColor: NAVY, textColor: [255, 255, 255], fontStyle: "bold", fontSize: 7 },
    columnStyles: {
      0: { cellWidth: contentW * 0.17, fontStyle: "bold", fillColor: SLATE_50, textColor: SLATE_700 },
      1: { cellWidth: contentW * 0.33 },
      2: { cellWidth: contentW * 0.17, fontStyle: "bold", fillColor: SLATE_50, textColor: SLATE_700 },
      3: { cellWidth: contentW * 0.33 },
    },
  });

  // Linked FRC Family Members Table (official officer copy only)
  if (!privacyMasked && familyMembers.length > 0) {
    const afterY = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? topY + cardH + 60;
    autoTable(doc, {
      startY: afterY + 5,
      head: [
        [
          "#",
          "Relation",
          "CNIC / B-Form Member Name",
          "CNIC / B-Form #",
          "Age / G",
          "Voter Status",
          "Residency / Flags",
          "Mobile",
        ],
      ],
      body: familyMembers.map((m, i) => [
        String(i + 1),
        m.relation,
        toPdfSafeText(m.fullName),
        m.cnicNumber,
        `${m.age ?? "-"} / ${m.gender === "FEMALE" ? "F" : "M"}`,
        m.isDeceased ? "DECEASED" : m.isVoter ? "VOTER" : "NON-VOTER",
        toPdfSafeText(
          [
            m.hasDisability ? "Mazoori (PWD)" : "",
            m.residencyStatus === "ABROAD" ? `Abroad: ${m.abroadLocation ?? ""}` : "Pakistan",
          ]
            .filter(Boolean)
            .join(" | ")
        ),
        m.mobileNumber ?? "-",
      ]),
      margin: { top: 36.5, left: marginX, right: marginX, bottom: 13.5 },
      tableWidth: contentW,
      styles: { fontSize: 6.9, cellPadding: 1.8, lineColor: SLATE_200, lineWidth: 0.12 },
      headStyles: { fillColor: BLUE, textColor: [255, 255, 255], fontStyle: "bold", fontSize: 6.8 },
    });
  }

  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    drawPageChrome(doc, {
      pageNumber: p,
      totalPages,
      code: privacyMasked ? "ECP-SLIP-8300" : "ECP-DOSSIER",
      title: privacyMasked
        ? "Public Citizen Voter Verification Slip"
        : `Official Voter Dossier & e-CNIC — ${voter.fullName}`,
      subtitle: `${opts.displayCnic} | ${constituency?.code ?? "-"} ${constituency?.name ?? ""}`,
      filterSummary: privacyMasked
        ? "Public 8300 privacy-masked verification copy (middle CNIC & mobile masked)"
        : `Complete officer dossier incl. NADRA FRC ${voter.cnicFamilyNumber} (${familyMembers.length} linked family members)`,
      printedBy: opts.printedBy,
      printedByBadge: opts.printedByBadge,
      printedByRole: opts.printedByRole,
      printedAt: opts.printedAt,
      orientation,
      digest: opts.digest,
    });
  }

  return new Uint8Array(doc.output("arraybuffer"));
}

export function generateMarkdownDocPdf(opts: {
  title: string;
  subtitle: string;
  filePath: string;
  markdown: string;
  printedBy: string;
  printedByBadge: string;
  printedByRole: string;
  printedAt: string;
  orientation: ReportOrientation;
  digest: string;
}): Uint8Array {
  const doc = new jsPDF({
    orientation: opts.orientation,
    unit: "mm",
    format: "a4",
    compress: true,
  });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const marginX = 11;
  const contentW = pageW - marginX * 2;
  const maxY = pageH - 14;
  let y = 38;

  const ensureSpace = (needed: number) => {
    if (y + needed > maxY) {
      doc.addPage();
      y = 38;
    }
  };

  const lines = opts.markdown.split(/\r?\n/);
  let inCode = false;

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (trimmed.startsWith("```")) {
      inCode = !inCode;
      y += 1.5;
      continue;
    }
    if (inCode) {
      doc.setFont("courier", "normal");
      doc.setFontSize(6.6);
      doc.setTextColor(30, 41, 59);
      const wrapped = doc.splitTextToSize(toPdfSafeText(rawLine) || " ", contentW - 6);
      for (const wLine of wrapped) {
        ensureSpace(3.4);
        doc.setFillColor(241, 245, 249);
        doc.rect(marginX, y - 2.4, contentW, 3.3, "F");
        doc.text(wLine, marginX + 2.5, y);
        y += 3.2;
      }
      continue;
    }

    if (!trimmed) {
      y += 2;
      continue;
    }
    if (/^---+$/.test(trimmed)) {
      ensureSpace(3);
      doc.setDrawColor(...SLATE_200);
      doc.line(marginX, y, pageW - marginX, y);
      y += 3;
      continue;
    }

    const hMatch = /^(#{1,4})\s+(.+)$/.exec(trimmed);
    if (hMatch) {
      const level = hMatch[1].length;
      const text = toPdfSafeText(hMatch[2].replace(/[`*]/g, ""));
      const fontSize = level === 1 ? 13 : level === 2 ? 10.5 : level === 3 ? 9 : 8;
      ensureSpace(fontSize * 0.7 + 4);
      y += level <= 2 ? 2.5 : 1.2;
      doc.setFont("helvetica", "bold");
      doc.setFontSize(fontSize);
      doc.setTextColor(...(level === 2 ? BLUE : NAVY));
      const wrapped = doc.splitTextToSize(text, contentW);
      doc.text(wrapped, marginX, y);
      y += wrapped.length * (fontSize * 0.44) + 1.5;
      if (level === 2) {
        doc.setDrawColor(...SLATE_200);
        doc.line(marginX, y - 0.8, pageW - marginX, y - 0.8);
        y += 1.2;
      }
      continue;
    }

    const clean = toPdfSafeText(
      trimmed
        .replace(/^>\s?/, "NOTE: ")
        .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
        .replace(/[*`]/g, "")
    );
    if (!clean) continue;

    doc.setFont(trimmed.startsWith("|") ? "courier" : "helvetica", "normal");
    doc.setFontSize(trimmed.startsWith("|") ? 6.5 : 7.8);
    doc.setTextColor(...SLATE_700);
    const wrapped = doc.splitTextToSize(clean, contentW - 2);
    for (const wLine of wrapped) {
      ensureSpace(3.8);
      doc.text(wLine, marginX + 1, y);
      y += trimmed.startsWith("|") ? 3.2 : 3.7;
    }
  }

  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    drawPageChrome(doc, {
      pageNumber: p,
      totalPages,
      code: "ECP-DOC",
      title: opts.title,
      subtitle: opts.subtitle,
      filterSummary: `Official Repository Document: ${opts.filePath}`,
      printedBy: opts.printedBy,
      printedByBadge: opts.printedByBadge,
      printedByRole: opts.printedByRole,
      printedAt: opts.printedAt,
      orientation: opts.orientation,
      digest: opts.digest,
    });
  }

  return new Uint8Array(doc.output("arraybuffer"));
}

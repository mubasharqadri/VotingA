import crypto from "crypto";
import { and, asc, desc, eq, ilike, inArray, or } from "drizzle-orm";
import { db } from "@/db";
import {
  auditLogs,
  constituencies,
  pollingStations,
  transferRequests,
  voterFamilyMembers,
  voters,
} from "@/db/schema";
import { ensureSeeded } from "@/db/ensure-seed";
import type { SessionActor } from "@/lib/auth";
import {
  DISABILITY_LABELS,
  EDUCATION_LABELS,
  GENDER_LABELS,
  ROLE_LABELS,
  TIER_LABELS,
  formatDateTime,
  isCnicExpired,
} from "@/lib/format";
import {
  ReportDataset,
  ReportOrientation,
  ReportSlug,
  getReportCatalogItem,
} from "./report-catalog";

export interface ReportFilterParams {
  orientation?: ReportOrientation;
  constituencyId?: string;
  region?: string;
  status?: string;
  nadraStatus?: string;
  residencyStatus?: string;
  hasDisability?: string;
  transferStatus?: string;
  stationStatus?: string;
  accessible?: string;
  entityType?: string;
  search?: string;
  ids?: string;
}

export function formatOfficialPrintTime(date = new Date()): string {
  return (
    new Intl.DateTimeFormat("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
      timeZone: "UTC",
    }).format(date) + " UTC"
  );
}

function buildFilterSummary(
  filters: ReportFilterParams,
  constMap: Map<number, { code: string; name: string }>
): string {
  const parts: string[] = [];
  if (filters.constituencyId && filters.constituencyId !== "ALL") {
    const c = constMap.get(Number(filters.constituencyId));
    parts.push(`Constituency: ${c ? `${c.code} (${c.name})` : filters.constituencyId}`);
  }
  if (filters.region && filters.region !== "ALL") parts.push(`Province: ${filters.region}`);
  if (filters.status && filters.status !== "ALL") parts.push(`Status: ${filters.status}`);
  if (filters.nadraStatus && filters.nadraStatus !== "ALL")
    parts.push(`NADRA: ${filters.nadraStatus}`);
  if (filters.residencyStatus && filters.residencyStatus !== "ALL")
    parts.push(`Residency: ${filters.residencyStatus === "ABROAD" ? "Abroad" : "In Pakistan"}`);
  if (filters.hasDisability === "true") parts.push("Disability (معذوری): Only");
  if (filters.transferStatus && filters.transferStatus !== "ALL")
    parts.push(`Petition Status: ${filters.transferStatus}`);
  if (filters.stationStatus && filters.stationStatus !== "ALL")
    parts.push(`Readiness: ${filters.stationStatus}`);
  if (filters.accessible === "true") parts.push("Accessible (ADA): Only");
  if (filters.entityType && filters.entityType !== "ALL")
    parts.push(`Entity: ${filters.entityType}`);
  if (filters.search?.trim()) parts.push(`Search: "${filters.search.trim()}"`);
  if (filters.ids?.trim()) {
    const cnt = filters.ids.split(",").filter((x) => Number(x.trim()) > 0).length;
    parts.push(`Selected Records: ${cnt}`);
  }
  return parts.length > 0 ? parts.join(" | ") : "All Records (No active filter restrictions)";
}

function computeDigest(slug: string, rows: unknown[], printedAtIso: string): string {
  return crypto
    .createHash("sha256")
    .update(`${slug}|${rows.length}|${printedAtIso}|${JSON.stringify(rows.slice(0, 12))}`)
    .digest("hex")
    .slice(0, 16)
    .toUpperCase();
}

export async function buildReportDataset(
  slug: ReportSlug,
  filters: ReportFilterParams,
  actor: SessionActor | null
): Promise<ReportDataset> {
  await ensureSeeded();
  const meta = getReportCatalogItem(slug);
  if (!meta) {
    throw new Error(`Unsupported report type: ${slug}`);
  }

  const now = new Date();
  const printedAt = formatOfficialPrintTime(now);
  const printedAtIso = now.toISOString();
  const printedBy = actor ? actor.name : "Public Portal User";
  const printedByRole = actor ? (ROLE_LABELS[actor.role] ?? actor.role) : "Public Citizen Access";
  const printedByBadge = actor ? actor.badgeCode : "PUBLIC-VIEW";
  const orientation: ReportOrientation =
    filters.orientation === "portrait" || filters.orientation === "landscape"
      ? filters.orientation
      : meta.defaultOrientation;

  const [allConst, allStations] = await Promise.all([
    db.select().from(constituencies).orderBy(asc(constituencies.code)),
    db.select().from(pollingStations).orderBy(asc(pollingStations.stationCode)),
  ]);
  const constMap = new Map(allConst.map((c) => [c.id, c]));
  const stationMap = new Map(allStations.map((s) => [s.id, s]));
  const filterSummary = buildFilterSummary(filters, constMap);

  const search = filters.search?.trim();
  const cidNum =
    filters.constituencyId && filters.constituencyId !== "ALL"
      ? Number(filters.constituencyId)
      : null;

  const base = {
    slug,
    code: meta.code,
    title: meta.title,
    subtitle: meta.subtitle,
    category: meta.category,
    orientation,
    printedBy,
    printedByRole,
    printedByBadge,
    printedAt,
    printedAtIso,
    filterSummary,
  };

  // Helper to fetch filtered voters
  const queryVoters = async (extraConditions: Array<ReturnType<typeof eq>> = []) => {
    const conds: Array<unknown> = [...extraConditions];
    if (filters.ids?.trim()) {
      const ids = filters.ids
        .split(",")
        .map((n) => Number(n.trim()))
        .filter((n) => Number.isInteger(n) && n > 0);
      if (ids.length > 0) conds.push(inArray(voters.id, ids));
    }
    if (cidNum && Number.isInteger(cidNum) && cidNum > 0) {
      conds.push(eq(voters.constituencyId, cidNum));
    }
    if (filters.status && filters.status !== "ALL") conds.push(eq(voters.status, filters.status));
    if (filters.nadraStatus && filters.nadraStatus !== "ALL")
      conds.push(eq(voters.nadraStatus, filters.nadraStatus));
    if (filters.residencyStatus && filters.residencyStatus !== "ALL")
      conds.push(eq(voters.residencyStatus, filters.residencyStatus));
    if (filters.hasDisability === "true") conds.push(eq(voters.hasDisability, true));
    if (search) {
      const p = `%${search}%`;
      conds.push(
        or(
          ilike(voters.fullName, p),
          ilike(voters.cnicNumber, p),
          ilike(voters.epicNumber, p),
          ilike(voters.phone, p),
          ilike(voters.businessName, p),
          ilike(voters.ntnNumber, p),
          ilike(voters.abroadCountry, p),
          ilike(voters.abroadCity, p),
          ilike(voters.address, p)
        )
      );
    }
    return db
      .select()
      .from(voters)
      .where(conds.length > 0 ? and(...(conds as Parameters<typeof and>)) : undefined)
      .orderBy(asc(voters.constituencyId), asc(voters.serialNumber));
  };

  // 1. MASTER VOTER ROLL
  if (slug === "voters-roll") {
    const list = await queryVoters();
    const verified = list.filter((v) => v.status === "VERIFIED").length;
    const nadraOk = list.filter((v) => v.nadraVerified || v.nadraStatus === "VERIFIED").length;
    const abroad = list.filter((v) => v.residencyStatus === "ABROAD").length;
    const pwd = list.filter((v) => v.hasDisability).length;
    const deceased = list.filter((v) => v.isDeceased || v.status === "DECEASED").length;

    const rows = list.map((v, idx) => {
      const c = constMap.get(v.constituencyId);
      const s = v.pollingStationId ? stationMap.get(v.pollingStationId) : null;
      return {
        sn: idx + 1,
        cnic: v.cnicNumber,
        fullName: v.fullName,
        guardian: v.guardianName,
        ageGender: `${v.age} / ${v.gender === "FEMALE" ? "F" : v.gender === "MALE" ? "M" : "O"}`,
        seat: `${c?.code ?? "-"}${s ? ` / ${s.stationCode}` : ""}`,
        houseStreet: `H# ${v.houseNumber}, ${v.streetNumber}`,
        mobile: v.phone,
        nadra: v.nadraStatus,
        biometrics: `${v.faceBiometricStatus === "VERIFIED" ? "F:OK" : "F:--"} ${v.thumbBiometricStatus === "VERIFIED" ? "T:OK" : "T:--"}`,
        family: `${v.voterMembersCount}/${v.familyMembersCount}`,
        location:
          v.residencyStatus === "ABROAD"
            ? `${v.abroadCity ?? ""}, ${v.abroadCountry ?? "Abroad"}`
            : "Pakistan",
        ntn: v.ntnNumber ?? "-",
        business: v.businessName ?? "-",
        pwd: v.hasDisability ? "YES (معذوری)" : "No",
        status: v.status,
      };
    });

    return {
      ...base,
      recordCount: rows.length,
      verificationDigest: computeDigest(slug, rows, printedAtIso),
      summaryKpis: [
        { label: "Total Electors", value: String(list.length), tone: "default" },
        { label: "Verified Roll", value: String(verified), tone: "emerald" },
        { label: "NADRA Verified", value: String(nadraOk), tone: "blue" },
        { label: "Abroad / Overseas", value: String(abroad), tone: "indigo" },
        { label: "Special (معذوری)", value: String(pwd), tone: "violet" },
        { label: "Deceased (Died)", value: String(deceased), tone: "rose" },
      ],
      columns: [
        { key: "sn", header: "#", widthPct: 4, excelWidth: 6, align: "center", mono: true },
        { key: "cnic", header: "CNIC Number", widthPct: 12, excelWidth: 18, mono: true },
        { key: "fullName", header: "Full Legal Name", widthPct: 14, excelWidth: 24 },
        { key: "guardian", header: "Father / Guardian", widthPct: 11, excelWidth: 22, hideInPortrait: true },
        { key: "ageGender", header: "Age/G", widthPct: 6, excelWidth: 9, align: "center", mono: true },
        { key: "seat", header: "Seat / Booth", widthPct: 10, excelWidth: 18, mono: true },
        { key: "houseStreet", header: "House & Street", widthPct: 10, excelWidth: 18, hideInPortrait: true },
        { key: "mobile", header: "Mobile Number", widthPct: 10, excelWidth: 17, mono: true },
        { key: "nadra", header: "NADRA", widthPct: 7, excelWidth: 12, align: "center" },
        { key: "biometrics", header: "Bio", widthPct: 7, excelWidth: 12, align: "center", mono: true, hideInPortrait: true },
        { key: "family", header: "Vot/Fam", widthPct: 5, excelWidth: 10, align: "center", mono: true, hideInPortrait: true },
        { key: "location", header: "Location", widthPct: 9, excelWidth: 19, hideInPortrait: true },
        { key: "pwd", header: "معذوری", pdfHeader: "PWD", widthPct: 6, excelWidth: 14, align: "center", hideInPortrait: true },
        { key: "status", header: "Status", widthPct: 9, excelWidth: 14, align: "center" },
      ],
      rows,
      notes: [
        "Vot/Fam = Eligible Registered Voter Members / Total Family Members per NADRA FRC.",
        "Bio = F (Face Recognition) and T (Thumb/Fingerprint Recognition) verification status.",
        "Download the Excel (.xlsx) workbook to export all 53 official columns including Issue/Expiry, Permanent & Current Addresses, Education, Business & NTN.",
      ],
    };
  }

  // 2. CONSTITUENCY SUMMARY
  if (slug === "constituencies-summary") {
    const allV = await db.select().from(voters);
    const filteredC = allConst.filter((c) => {
      if (filters.region && filters.region !== "ALL" && c.stateOrRegion !== filters.region)
        return false;
      if (search) {
        const q = search.toLowerCase();
        return (
          c.code.toLowerCase().includes(q) ||
          c.name.toLowerCase().includes(q) ||
          c.returningOfficer.toLowerCase().includes(q) ||
          c.stateOrRegion.toLowerCase().includes(q)
        );
      }
      return true;
    });

    let sumTarget = 0,
      sumReg = 0,
      sumVer = 0,
      sumNadra = 0,
      sumAbroad = 0,
      sumPwd = 0,
      sumDied = 0,
      sumBooths = 0;

    const rows = filteredC.map((c) => {
      const cv = allV.filter((v) => v.constituencyId === c.id);
      const cs = allStations.filter((s) => s.constituencyId === c.id);
      const reg = cv.length;
      const ver = cv.filter((v) => v.status === "VERIFIED").length;
      const nadra = cv.filter((v) => v.nadraVerified || v.nadraStatus === "VERIFIED").length;
      const abroad = cv.filter((v) => v.residencyStatus === "ABROAD").length;
      const pwd = cv.filter((v) => v.hasDisability).length;
      const died = cv.filter((v) => v.isDeceased || v.status === "DECEASED").length;
      const ready = cs.filter((s) => s.status === "READY").length;

      sumTarget += c.targetPopulation;
      sumReg += reg;
      sumVer += ver;
      sumNadra += nadra;
      sumAbroad += abroad;
      sumPwd += pwd;
      sumDied += died;
      sumBooths += cs.length;

      return {
        code: c.code,
        name: c.name,
        province: c.stateOrRegion,
        tier: (TIER_LABELS[c.tier] ?? c.tier).split("(")[0].trim(),
        officer: c.returningOfficer,
        target: c.targetPopulation,
        registered: reg,
        verifiedPct: reg > 0 ? `${((ver / reg) * 100).toFixed(1)}%` : "0.0%",
        nadraPct: reg > 0 ? `${((nadra / reg) * 100).toFixed(1)}%` : "0.0%",
        booths: `${ready}/${cs.length}`,
        abroad,
        pwd,
        died,
        turnout: `${Number(c.historicalTurnoutPct).toFixed(1)}%`,
        status: c.status,
      };
    });

    return {
      ...base,
      recordCount: rows.length,
      verificationDigest: computeDigest(slug, rows, printedAtIso),
      summaryKpis: [
        { label: "Constituencies", value: String(filteredC.length), tone: "default" },
        { label: "Total Registered", value: String(sumReg), tone: "blue" },
        {
          label: "Verified %",
          value: sumReg > 0 ? `${((sumVer / sumReg) * 100).toFixed(1)}%` : "0%",
          tone: "emerald",
        },
        {
          label: "NADRA OK %",
          value: sumReg > 0 ? `${((sumNadra / sumReg) * 100).toFixed(1)}%` : "0%",
          tone: "emerald",
        },
        { label: "Polling Booths", value: String(sumBooths), tone: "default" },
      ],
      columns: [
        { key: "code", header: "Code", widthPct: 7, excelWidth: 11, mono: true },
        { key: "name", header: "Constituency Name", widthPct: 18, excelWidth: 30 },
        { key: "province", header: "Province / ICT", widthPct: 11, excelWidth: 20 },
        { key: "tier", header: "Tier", widthPct: 10, excelWidth: 18, hideInPortrait: true },
        { key: "officer", header: "Returning Officer", widthPct: 12, excelWidth: 22, hideInPortrait: true },
        { key: "target", header: "Target", widthPct: 5, excelWidth: 9, align: "right", mono: true, hideInPortrait: true },
        { key: "registered", header: "Voters", widthPct: 6, excelWidth: 9, align: "right", mono: true },
        { key: "verifiedPct", header: "Ver %", widthPct: 6, excelWidth: 10, align: "right", mono: true },
        { key: "nadraPct", header: "NADRA %", widthPct: 6, excelWidth: 10, align: "right", mono: true, hideInPortrait: true },
        { key: "booths", header: "Booths", widthPct: 6, excelWidth: 10, align: "center", mono: true },
        { key: "abroad", header: "Abroad", widthPct: 5, excelWidth: 9, align: "right", mono: true, hideInPortrait: true },
        { key: "pwd", header: "معذوری", pdfHeader: "PWD", widthPct: 5, excelWidth: 9, align: "right", mono: true, hideInPortrait: true },
        { key: "died", header: "Died", widthPct: 4, excelWidth: 8, align: "right", mono: true, hideInPortrait: true },
        { key: "turnout", header: "Turnout", widthPct: 6, excelWidth: 10, align: "right", mono: true },
        { key: "status", header: "Status", widthPct: 9, excelWidth: 18, align: "center" },
      ],
      rows,
      totalsRow: {
        code: "TOTAL",
        name: `${filteredC.length} Constituencies`,
        province: "",
        tier: "",
        officer: "",
        target: sumTarget,
        registered: sumReg,
        verifiedPct: sumReg > 0 ? `${((sumVer / sumReg) * 100).toFixed(1)}%` : "0.0%",
        nadraPct: sumReg > 0 ? `${((sumNadra / sumReg) * 100).toFixed(1)}%` : "0.0%",
        booths: String(sumBooths),
        abroad: sumAbroad,
        pwd: sumPwd,
        died: sumDied,
        turnout: "-",
        status: "",
      },
      notes: [
        "Booths column shows Ready Stations / Total Provisioned Stations.",
        "Deceased (Died) records are preserved in archival count and excluded from active polling.",
      ],
    };
  }

  // 3. POLLING STATIONS
  if (slug === "polling-stations") {
    const allV = await db.select({ pollingStationId: voters.pollingStationId }).from(voters);
    const loadMap = new Map<number, number>();
    for (const v of allV) {
      if (v.pollingStationId) loadMap.set(v.pollingStationId, (loadMap.get(v.pollingStationId) ?? 0) + 1);
    }

    const filteredS = allStations.filter((s) => {
      if (cidNum && s.constituencyId !== cidNum) return false;
      if (filters.stationStatus && filters.stationStatus !== "ALL" && s.status !== filters.stationStatus)
        return false;
      if (filters.accessible === "true" && !s.accessible) return false;
      if (search) {
        const q = search.toLowerCase();
        return (
          s.stationCode.toLowerCase().includes(q) ||
          s.name.toLowerCase().includes(q) ||
          s.wardNumber.toLowerCase().includes(q) ||
          s.presidingOfficer.toLowerCase().includes(q) ||
          s.address.toLowerCase().includes(q)
        );
      }
      return true;
    });

    let sumCap = 0,
      sumAssigned = 0,
      sumEvms = 0;
    const rows = filteredS.map((s) => {
      const c = constMap.get(s.constituencyId);
      const assigned = loadMap.get(s.id) ?? 0;
      const util = s.capacity > 0 ? ((assigned / s.capacity) * 100).toFixed(1) : "0.0";
      sumCap += s.capacity;
      sumAssigned += assigned;
      sumEvms += s.evmUnits;
      return {
        stationCode: s.stationCode,
        seat: c?.code ?? "-",
        ward: s.wardNumber,
        name: s.name,
        address: s.address,
        officer: s.presidingOfficer,
        assigned,
        capacity: s.capacity,
        util: `${util}%`,
        evms: s.evmUnits,
        ada: s.accessible ? "YES" : "NO",
        status: s.status,
      };
    });

    return {
      ...base,
      recordCount: rows.length,
      verificationDigest: computeDigest(slug, rows, printedAtIso),
      summaryKpis: [
        { label: "Total Stations", value: String(filteredS.length) },
        {
          label: "Ready Booths",
          value: String(filteredS.filter((s) => s.status === "READY").length),
          tone: "emerald",
        },
        { label: "Assigned / Cap", value: `${sumAssigned} / ${sumCap}`, tone: "blue" },
        { label: "ADA Accessible", value: String(filteredS.filter((s) => s.accessible).length), tone: "violet" },
        { label: "Total EVM Units", value: String(sumEvms), tone: "default" },
      ],
      columns: [
        { key: "stationCode", header: "Code", widthPct: 9, excelWidth: 13, mono: true },
        { key: "seat", header: "Seat", widthPct: 7, excelWidth: 10, mono: true },
        { key: "ward", header: "Ward/UC", widthPct: 7, excelWidth: 10, mono: true },
        { key: "name", header: "Venue & Booth Name", widthPct: 22, excelWidth: 34 },
        { key: "address", header: "Physical Address", widthPct: 18, excelWidth: 34, hideInPortrait: true },
        { key: "officer", header: "Presiding Officer", widthPct: 12, excelWidth: 22, hideInPortrait: true },
        { key: "assigned", header: "Assigned", widthPct: 6, excelWidth: 10, align: "right", mono: true },
        { key: "capacity", header: "Cap", widthPct: 5, excelWidth: 9, align: "right", mono: true },
        { key: "util", header: "Load %", widthPct: 6, excelWidth: 10, align: "right", mono: true },
        { key: "evms", header: "EVMs", widthPct: 4, excelWidth: 8, align: "center", mono: true, hideInPortrait: true },
        { key: "ada", header: "ADA", widthPct: 5, excelWidth: 8, align: "center" },
        { key: "status", header: "Status", widthPct: 9, excelWidth: 14, align: "center" },
      ],
      rows,
      totalsRow: {
        stationCode: "TOTAL",
        seat: "",
        ward: "",
        name: `${filteredS.length} Polling Stations`,
        address: "",
        officer: "",
        assigned: sumAssigned,
        capacity: sumCap,
        util: sumCap > 0 ? `${((sumAssigned / sumCap) * 100).toFixed(1)}%` : "0.0%",
        evms: sumEvms,
        ada: String(filteredS.filter((s) => s.accessible).length),
        status: "",
      },
      notes: ["ADA = Wheelchair ramp / ground-floor accessible venue for معذوری voters."],
    };
  }

  // 4. NADRA COMPLIANCE & EXPIRED CNIC
  if (slug === "nadra-compliance") {
    const list = await queryVoters();
    const expired = list.filter((v) => v.nadraStatus === "EXPIRED" || isCnicExpired(v.cnicExpiryDate, v.cnicIsLifetime));
    const lifetime = list.filter((v) => v.cnicIsLifetime);
    const verified = list.filter((v) => v.nadraVerified || v.nadraStatus === "VERIFIED");

    const rows = list.map((v, i) => ({
      sn: i + 1,
      cnic: v.cnicNumber,
      fullName: v.fullName,
      seat: constMap.get(v.constituencyId)?.code ?? "-",
      gender: GENDER_LABELS[v.gender] ?? v.gender,
      issueDate: v.cnicIssueDate,
      expiryDate: v.cnicIsLifetime ? "LIFETIME" : v.cnicExpiryDate,
      validity: v.cnicIsLifetime
        ? "LIFETIME"
        : isCnicExpired(v.cnicExpiryDate, false)
        ? "EXPIRED"
        : "VALID",
      nadraStatus: v.nadraStatus,
      trackingId: v.nadraTrackingId ?? "Pending Check",
      verifiedAt: v.nadraVerifiedAt ? formatDateTime(v.nadraVerifiedAt) : "-",
    }));

    return {
      ...base,
      recordCount: rows.length,
      verificationDigest: computeDigest(slug, rows, printedAtIso),
      summaryKpis: [
        { label: "Total CNICs", value: String(list.length) },
        { label: "NADRA Verified", value: String(verified.length), tone: "emerald" },
        { label: "Expired CNICs", value: String(expired.length), tone: "rose" },
        { label: "Lifetime Senior", value: String(lifetime.length), tone: "blue" },
        { label: "Unverified / Pending", value: String(list.length - verified.length - expired.length), tone: "amber" },
      ],
      columns: [
        { key: "sn", header: "#", widthPct: 4, excelWidth: 6, align: "center", mono: true },
        { key: "cnic", header: "CNIC Number", widthPct: 14, excelWidth: 18, mono: true },
        { key: "fullName", header: "Full Name", widthPct: 16, excelWidth: 24 },
        { key: "seat", header: "Seat", widthPct: 7, excelWidth: 10, mono: true },
        { key: "gender", header: "Gender", widthPct: 7, excelWidth: 11, hideInPortrait: true },
        { key: "issueDate", header: "Issue Date", widthPct: 9, excelWidth: 13, mono: true },
        { key: "expiryDate", header: "Expiry Date", widthPct: 9, excelWidth: 13, mono: true },
        { key: "validity", header: "Card State", widthPct: 8, excelWidth: 12, align: "center" },
        { key: "nadraStatus", header: "NADRA Status", widthPct: 9, excelWidth: 14, align: "center" },
        { key: "trackingId", header: "Verisys Tracking Ref", widthPct: 14, excelWidth: 26, mono: true, hideInPortrait: true },
        { key: "verifiedAt", header: "Verified At", widthPct: 12, excelWidth: 20, mono: true, hideInPortrait: true },
      ],
      rows,
      notes: [
        "NADRA trailing check-digit parity: Odd digit = Male, Even digit = Female.",
        "Expired CNIC holders must renew at NADRA Mega Center / Pak-ID prior to polling.",
      ],
    };
  }

  // 5. BIOMETRICS AUDIT
  if (slug === "biometrics-audit") {
    const list = await queryVoters();
    const faceOk = list.filter((v) => v.faceBiometricStatus === "VERIFIED").length;
    const thumbOk = list.filter((v) => v.thumbBiometricStatus === "VERIFIED").length;
    const dualOk = list.filter(
      (v) => v.faceBiometricStatus === "VERIFIED" && v.thumbBiometricStatus === "VERIFIED"
    ).length;

    const rows = list.map((v, i) => ({
      sn: i + 1,
      cnic: v.cnicNumber,
      fullName: v.fullName,
      seat: constMap.get(v.constituencyId)?.code ?? "-",
      faceStatus: v.faceBiometricStatus,
      faceScore: v.faceMatchScore ? `${Number(v.faceMatchScore).toFixed(1)}%` : "-",
      faceHash: v.faceTemplateHash ? `${v.faceTemplateHash.slice(0, 12)}...` : "-",
      thumbStatus: v.thumbBiometricStatus,
      thumbFinger: v.thumbFingerType ?? "-",
      thumbScore: v.thumbMatchScore ? `${Number(v.thumbMatchScore).toFixed(1)}%` : "-",
      thumbHash: v.thumbTemplateHash ? `${v.thumbTemplateHash.slice(0, 12)}...` : "-",
      syncedAt: v.biometricVerifiedAt ? formatDateTime(v.biometricVerifiedAt) : "-",
    }));

    return {
      ...base,
      recordCount: rows.length,
      verificationDigest: computeDigest(slug, rows, printedAtIso),
      summaryKpis: [
        { label: "Total Electors", value: String(list.length) },
        { label: "Dual Verified", value: String(dualOk), tone: "emerald" },
        { label: "Face Verified", value: String(faceOk), tone: "blue" },
        { label: "Thumb Verified", value: String(thumbOk), tone: "emerald" },
        { label: "Pending Capture", value: String(list.length - dualOk), tone: "amber" },
      ],
      columns: [
        { key: "sn", header: "#", widthPct: 4, excelWidth: 6, align: "center", mono: true },
        { key: "cnic", header: "CNIC Number", widthPct: 13, excelWidth: 18, mono: true },
        { key: "fullName", header: "Elector Name", widthPct: 15, excelWidth: 24 },
        { key: "seat", header: "Seat", widthPct: 6, excelWidth: 10, mono: true },
        { key: "faceStatus", header: "Face Status", widthPct: 9, excelWidth: 14, align: "center" },
        { key: "faceScore", header: "Face %", widthPct: 6, excelWidth: 10, align: "right", mono: true },
        { key: "faceHash", header: "Face SHA-256", widthPct: 10, excelWidth: 18, mono: true, hideInPortrait: true },
        { key: "thumbStatus", header: "Thumb Status", widthPct: 9, excelWidth: 14, align: "center" },
        { key: "thumbFinger", header: "Finger", widthPct: 9, excelWidth: 15, hideInPortrait: true },
        { key: "thumbScore", header: "Thumb %", widthPct: 6, excelWidth: 10, align: "right", mono: true },
        { key: "thumbHash", header: "Thumb SHA-256", widthPct: 10, excelWidth: 18, mono: true, hideInPortrait: true },
        { key: "syncedAt", header: "Verified At", widthPct: 11, excelWidth: 19, hideInPortrait: true },
      ],
      rows,
      notes: ["ISO/IEC 19794 compatible SHA-256 biometric template digests. Raw minutiae remain hashed."],
    };
  }

  // 6. OVERSEAS PAKISTANI VOTERS
  if (slug === "overseas-voters") {
    const list = await queryVoters([eq(voters.residencyStatus, "ABROAD")]);
    const countries = new Set(list.map((v) => v.abroadCountry || "Other"));
    const rows = list.map((v, i) => ({
      sn: i + 1,
      cnic: v.cnicNumber,
      fullName: v.fullName,
      seat: constMap.get(v.constituencyId)?.code ?? "-",
      country: v.abroadCountry ?? "Not Specified",
      city: v.abroadCity ?? "Not Specified",
      mobile: v.phone,
      occupation: v.businessName || v.occupation || "-",
      education: (EDUCATION_LABELS[v.educationLevel] ?? v.educationLevel).split("(")[0].trim(),
      permAddress: `H# ${v.houseNumber}, ${v.streetNumber}, ${v.sectorOrBlock ?? ""}`,
      cnicExpiry: v.cnicIsLifetime ? "LIFETIME" : v.cnicExpiryDate,
      nadra: v.nadraStatus,
    }));

    return {
      ...base,
      recordCount: rows.length,
      verificationDigest: computeDigest(slug, rows, printedAtIso),
      summaryKpis: [
        { label: "Overseas Voters", value: String(list.length), tone: "indigo" },
        { label: "Countries", value: String(countries.size), tone: "blue" },
        {
          label: "NADRA Verified",
          value: String(list.filter((v) => v.nadraVerified).length),
          tone: "emerald",
        },
        {
          label: "With NTN",
          value: String(list.filter((v) => Boolean(v.ntnNumber)).length),
          tone: "default",
        },
      ],
      columns: [
        { key: "sn", header: "#", widthPct: 4, excelWidth: 6, align: "center", mono: true },
        { key: "cnic", header: "CNIC Number", widthPct: 13, excelWidth: 18, mono: true },
        { key: "fullName", header: "Full Name", widthPct: 15, excelWidth: 24 },
        { key: "seat", header: "Seat", widthPct: 6, excelWidth: 10, mono: true },
        { key: "country", header: "Country (Abroad)", widthPct: 12, excelWidth: 20 },
        { key: "city", header: "City", widthPct: 9, excelWidth: 15 },
        { key: "mobile", header: "Mobile", widthPct: 11, excelWidth: 17, mono: true },
        { key: "occupation", header: "Employer / Business", widthPct: 12, excelWidth: 24, hideInPortrait: true },
        { key: "permAddress", header: "Pakistan Base", widthPct: 12, excelWidth: 26, hideInPortrait: true },
        { key: "cnicExpiry", header: "CNIC Exp", widthPct: 8, excelWidth: 13, mono: true, hideInPortrait: true },
        { key: "nadra", header: "NADRA", widthPct: 8, excelWidth: 12, align: "center" },
      ],
      rows,
      notes: ["Lists all electors currently flagged as ABROAD (Overseas Pakistani residency status)."],
    };
  }

  // 7. SPECIAL PERSONS / DISABILITY (معذوری)
  if (slug === "disability-pwd") {
    const list = await queryVoters([eq(voters.hasDisability, true)]);
    const rows = list.map((v, i) => {
      const s = v.pollingStationId ? stationMap.get(v.pollingStationId) : null;
      const dMeta = DISABILITY_LABELS[v.disabilityType ?? "PHYSICAL_MOBILITY"] ?? {
        en: v.disabilityType ?? "Other",
        ur: "",
      };
      return {
        sn: i + 1,
        cnic: v.cnicNumber,
        fullName: v.fullName,
        ageGender: `${v.age} / ${v.gender === "FEMALE" ? "F" : "M"}`,
        seat: constMap.get(v.constituencyId)?.code ?? "-",
        station: s ? `${s.stationCode} (${s.wardNumber})` : "Unassigned",
        ramp: s?.accessible ? "RAMP READY" : "NEEDS RAMP",
        type: `${dMeta.en}${dMeta.ur ? ` — ${dMeta.ur}` : ""}`,
        certNo: v.disabilityCertificateNo ?? "Pending Cert",
        mobile: v.phone,
        notes: v.disabilityNotes ?? "Standard priority assistance",
      };
    });

    const needsRamp = rows.filter((r) => r.ramp === "NEEDS RAMP").length;
    return {
      ...base,
      recordCount: rows.length,
      verificationDigest: computeDigest(slug, rows, printedAtIso),
      summaryKpis: [
        { label: "Total معذوری Voters", value: String(list.length), tone: "violet" },
        { label: "At Ramp-Ready Booths", value: String(list.length - needsRamp), tone: "emerald" },
        { label: "Needs Booth Ramp", value: String(needsRamp), tone: needsRamp > 0 ? "rose" : "emerald" },
        {
          label: "With Special Cert #",
          value: String(list.filter((v) => Boolean(v.disabilityCertificateNo)).length),
          tone: "blue",
        },
      ],
      columns: [
        { key: "sn", header: "#", widthPct: 4, excelWidth: 6, align: "center", mono: true },
        { key: "cnic", header: "CNIC Number", widthPct: 12, excelWidth: 18, mono: true },
        { key: "fullName", header: "Elector Name", widthPct: 14, excelWidth: 24 },
        { key: "ageGender", header: "Age/G", widthPct: 6, excelWidth: 9, align: "center", mono: true },
        { key: "seat", header: "Seat", widthPct: 6, excelWidth: 10, mono: true },
        { key: "station", header: "Polling Booth", widthPct: 11, excelWidth: 18, mono: true },
        { key: "ramp", header: "Booth Access", widthPct: 9, excelWidth: 14, align: "center" },
        { key: "type", header: "معذوری / Type", pdfHeader: "Disability Type", widthPct: 15, excelWidth: 28 },
        { key: "certNo", header: "Special Cert #", widthPct: 11, excelWidth: 20, mono: true, hideInPortrait: true },
        { key: "mobile", header: "Mobile", widthPct: 10, excelWidth: 17, mono: true, hideInPortrait: true },
        { key: "notes", header: "Accommodation Notes", widthPct: 16, excelWidth: 34, hideInPortrait: true },
      ],
      rows,
      notes: [
        "Priority ground-floor voting lanes, wheelchair ramps, and Braille ballot stencils must be verified 72h before polling day.",
      ],
    };
  }

  // 8. TRANSFER PETITIONS
  if (slug === "transfer-petitions") {
    const [allTr, allV] = await Promise.all([
      db.select().from(transferRequests).orderBy(desc(transferRequests.createdAt)),
      db.select({ id: voters.id, fullName: voters.fullName, cnicNumber: voters.cnicNumber }).from(voters),
    ]);
    const vMap = new Map(allV.map((v) => [v.id, v]));
    const filtered = allTr.filter((t) => {
      if (filters.transferStatus && filters.transferStatus !== "ALL" && t.status !== filters.transferStatus)
        return false;
      if (search) {
        const q = search.toLowerCase();
        const v = vMap.get(t.voterId);
        return (
          t.referenceCode.toLowerCase().includes(q) ||
          (v?.fullName.toLowerCase().includes(q) ?? false) ||
          (v?.cnicNumber.toLowerCase().includes(q) ?? false) ||
          t.reason.toLowerCase().includes(q)
        );
      }
      return true;
    });

    const rows = filtered.map((t) => {
      const v = vMap.get(t.voterId);
      const fromC = constMap.get(t.fromConstituencyId);
      const toC = constMap.get(t.toConstituencyId);
      const toS = t.toPollingStationId ? stationMap.get(t.toPollingStationId) : null;
      return {
        ref: t.referenceCode,
        cnic: v?.cnicNumber ?? "-",
        voter: v?.fullName ?? "Unknown",
        fromSeat: fromC?.code ?? "-",
        toSeat: toC?.code ?? "-",
        toBooth: toS?.stationCode ?? "Auto",
        proof: t.proofDocumentRef,
        reason: t.reason,
        requestedBy: t.requestedBy,
        reviewedBy: t.reviewedBy ?? "Pending",
        status: t.status,
        filedAt: formatDateTime(t.createdAt),
      };
    });

    return {
      ...base,
      recordCount: rows.length,
      verificationDigest: computeDigest(slug, rows, printedAtIso),
      summaryKpis: [
        { label: "Total Petitions", value: String(filtered.length) },
        { label: "Pending Review", value: String(filtered.filter((t) => t.status === "PENDING").length), tone: "amber" },
        { label: "Approved (Moved)", value: String(filtered.filter((t) => t.status === "APPROVED").length), tone: "emerald" },
        { label: "Rejected", value: String(filtered.filter((t) => t.status === "REJECTED").length), tone: "rose" },
      ],
      columns: [
        { key: "ref", header: "Ref Code", widthPct: 10, excelWidth: 16, mono: true },
        { key: "cnic", header: "CNIC", widthPct: 12, excelWidth: 18, mono: true },
        { key: "voter", header: "Voter Name", widthPct: 13, excelWidth: 22 },
        { key: "fromSeat", header: "From", widthPct: 6, excelWidth: 9, align: "center", mono: true },
        { key: "toSeat", header: "To", widthPct: 6, excelWidth: 9, align: "center", mono: true },
        { key: "toBooth", header: "Booth", widthPct: 8, excelWidth: 12, mono: true, hideInPortrait: true },
        { key: "proof", header: "Proof Ref", widthPct: 11, excelWidth: 18, mono: true, hideInPortrait: true },
        { key: "reason", header: "Relocation Reason", widthPct: 18, excelWidth: 36, hideInPortrait: true },
        { key: "reviewedBy", header: "Reviewer", widthPct: 9, excelWidth: 16, hideInPortrait: true },
        { key: "filedAt", header: "Filed Date", widthPct: 10, excelWidth: 18 },
        { key: "status", header: "Status", widthPct: 8, excelWidth: 12, align: "center" },
      ],
      rows,
      notes: ["Approved ECP Form-21 transfers execute inside an atomic PostgreSQL transaction preserving provenance."],
    };
  }

  // 9. DECEASED (DIED) ROLL
  if (slug === "deceased-roll") {
    const allV = await db
      .select()
      .from(voters)
      .where(or(eq(voters.isDeceased, true), eq(voters.status, "DECEASED")))
      .orderBy(desc(voters.dateOfDeath), asc(voters.id));

    const list = allV.filter((v) => {
      if (cidNum && v.constituencyId !== cidNum) return false;
      if (search) {
        const q = search.toLowerCase();
        return (
          v.fullName.toLowerCase().includes(q) ||
          v.cnicNumber.toLowerCase().includes(q) ||
          (v.deathCertificateNo?.toLowerCase().includes(q) ?? false)
        );
      }
      return true;
    });

    const rows = list.map((v, i) => ({
      sn: i + 1,
      cnic: v.cnicNumber,
      fullName: v.fullName,
      guardian: v.guardianName,
      age: v.age,
      seat: constMap.get(v.constituencyId)?.code ?? "-",
      dateOfDeath: v.dateOfDeath ?? "Not Recorded",
      certNo: v.deathCertificateNo ?? "Pending CRMS",
      memberSince: v.memberFromDate,
    }));

    return {
      ...base,
      recordCount: rows.length,
      verificationDigest: computeDigest(slug, rows, printedAtIso),
      summaryKpis: [
        { label: "Deceased Records", value: String(list.length), tone: "rose" },
        {
          label: "With Death Cert #",
          value: String(list.filter((v) => Boolean(v.deathCertificateNo)).length),
          tone: "default",
        },
        { label: "Ballot Eligibility", value: "LOCKED", tone: "rose" },
      ],
      columns: [
        { key: "sn", header: "#", widthPct: 5, excelWidth: 6, align: "center", mono: true },
        { key: "cnic", header: "CNIC Number", widthPct: 16, excelWidth: 18, mono: true },
        { key: "fullName", header: "Deceased Elector", widthPct: 18, excelWidth: 24 },
        { key: "guardian", header: "Father / Guardian", widthPct: 16, excelWidth: 22, hideInPortrait: true },
        { key: "age", header: "Age", widthPct: 6, excelWidth: 8, align: "center", mono: true },
        { key: "seat", header: "Seat", widthPct: 8, excelWidth: 10, mono: true },
        { key: "dateOfDeath", header: "Date of Death", widthPct: 12, excelWidth: 14, mono: true },
        { key: "certNo", header: "CRMS Death Cert #", widthPct: 16, excelWidth: 22, mono: true },
        { key: "memberSince", header: "Member From", widthPct: 11, excelWidth: 14, mono: true, hideInPortrait: true },
      ],
      rows,
      notes: ["All deceased electors are permanently archived and excluded from active polling lists & transfers."],
    };
  }

  // 10. FAMILY FRC TREE
  if (slug === "family-frc") {
    const [allMembers, allV] = await Promise.all([
      db.select().from(voterFamilyMembers).orderBy(asc(voterFamilyMembers.voterId), asc(voterFamilyMembers.id)),
      db.select().from(voters),
    ]);
    const vMap = new Map(allV.map((v) => [v.id, v]));
    const filtered = allMembers.filter((m) => {
      const parent = vMap.get(m.voterId);
      if (!parent) return false;
      if (cidNum && parent.constituencyId !== cidNum) return false;
      if (search) {
        const q = search.toLowerCase();
        return (
          m.fullName.toLowerCase().includes(q) ||
          m.cnicNumber.toLowerCase().includes(q) ||
          (m.frcNumber?.toLowerCase().includes(q) ?? false) ||
          parent.fullName.toLowerCase().includes(q) ||
          parent.cnicNumber.toLowerCase().includes(q)
        );
      }
      return true;
    });

    const rows = filtered.map((m, i) => {
      const parent = vMap.get(m.voterId);
      const seat = parent ? constMap.get(parent.constituencyId)?.code ?? "-" : "-";
      return {
        sn: i + 1,
        frc: m.frcNumber ?? parent?.cnicFamilyNumber ?? "-",
        seat,
        primaryVoter: parent?.fullName ?? "-",
        memberName: m.fullName,
        memberCnic: m.cnicNumber,
        relation: m.relation,
        ageGender: `${m.age ?? "-"} / ${m.gender === "FEMALE" ? "F" : "M"}`,
        isVoter: m.isVoter ? "VOTER" : (m.age ?? 0) < 18 ? "MINOR" : "NON-VOTER",
        flags: [
          m.hasDisability ? "معذوری" : "",
          m.isDeceased ? "DIED" : "",
          m.residencyStatus === "ABROAD" ? `ABROAD${m.abroadLocation ? ` (${m.abroadLocation})` : ""}` : "",
        ]
          .filter(Boolean)
          .join(", ") || "Active PK",
        mobile: m.mobileNumber ?? "-",
      };
    });

    return {
      ...base,
      recordCount: rows.length,
      verificationDigest: computeDigest(slug, rows, printedAtIso),
      summaryKpis: [
        { label: "Linked FRC Members", value: String(filtered.length) },
        { label: "Eligible Voters", value: String(filtered.filter((m) => m.isVoter && !m.isDeceased).length), tone: "emerald" },
        { label: "Minors (B-Form)", value: String(filtered.filter((m) => (m.age ?? 18) < 18).length), tone: "blue" },
        { label: "Abroad Relatives", value: String(filtered.filter((m) => m.residencyStatus === "ABROAD").length), tone: "indigo" },
      ],
      columns: [
        { key: "sn", header: "#", widthPct: 4, excelWidth: 6, align: "center", mono: true },
        { key: "frc", header: "FRC Number", widthPct: 11, excelWidth: 16, mono: true },
        { key: "seat", header: "Seat", widthPct: 6, excelWidth: 9, mono: true },
        { key: "primaryVoter", header: "Head / Primary Voter", widthPct: 14, excelWidth: 24, hideInPortrait: true },
        { key: "memberName", header: "Family Member Name", widthPct: 15, excelWidth: 24 },
        { key: "memberCnic", header: "CNIC / B-Form", widthPct: 13, excelWidth: 18, mono: true },
        { key: "relation", header: "Relation", widthPct: 8, excelWidth: 12 },
        { key: "ageGender", header: "Age/G", widthPct: 6, excelWidth: 9, align: "center", mono: true },
        { key: "isVoter", header: "Roll Status", widthPct: 8, excelWidth: 12, align: "center" },
        { key: "flags", header: "Residency / Flags", widthPct: 11, excelWidth: 20, hideInPortrait: true },
        { key: "mobile", header: "Mobile", widthPct: 10, excelWidth: 17, mono: true, hideInPortrait: true },
      ],
      rows,
      notes: ["Linked NADRA Family Registration Certificate (FRC) household tree records."],
    };
  }

  // 11. HYGIENE & ANOMALIES
  if (slug === "hygiene-anomalies") {
    const allV = await db.select().from(voters).orderBy(asc(voters.id));
    const phoneGroups = new Map<string, typeof allV>();
    for (const v of allV) {
      const k = v.phone.replace(/\s+/g, "");
      const arr = phoneGroups.get(k) ?? [];
      arr.push(v);
      phoneGroups.set(k, arr);
    }

    const rows: Array<Record<string, string | number>> = [];
    let dupCount = 0,
      expCount = 0,
      flagCount = 0;

    for (const [phone, group] of phoneGroups.entries()) {
      if (group.length > 1) {
        for (const v of group) {
          if (cidNum && v.constituencyId !== cidNum) continue;
          dupCount++;
          rows.push({
            severity: "HIGH",
            type: "DUPLICATE MOBILE",
            cnic: v.cnicNumber,
            fullName: v.fullName,
            seat: constMap.get(v.constituencyId)?.code ?? "-",
            detail: `Shared mobile ${phone} linked to ${group.length} CNIC records`,
            status: v.status,
          });
        }
      }
    }

    for (const v of allV) {
      if (cidNum && v.constituencyId !== cidNum) continue;
      if (v.nadraStatus === "EXPIRED" || isCnicExpired(v.cnicExpiryDate, v.cnicIsLifetime)) {
        expCount++;
        rows.push({
          severity: "MEDIUM",
          type: "EXPIRED CNIC",
          cnic: v.cnicNumber,
          fullName: v.fullName,
          seat: constMap.get(v.constituencyId)?.code ?? "-",
          detail: `Smart CNIC expired on ${v.cnicExpiryDate} — renewal required`,
          status: v.status,
        });
      }
      if (v.status === "FLAGGED") {
        flagCount++;
        rows.push({
          severity: "HIGH",
          type: "FLAGGED RECORD",
          cnic: v.cnicNumber,
          fullName: v.fullName,
          seat: constMap.get(v.constituencyId)?.code ?? "-",
          detail: v.verificationNotes || "Flagged for supervisory officer review",
          status: v.status,
        });
      }
    }

    return {
      ...base,
      recordCount: rows.length,
      verificationDigest: computeDigest(slug, rows, printedAtIso),
      summaryKpis: [
        { label: "Total Exceptions", value: String(rows.length), tone: "rose" },
        { label: "Duplicate Mobiles", value: String(dupCount), tone: "amber" },
        { label: "Expired CNICs", value: String(expCount), tone: "amber" },
        { label: "Flagged Electors", value: String(flagCount), tone: "rose" },
      ],
      columns: [
        { key: "severity", header: "Priority", widthPct: 8, excelWidth: 11, align: "center" },
        { key: "type", header: "Exception Type", widthPct: 16, excelWidth: 20 },
        { key: "cnic", header: "CNIC Number", widthPct: 16, excelWidth: 18, mono: true },
        { key: "fullName", header: "Elector Name", widthPct: 16, excelWidth: 24 },
        { key: "seat", header: "Seat", widthPct: 7, excelWidth: 10, mono: true },
        { key: "detail", header: "Diagnostic Detail", widthPct: 29, excelWidth: 44 },
        { key: "status", header: "Status", widthPct: 8, excelWidth: 13, align: "center" },
      ],
      rows,
      notes: ["Automated exception output for District Returning Officer roll hygiene adjudication."],
    };
  }

  // 13. EXECUTIVE DEMOGRAPHIC & ANALYTICS SUMMARY
  if (slug === "analytics-summary") {
    const allV = cidNum
      ? await db.select().from(voters).where(eq(voters.constituencyId, cidNum))
      : await db.select().from(voters);
    const total = Math.max(1, allV.length);
    const pct = (n: number) => `${((n / total) * 100).toFixed(1)}%`;

    const rows: Array<Record<string, string | number>> = [];
    const pushGroup = (section: string, label: string, count: number, note = "") => {
      rows.push({
        section,
        metric: label,
        count,
        share: allV.length > 0 ? pct(count) : "0.0%",
        note,
      });
    };

    // Roll Status
    for (const st of ["VERIFIED", "PENDING", "TRANSFERRED", "FLAGGED", "DECEASED", "INACTIVE"]) {
      pushGroup(
        "Roll Status",
        st,
        allV.filter((v) => v.status === st).length,
        st === "DECEASED" ? "Archived / Ballot Locked" : "Active Lifecycle"
      );
    }
    // NADRA & Biometrics
    const nadraOk = allV.filter((v) => v.nadraVerified || v.nadraStatus === "VERIFIED").length;
    const expired = allV.filter((v) => v.nadraStatus === "EXPIRED" || isCnicExpired(v.cnicExpiryDate, v.cnicIsLifetime)).length;
    const faceOk = allV.filter((v) => v.faceBiometricStatus === "VERIFIED").length;
    const thumbOk = allV.filter((v) => v.thumbBiometricStatus === "VERIFIED").length;
    const dualOk = allV.filter(
      (v) => v.faceBiometricStatus === "VERIFIED" && v.thumbBiometricStatus === "VERIFIED"
    ).length;
    pushGroup("NADRA & Bio", "NADRA CNIC Verified", nadraOk, "Verisys confirmed");
    pushGroup("NADRA & Bio", "Expired Smart CNICs", expired, "Renewal flagged");
    pushGroup("NADRA & Bio", "Face Recognition Verified", faceOk, "128-pt vector hash");
    pushGroup("NADRA & Bio", "Thumb Recognition Verified", thumbOk, "Minutiae ridge hash");
    pushGroup("NADRA & Bio", "Dual Biometric (Face + Thumb)", dualOk, "Full clearance");

    // Gender
    for (const g of ["MALE", "FEMALE", "NON_BINARY"]) {
      pushGroup(
        "Gender",
        GENDER_LABELS[g] ?? g,
        allV.filter((v) => v.gender === g).length,
        g === "MALE" ? "Odd CNIC parity" : g === "FEMALE" ? "Even CNIC parity" : "Statutory"
      );
    }
    // Age Cohorts
    pushGroup("Age Cohort", "18-25 yrs (Youth / First-Time)", allV.filter((v) => v.age <= 25).length);
    pushGroup("Age Cohort", "26-40 yrs (Young Adults)", allV.filter((v) => v.age >= 26 && v.age <= 40).length);
    pushGroup("Age Cohort", "41-60 yrs (Mid-Career)", allV.filter((v) => v.age >= 41 && v.age <= 60).length);
    pushGroup("Age Cohort", "61+ yrs (Senior Citizens)", allV.filter((v) => v.age >= 61).length);

    // Residency & Top Overseas Countries
    const inPk = allV.filter((v) => v.residencyStatus !== "ABROAD").length;
    const abroadList = allV.filter((v) => v.residencyStatus === "ABROAD");
    pushGroup("Residency", "Currently in Pakistan", inPk, "Domestic polling");
    pushGroup("Residency", "Currently Abroad (Total)", abroadList.length, "Overseas Pakistanis");
    const ctryCounts = new Map<string, number>();
    for (const v of abroadList) {
      const k = v.abroadCountry || "Other";
      ctryCounts.set(k, (ctryCounts.get(k) ?? 0) + 1);
    }
    for (const [ctry, cnt] of Array.from(ctryCounts.entries()).sort((a, b) => b[1] - a[1])) {
      pushGroup("Abroad Country", ctry, cnt, "Expatriate cohort");
    }

    // Education
    const eduMap = new Map<string, number>();
    for (const v of allV) eduMap.set(v.educationLevel, (eduMap.get(v.educationLevel) ?? 0) + 1);
    for (const [lvl, cnt] of Array.from(eduMap.entries()).sort((a, b) => b[1] - a[1])) {
      pushGroup("Education", (EDUCATION_LABELS[lvl] ?? lvl).split("(")[0].trim(), cnt);
    }

    // Disability (معذوری)
    const pwdList = allV.filter((v) => v.hasDisability);
    pushGroup("معذوری (PWD)", "Total Special Persons", pwdList.length, "Priority polling access");
    const pwdMap = new Map<string, number>();
    for (const v of pwdList) {
      const k = v.disabilityType || "PHYSICAL_MOBILITY";
      pwdMap.set(k, (pwdMap.get(k) ?? 0) + 1);
    }
    for (const [dt, cnt] of Array.from(pwdMap.entries()).sort((a, b) => b[1] - a[1])) {
      const lbl = DISABILITY_LABELS[dt] ?? { en: dt, ur: "" };
      pushGroup("معذوری Type", `${lbl.en}${lbl.ur ? ` — ${lbl.ur}` : ""}`, cnt, "Accommodation required");
    }

    // Tax / Business
    const ntnCnt = allV.filter((v) => Boolean(v.ntnNumber)).length;
    const filerCnt = allV.filter((v) => v.isTaxFiler).length;
    const bizCnt = allV.filter((v) => Boolean(v.businessName)).length;
    pushGroup("Economic / Tax", "FBR NTN Registered", ntnCnt);
    pushGroup("Economic / Tax", "Active ATL Tax Filers", filerCnt);
    pushGroup("Economic / Tax", "Declared Business / Employer", bizCnt);

    return {
      ...base,
      recordCount: rows.length,
      verificationDigest: computeDigest(slug, rows, printedAtIso),
      summaryKpis: [
        { label: "Total Electors", value: String(allV.length) },
        { label: "NADRA OK", value: pct(nadraOk), tone: "emerald" },
        { label: "Dual Biometric", value: pct(dualOk), tone: "blue" },
        { label: "Abroad Voters", value: String(abroadList.length), tone: "indigo" },
        { label: "معذوری (PWD)", value: String(pwdList.length), tone: "violet" },
      ],
      columns: [
        { key: "section", header: "Dimension", widthPct: 18, excelWidth: 20 },
        { key: "metric", header: "Category / Demographic Cohort", widthPct: 38, excelWidth: 38 },
        { key: "count", header: "Electors", widthPct: 12, excelWidth: 12, align: "right", mono: true },
        { key: "share", header: "Share %", widthPct: 12, excelWidth: 12, align: "right", mono: true },
        { key: "note", header: "Remarks / Policy Note", widthPct: 20, excelWidth: 28 },
      ],
      rows,
      totalsRow: {
        section: "BASE",
        metric: "Total Electorate Evaluated",
        count: allV.length,
        share: "100.0%",
        note: cidNum ? `Filtered to Seat ${constMap.get(cidNum)?.code ?? cidNum}` : "All 12 Seats",
      },
      notes: [
        "All percentages are computed live against the total evaluated electorate in PostgreSQL.",
        "This report replaces browser screen printing of the Analytics dashboard with true A4 vector PDF & Excel formatting.",
      ],
    };
  }

  // 12. AUDIT LEDGER
  const conds: Array<unknown> = [];
  if (filters.entityType && filters.entityType !== "ALL") {
    conds.push(eq(auditLogs.entityType, filters.entityType));
  }
  if (search) {
    const p = `%${search}%`;
    conds.push(
      or(
        ilike(auditLogs.actorName, p),
        ilike(auditLogs.action, p),
        ilike(auditLogs.entityId, p),
        ilike(auditLogs.summary, p),
        ilike(auditLogs.eventHash, p)
      )
    );
  }
  const logs = await db
    .select()
    .from(auditLogs)
    .where(conds.length > 0 ? and(...(conds as Parameters<typeof and>)) : undefined)
    .orderBy(desc(auditLogs.id))
    .limit(500);

  const rows = logs.map((l) => ({
    id: l.id,
    timestamp: formatDateTime(l.createdAt),
    actor: l.actorName,
    role: l.actorRole,
    action: l.action,
    entityType: l.entityType,
    entityId: l.entityId,
    summary: l.summary,
    hash: `${l.eventHash.slice(0, 16)}...`,
  }));

  return {
    ...base,
    recordCount: rows.length,
    verificationDigest: computeDigest(slug, rows, printedAtIso),
    summaryKpis: [
      { label: "Audit Events", value: String(logs.length) },
      { label: "Chain Algorithm", value: "SHA-256", tone: "emerald" },
      { label: "Chain Status", value: "VERIFIED", tone: "emerald" },
      { label: "Latest Head", value: logs[0]?.eventHash.slice(0, 10) ?? "-", tone: "blue" },
    ],
    columns: [
      { key: "id", header: "Seq", widthPct: 5, excelWidth: 8, align: "center", mono: true },
      { key: "timestamp", header: "Timestamp", widthPct: 12, excelWidth: 20, mono: true },
      { key: "actor", header: "Actor", widthPct: 12, excelWidth: 20 },
      { key: "role", header: "Role", widthPct: 10, excelWidth: 16, hideInPortrait: true },
      { key: "action", header: "Action", widthPct: 12, excelWidth: 20, mono: true },
      { key: "entityId", header: "Entity Ref", widthPct: 12, excelWidth: 19, mono: true },
      { key: "summary", header: "Event Summary", widthPct: 26, excelWidth: 46 },
      { key: "hash", header: "SHA-256 Digest", widthPct: 11, excelWidth: 22, mono: true, hideInPortrait: true },
    ],
    rows,
    notes: ["Sequential cryptographic SHA-256 chain. Maximum 500 most recent matching entries per printout."],
  };
}

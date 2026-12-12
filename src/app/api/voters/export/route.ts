import { NextRequest, NextResponse } from "next/server";
import { and, asc, eq, ilike, inArray, or } from "drizzle-orm";
import { db } from "@/db";
import { constituencies, pollingStations, voters } from "@/db/schema";
import { ensureSeeded } from "@/db/ensure-seed";
import { escapeCsvCell } from "@/lib/format";
import { getSessionActor } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    await ensureSeeded();
    const { searchParams } = new URL(request.url);
    const idsParam = searchParams.get("ids");
    const constituencyId = searchParams.get("constituencyId");
    const status = searchParams.get("status");
    const gender = searchParams.get("gender");
    const residencyStatus = searchParams.get("residencyStatus");
    const hasDisability = searchParams.get("hasDisability");
    const nadraStatus = searchParams.get("nadraStatus");
    const search = searchParams.get("search")?.trim();

    const conditions = [];
    if (idsParam) {
      const ids = idsParam
        .split(",")
        .map((n) => Number(n.trim()))
        .filter((n) => Number.isInteger(n) && n > 0);
      if (ids.length > 0) conditions.push(inArray(voters.id, ids));
    }
    if (constituencyId && constituencyId !== "ALL") {
      const cid = Number(constituencyId);
      if (Number.isInteger(cid) && cid > 0) conditions.push(eq(voters.constituencyId, cid));
    }
    if (status && status !== "ALL") conditions.push(eq(voters.status, status));
    if (gender && gender !== "ALL") conditions.push(eq(voters.gender, gender));
    if (residencyStatus && residencyStatus !== "ALL")
      conditions.push(eq(voters.residencyStatus, residencyStatus));
    if (hasDisability === "true") conditions.push(eq(voters.hasDisability, true));
    if (nadraStatus && nadraStatus !== "ALL") conditions.push(eq(voters.nadraStatus, nadraStatus));
    if (search) {
      conditions.push(
        or(
          ilike(voters.fullName, `%${search}%`),
          ilike(voters.cnicNumber, `%${search}%`),
          ilike(voters.epicNumber, `%${search}%`),
          ilike(voters.phone, `%${search}%`),
          ilike(voters.businessName, `%${search}%`),
          ilike(voters.address, `%${search}%`)
        )
      );
    }

    const [rows, allConst, allStations] = await Promise.all([
      db
        .select()
        .from(voters)
        .where(conditions.length > 0 ? and(...conditions) : undefined)
        .orderBy(asc(voters.constituencyId), asc(voters.serialNumber)),
      db.select().from(constituencies),
      db.select().from(pollingStations),
    ]);

    const cMap = new Map(allConst.map((c) => [c.id, c]));
    const sMap = new Map(allStations.map((s) => [s.id, s]));

    const headers = [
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

    const lines = [headers.map(escapeCsvCell).join(",")];
    for (const v of rows) {
      const c = cMap.get(v.constituencyId);
      const s = v.pollingStationId ? sMap.get(v.pollingStationId) : null;
      lines.push(
        [
          v.cnicNumber,
          v.cnicIssueDate,
          v.cnicIsLifetime ? "LIFETIME" : v.cnicExpiryDate,
          v.cnicIsLifetime ? "YES" : "NO",
          v.nadraStatus,
          v.nadraTrackingId ?? "",
          v.faceBiometricStatus,
          v.faceMatchScore ?? "",
          v.thumbBiometricStatus,
          v.thumbMatchScore ?? "",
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
        ]
          .map(escapeCsvCell)
          .join(",")
      );
    }

    const actor = await getSessionActor();
    await recordAuditLog({
      actorName: actor?.name ?? "Public Report Consumer",
      actorRole: actor?.role ?? "AUDITOR",
      action: "CSV_EXPORT",
      entityType: "REPORT",
      entityId: `EXPORT-${rows.length}`,
      summary: `Exported comprehensive Pakistan electoral roll CSV containing ${rows.length} records.`,
      metadata: { constituencyId, status, residencyStatus, count: rows.length },
    });

    const dateStamp = new Date().toISOString().slice(0, 10);
    return new NextResponse("\uFEFF" + lines.join("\n"), {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="civitasroll-pk-voters-${dateStamp}.csv"`,
      },
    });
  } catch (err) {
    console.error("GET /api/voters/export error:", err);
    return NextResponse.json({ error: "Failed to export CSV." }, { status: 500 });
  }
}

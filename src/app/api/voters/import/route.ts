import { NextResponse } from "next/server";
import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { constituencies, pollingStations, voters } from "@/db/schema";
import { ensureSeeded } from "@/db/ensure-seed";
import {
  computeAgeFromDob,
  formatCnicInput,
  generateCnicSuggestion,
  generateEpicSuggestion,
} from "@/lib/format";
import { requireWriteAccess } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";

export const dynamic = "force-dynamic";

interface IncomingRow {
  epicNumber?: string;
  cnicNumber?: string;
  cnicIssueDate?: string;
  cnicExpiryDate?: string;
  cnicFamilyNumber?: string;
  fullName: string;
  guardianName?: string;
  dateOfBirth: string;
  gender?: string;
  phone: string;
  email?: string;
  houseNumber?: string;
  streetNumber?: string;
  permanentAddress?: string;
  currentAddress?: string;
  address?: string;
  postalCode?: string;
  ntnNumber?: string;
  educationLevel?: string;
  businessName?: string;
  occupation?: string;
  memberFromDate?: string;
  familyMembersCount?: string | number;
  voterMembersCount?: string | number;
  hasDisability?: string | boolean;
  disabilityType?: string;
  residencyStatus?: string;
  abroadCountry?: string;
  abroadCity?: string;
  isDeceased?: string | boolean;
  dateOfDeath?: string;
  constituencyCode: string;
  status?: string;
}

export async function POST(request: Request) {
  try {
    await ensureSeeded();
    const auth = await requireWriteAccess(["CHIEF_ADMIN", "DISTRICT_OFFICER"]);
    if ("error" in auth) return auth.error;

    const body = await request.json();
    const rows: IncomingRow[] = Array.isArray(body?.rows) ? body.rows : [];
    if (rows.length === 0) {
      return NextResponse.json({ error: "Provide at least one voter row to import." }, { status: 400 });
    }
    if (rows.length > 200) {
      return NextResponse.json({ error: "Maximum 200 voters per CSV import batch." }, { status: 400 });
    }

    const [allConst, allStations, existingIds] = await Promise.all([
      db.select().from(constituencies),
      db.select().from(pollingStations),
      db.select({ epicNumber: voters.epicNumber, cnicNumber: voters.cnicNumber }).from(voters),
    ]);

    const cByCode = new Map(allConst.map((c) => [c.code.toUpperCase(), c]));
    const firstStationByC = new Map<number, number>();
    for (const s of allStations) {
      if (!firstStationByC.has(s.constituencyId)) firstStationByC.set(s.constituencyId, s.id);
    }
    const seenEpics = new Set(existingIds.map((e) => e.epicNumber.toUpperCase()));
    const seenCnics = new Set(existingIds.map((e) => e.cnicNumber));

    const createdList: Array<{ cnicNumber: string; epicNumber: string; fullName: string; constituencyCode: string }> = [];
    const errors: Array<{ row: number; message: string }> = [];

    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      const rowNum = i + 1;
      const fullName = String(r.fullName ?? "").trim();
      const dob = String(r.dateOfBirth ?? "").trim();
      const cCode = String(r.constituencyCode ?? "").trim().toUpperCase();
      const phone = String(r.phone ?? "").trim();
      const permAddr = String(r.permanentAddress ?? r.address ?? "").trim();
      const currAddr = String(r.currentAddress ?? r.address ?? permAddr).trim();

      if (!fullName || !dob || !cCode || !phone || !permAddr) {
        errors.push({
          row: rowNum,
          message: "Missing required fields (fullName, dateOfBirth, constituencyCode, phone, permanentAddress).",
        });
        continue;
      }
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dob)) {
        errors.push({ row: rowNum, message: `Invalid DOB "${dob}" (use YYYY-MM-DD).` });
        continue;
      }
      const age = computeAgeFromDob(dob);
      if (age < 18) {
        errors.push({ row: rowNum, message: `${fullName} is under 18 (${age} yrs).` });
        continue;
      }
      const constituency = cByCode.get(cCode);
      if (!constituency) {
        errors.push({ row: rowNum, message: `Constituency code "${cCode}" not found.` });
        continue;
      }

      const rawGender = String(r.gender ?? "MALE").trim().toUpperCase();
      const gender =
        rawGender === "FEMALE" || rawGender === "F"
          ? "FEMALE"
          : rawGender === "NON_BINARY" || rawGender === "TRANSGENDER"
          ? "NON_BINARY"
          : "MALE";

      let cnic = r.cnicNumber ? formatCnicInput(String(r.cnicNumber)) : "";
      if (!cnic) {
        cnic = generateCnicSuggestion("35202", gender);
      }
      if (!/^[1-8]\d{4}-\d{7}-\d$/.test(cnic)) {
        errors.push({ row: rowNum, message: `Invalid 13-digit Pakistan CNIC "${r.cnicNumber}".` });
        continue;
      }
      if (seenCnics.has(cnic)) {
        errors.push({ row: rowNum, message: `Duplicate CNIC "${cnic}".` });
        continue;
      }
      seenCnics.add(cnic);

      let epic = String(r.epicNumber ?? "").trim().toUpperCase();
      if (!epic) epic = generateEpicSuggestion(constituency.code);
      if (seenEpics.has(epic)) {
        errors.push({ row: rowNum, message: `Duplicate EPIC ID "${epic}".` });
        continue;
      }
      seenEpics.add(epic);

      const isAbroad = String(r.residencyStatus ?? "IN_PAKISTAN").trim().toUpperCase() === "ABROAD";
      const hasDisability =
        r.hasDisability === true ||
        ["TRUE", "YES", "1"].includes(String(r.hasDisability ?? "").trim().toUpperCase());
      const isDeceased =
        r.isDeceased === true ||
        ["TRUE", "YES", "1"].includes(String(r.isDeceased ?? "").trim().toUpperCase());

      const rawStatus = String(r.status ?? "PENDING").trim().toUpperCase();
      const status = isDeceased
        ? "DECEASED"
        : ["VERIFIED", "PENDING", "TRANSFERRED", "FLAGGED", "DECEASED", "INACTIVE"].includes(
            rawStatus
          )
        ? rawStatus
        : "PENDING";

      const houseNumber = String(r.houseNumber ?? `H-${10 + rowNum}`).trim();
      const streetNumber = String(r.streetNumber ?? `St-${1 + (rowNum % 20)}`).trim();
      const famCount = Math.max(1, Number(r.familyMembersCount ?? 3) || 3);
      const votCount = Math.max(1, Math.min(famCount, Number(r.voterMembersCount ?? 2) || 2));

      const [{ maxSerial }] = await db
        .select({ maxSerial: sql<number>`coalesce(max(${voters.serialNumber}), 0)::int` })
        .from(voters)
        .where(eq(voters.constituencyId, constituency.id));

      await db.insert(voters).values({
        epicNumber: epic,
        cnicNumber: cnic,
        cnicIssueDate:
          r.cnicIssueDate && /^\d{4}-\d{2}-\d{2}$/.test(r.cnicIssueDate)
            ? r.cnicIssueDate
            : "2020-01-15",
        cnicExpiryDate:
          r.cnicExpiryDate && /^\d{4}-\d{2}-\d{2}$/.test(r.cnicExpiryDate)
            ? r.cnicExpiryDate
            : "2030-01-15",
        cnicFamilyNumber: String(r.cnicFamilyNumber ?? `FRC-IMP-${3000 + rowNum}`).toUpperCase(),
        nadraVerified: false,
        nadraStatus: "UNVERIFIED",
        fullName,
        guardianName: String(r.guardianName ?? "").trim() || `Guardian of ${fullName}`,
        dateOfBirth: dob,
        age,
        gender,
        phone,
        email: r.email ? String(r.email).trim() : null,
        houseNumber,
        streetNumber,
        permanentAddress: permAddr,
        currentHouseNumber: houseNumber,
        currentStreetNumber: streetNumber,
        currentAddress: currAddr,
        address: `H# ${houseNumber}, ${streetNumber}, ${currAddr}`,
        postalCode: String(r.postalCode ?? "44000").trim() || "44000",
        householdCode: `HH-${3000 + rowNum}`,
        nationalIdLast4: cnic.replace(/\D/g, "").slice(-4),
        ntnNumber: r.ntnNumber ? String(r.ntnNumber).trim() : null,
        isTaxFiler: Boolean(r.ntnNumber),
        educationLevel: [
          "UNFORMAL",
          "PRIMARY",
          "MIDDLE",
          "MATRIC",
          "INTERMEDIATE",
          "DIPLOMA",
          "BACHELORS",
          "MASTERS",
          "MPHIL_PHD",
          "RELIGIOUS",
        ].includes(String(r.educationLevel ?? "").toUpperCase())
          ? String(r.educationLevel).toUpperCase()
          : "BACHELORS",
        occupation: r.occupation ? String(r.occupation).trim() : null,
        businessName: r.businessName ? String(r.businessName).trim() : null,
        memberFromDate:
          r.memberFromDate && /^\d{4}-\d{2}-\d{2}$/.test(r.memberFromDate)
            ? r.memberFromDate
            : new Date().toISOString().slice(0, 10),
        familyMembersCount: famCount,
        voterMembersCount: votCount,
        hasDisability,
        disabilityType: hasDisability ? String(r.disabilityType ?? "PHYSICAL_MOBILITY").toUpperCase() : "NONE",
        residencyStatus: isAbroad ? "ABROAD" : "IN_PAKISTAN",
        abroadCountry: isAbroad ? String(r.abroadCountry ?? "").trim() || null : null,
        abroadCity: isAbroad ? String(r.abroadCity ?? "").trim() || null : null,
        isDeceased,
        dateOfDeath: isDeceased && r.dateOfDeath ? String(r.dateOfDeath).trim() : null,
        constituencyId: constituency.id,
        pollingStationId: firstStationByC.get(constituency.id) ?? null,
        status,
        voterCategory: hasDisability
          ? "PWD"
          : isAbroad
          ? "OVERSEAS"
          : age <= 21
          ? "FIRST_TIME"
          : age >= 65
          ? "SENIOR"
          : "GENERAL",
        partNumber: "Block-01",
        serialNumber: maxSerial + 1,
        verificationNotes: "Imported via CivitasRoll Pakistan CSV batch ingestion.",
        votedLastCycle: false,
      });

      createdList.push({ cnicNumber: cnic, epicNumber: epic, fullName, constituencyCode: constituency.code });
    }

    if (createdList.length > 0) {
      await recordAuditLog({
        actorName: auth.actor.name,
        actorRole: auth.actor.role,
        action: "CSV_IMPORT",
        entityType: "VOTER",
        entityId: `IMP-${createdList.length}`,
        summary: `Batch imported ${createdList.length} voter CNIC records via CSV (${errors.length} skipped).`,
        metadata: {
          imported: createdList.length,
          skipped: errors.length,
          sampleCnics: createdList.slice(0, 5).map((c) => c.cnicNumber),
        },
      });
    }

    return NextResponse.json({
      importedCount: createdList.length,
      skippedCount: errors.length,
      created: createdList,
      errors,
    });
  } catch (err) {
    console.error("POST /api/voters/import error:", err);
    return NextResponse.json({ error: "CSV batch import failed." }, { status: 500 });
  }
}

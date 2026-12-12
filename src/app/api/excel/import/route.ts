import { NextResponse } from "next/server";
import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  constituencies,
  pollingStations,
  transferRequests,
  voterFamilyMembers,
  voters,
} from "@/db/schema";
import { ensureSeeded } from "@/db/ensure-seed";
import { requireWriteAccess } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";
import { parseExcelWorkbook } from "@/lib/excel-generator";
import {
  computeAgeFromDob,
  formatCnicInput,
  generateCnicSuggestion,
  generateEpicSuggestion,
} from "@/lib/format";

export const dynamic = "force-dynamic";

function parseBool(v: string | undefined): boolean {
  return ["YES", "TRUE", "1", "Y"].includes(String(v ?? "").trim().toUpperCase());
}

export async function POST(request: Request) {
  try {
    await ensureSeeded();
    const formData = await request.formData();
    const file = formData.get("file");
    const entityRaw = String(formData.get("entity") ?? "voters").toLowerCase();
    const previewOnly = String(formData.get("preview") ?? "0") === "1";

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Please attach a valid .xlsx Excel workbook." }, { status: 400 });
    }
    if (!file.name.toLowerCase().endsWith(".xlsx")) {
      return NextResponse.json(
        { error: "Only modern OpenXML .xlsx Excel workbooks are accepted." },
        { status: 400 }
      );
    }
    if (file.size > 10 * 1024 * 1024) {
      return NextResponse.json({ error: "Excel file exceeds 10 MB limit." }, { status: 400 });
    }

    const arrayBuffer = await file.arrayBuffer();
    const rows = await parseExcelWorkbook(arrayBuffer);

    if (rows.length === 0) {
      return NextResponse.json(
        { error: "No data rows detected in the uploaded Excel workbook." },
        { status: 400 }
      );
    }
    if (rows.length > 200) {
      return NextResponse.json(
        { error: "Maximum 200 rows per Excel upload batch." },
        { status: 400 }
      );
    }

    if (previewOnly) {
      return NextResponse.json({
        totalRows: rows.length,
        columns: Object.keys(rows[0] ?? {}),
        previewRows: rows.slice(0, 12),
      });
    }

    const auth = await requireWriteAccess(["CHIEF_ADMIN", "DISTRICT_OFFICER"]);
    if ("error" in auth) return auth.error;

    const errors: Array<{ row: number; message: string }> = [];
    let importedCount = 0;

    // ─── ENTITY: CONSTITUENCIES ──────────────────────────────────────
    if (entityRaw === "constituencies") {
      const existing = await db.select({ code: constituencies.code }).from(constituencies);
      const seen = new Set(existing.map((e) => e.code.toUpperCase()));

      for (let i = 0; i < rows.length; i++) {
        const r = rows[i];
        const rowNum = i + 1;
        const code = String(r.code ?? r.Code ?? "").trim().toUpperCase();
        const name = String(r.name ?? r["Constituency Name"] ?? "").trim();
        const region = String(r.stateOrRegion ?? r["Province / ICT"] ?? r.province ?? "").trim();
        const officer = String(r.returningOfficer ?? r["Returning Officer"] ?? "").trim();
        const contact = String(r.officerContact ?? "ecp@civitasroll.gov.pk").trim();

        if (!code || !name || !region || !officer) {
          errors.push({ row: rowNum, message: "Missing code, name, stateOrRegion, or returningOfficer." });
          continue;
        }
        if (seen.has(code)) {
          errors.push({ row: rowNum, message: `Duplicate constituency code "${code}".` });
          continue;
        }
        seen.add(code);

        const rawTier = String(r.tier ?? "PARLIAMENTARY").toUpperCase();
        const tier = ["PARLIAMENTARY", "ASSEMBLY", "MUNICIPAL"].includes(rawTier)
          ? rawTier
          : "PARLIAMENTARY";
        const rawRes = String(r.reservationType ?? "GENERAL").toUpperCase();
        const reservationType = ["GENERAL", "RESERVED_A", "RESERVED_B", "WOMEN_QUOTA"].includes(rawRes)
          ? rawRes
          : "GENERAL";
        const rawStatus = String(r.status ?? "ACTIVE").toUpperCase();
        const status = ["ACTIVE", "DELIMITATION_REVIEW", "SEALED"].includes(rawStatus)
          ? rawStatus
          : "ACTIVE";

        await db.insert(constituencies).values({
          code,
          name,
          stateOrRegion: region,
          tier,
          reservationType,
          returningOfficer: officer,
          officerContact: contact,
          targetPopulation: Math.max(1, Number(r.targetPopulation ?? 25) || 25),
          pollingWardsCount: Math.max(1, Number(r.pollingWardsCount ?? 12) || 12),
          historicalTurnoutPct: Math.min(100, Math.max(0, Number(r.historicalTurnoutPct ?? 60) || 60)).toFixed(2),
          areaSqKm: Math.max(1, Number(r.areaSqKm ?? 120) || 120).toFixed(2),
          status,
          mapCol: rowNum % 5,
          mapRow: 3,
          description: r.description ? String(r.description).trim() : null,
        });
        importedCount++;
      }

      if (importedCount > 0) {
        await recordAuditLog({
          actorName: auth.actor.name,
          actorRole: auth.actor.role,
          action: "EXCEL_IMPORT",
          entityType: "CONSTITUENCY",
          entityId: `XLSX-${importedCount}`,
          summary: `Imported ${importedCount} constituencies from Excel workbook "${file.name}" (${errors.length} skipped).`,
        });
      }
      return NextResponse.json({ importedCount, skippedCount: errors.length, errors });
    }

    // ─── ENTITY: POLLING STATIONS ────────────────────────────────────
    if (entityRaw === "polling-stations") {
      const [allC, existingS] = await Promise.all([
        db.select().from(constituencies),
        db.select({ code: pollingStations.stationCode }).from(pollingStations),
      ]);
      const cByCode = new Map(allC.map((c) => [c.code.toUpperCase(), c]));
      const seen = new Set(existingS.map((s) => s.code.toUpperCase()));

      for (let i = 0; i < rows.length; i++) {
        const r = rows[i];
        const rowNum = i + 1;
        const cCode = String(r.constituencyCode ?? r.seat ?? r.Seat ?? "").trim().toUpperCase();
        const stCode = String(r.stationCode ?? r.Code ?? "").trim().toUpperCase();
        const name = String(r.name ?? r["Venue & Booth Name"] ?? "").trim();
        const ward = String(r.wardNumber ?? r["Ward/UC"] ?? "UC-01").trim();
        const address = String(r.address ?? r["Physical Address"] ?? "").trim();
        const officer = String(r.presidingOfficer ?? r["Presiding Officer"] ?? "Assigned Officer").trim();

        if (!cCode || !stCode || !name || !address) {
          errors.push({ row: rowNum, message: "Missing constituencyCode, stationCode, name, or address." });
          continue;
        }
        const c = cByCode.get(cCode);
        if (!c) {
          errors.push({ row: rowNum, message: `Constituency code "${cCode}" not found.` });
          continue;
        }
        if (seen.has(stCode)) {
          errors.push({ row: rowNum, message: `Duplicate station code "${stCode}".` });
          continue;
        }
        seen.add(stCode);

        const rawStatus = String(r.status ?? "READY").toUpperCase();
        const status = ["READY", "INSPECTION", "MAINTENANCE"].includes(rawStatus)
          ? rawStatus
          : "READY";

        await db.insert(pollingStations).values({
          constituencyId: c.id,
          stationCode: stCode,
          name,
          wardNumber: ward,
          address,
          presidingOfficer: officer,
          capacity: Math.max(10, Number(r.capacity ?? 20) || 20),
          accessible: r.accessible === undefined ? true : parseBool(r.accessible),
          evmUnits: Math.max(1, Number(r.evmUnits ?? 3) || 3),
          status,
        });
        importedCount++;
      }

      if (importedCount > 0) {
        await recordAuditLog({
          actorName: auth.actor.name,
          actorRole: auth.actor.role,
          action: "EXCEL_IMPORT",
          entityType: "POLLING_STATION",
          entityId: `XLSX-${importedCount}`,
          summary: `Imported ${importedCount} polling stations from Excel workbook "${file.name}" (${errors.length} skipped).`,
        });
      }
      return NextResponse.json({ importedCount, skippedCount: errors.length, errors });
    }

    // ─── ENTITY: CNIC FAMILY MEMBERS (FRC) ───────────────────────────
    if (entityRaw === "family-members") {
      const allV = await db
        .select({
          id: voters.id,
          cnicNumber: voters.cnicNumber,
          cnicFamilyNumber: voters.cnicFamilyNumber,
          isDeceased: voters.isDeceased,
        })
        .from(voters);
      const vByCnic = new Map(allV.map((v) => [v.cnicNumber, v]));
      const touchedParentIds = new Set<number>();
      const validRelations = [
        "SPOUSE", "FATHER", "MOTHER", "SON", "DAUGHTER", "BROTHER", "SISTER", "GRANDPARENT", "OTHER",
      ];

      for (let i = 0; i < rows.length; i++) {
        const r = rows[i];
        const rowNum = i + 1;
        const primaryCnic = formatCnicInput(String(r.primaryVoterCnic ?? ""));
        const memberName = String(r.fullName ?? "").trim();
        const memberCnic = formatCnicInput(String(r.cnicNumber ?? ""));
        const rawRel = String(r.relation ?? "OTHER").trim().toUpperCase();

        if (!primaryCnic || !memberName || !memberCnic) {
          errors.push({ row: rowNum, message: "Missing primaryVoterCnic, fullName, or cnicNumber." });
          continue;
        }
        const parent = vByCnic.get(primaryCnic);
        if (!parent) {
          errors.push({ row: rowNum, message: `Primary voter CNIC "${primaryCnic}" not found.` });
          continue;
        }
        if (!/^[1-8]\d{4}-\d{7}-\d$/.test(memberCnic)) {
          errors.push({ row: rowNum, message: `Invalid member CNIC/B-Form "${r.cnicNumber}".` });
          continue;
        }
        const dob = r.dateOfBirth && /^\d{4}-\d{2}-\d{2}$/.test(r.dateOfBirth) ? r.dateOfBirth : null;
        const age = dob ? computeAgeFromDob(dob) : null;
        const linked = vByCnic.get(memberCnic);
        const rawGender = String(r.gender ?? "MALE").toUpperCase();
        const gender =
          rawGender === "FEMALE" || rawGender === "F"
            ? "FEMALE"
            : rawGender === "NON_BINARY"
            ? "NON_BINARY"
            : "MALE";
        const isAbroad = String(r.residencyStatus ?? "IN_PAKISTAN").toUpperCase() === "ABROAD";

        await db.insert(voterFamilyMembers).values({
          voterId: parent.id,
          linkedVoterId: linked?.id ?? null,
          frcNumber: parent.cnicFamilyNumber,
          fullName: memberName,
          cnicNumber: memberCnic,
          relation: validRelations.includes(rawRel) ? rawRel : "OTHER",
          dateOfBirth: dob,
          age,
          gender,
          isVoter: linked ? true : parseBool(r.isVoter) && (age === null || age >= 18),
          hasDisability: parseBool(r.hasDisability),
          isDeceased: parseBool(r.isDeceased),
          residencyStatus: isAbroad ? "ABROAD" : "IN_PAKISTAN",
          abroadLocation: isAbroad ? String(r.abroadLocation ?? "").trim() || null : null,
          mobileNumber: r.mobileNumber ? String(r.mobileNumber).trim() : null,
        });
        touchedParentIds.add(parent.id);
        importedCount++;
      }

      // Sync parent familyMembersCount & voterMembersCount automatically
      for (const pid of touchedParentIds) {
        const parent = allV.find((x) => x.id === pid);
        const members = await db
          .select({ isVoter: voterFamilyMembers.isVoter, isDeceased: voterFamilyMembers.isDeceased })
          .from(voterFamilyMembers)
          .where(eq(voterFamilyMembers.voterId, pid));
        await db
          .update(voters)
          .set({
            familyMembersCount: 1 + members.length,
            voterMembersCount:
              (parent?.isDeceased ? 0 : 1) +
              members.filter((m) => m.isVoter && !m.isDeceased).length,
            updatedAt: new Date(),
          })
          .where(eq(voters.id, pid));
      }

      if (importedCount > 0) {
        await recordAuditLog({
          actorName: auth.actor.name,
          actorRole: auth.actor.role,
          action: "EXCEL_IMPORT",
          entityType: "VOTER",
          entityId: `FRC-XLS-${importedCount}`,
          summary: `Imported ${importedCount} CNIC/FRC family members from "${file.name}" (${errors.length} skipped).`,
        });
      }
      return NextResponse.json({ importedCount, skippedCount: errors.length, errors });
    }

    // ─── ENTITY: FORM-21 VOTE TRANSFERS ──────────────────────────────
    if (entityRaw === "transfers") {
      const [allV, allC, allS] = await Promise.all([
        db
          .select({
            id: voters.id,
            cnicNumber: voters.cnicNumber,
            constituencyId: voters.constituencyId,
            isDeceased: voters.isDeceased,
          })
          .from(voters),
        db.select({ id: constituencies.id, code: constituencies.code }).from(constituencies),
        db.select({ id: pollingStations.id, constituencyId: pollingStations.constituencyId }).from(pollingStations),
      ]);
      const vByCnic = new Map(allV.map((v) => [v.cnicNumber, v]));
      const cByCode = new Map(allC.map((c) => [c.code.toUpperCase(), c]));
      const firstStByC = new Map<number, number>();
      for (const s of allS) {
        if (!firstStByC.has(s.constituencyId)) firstStByC.set(s.constituencyId, s.id);
      }

      for (let i = 0; i < rows.length; i++) {
        const r = rows[i];
        const rowNum = i + 1;
        const cnic = formatCnicInput(String(r.voterCnic ?? r.cnicNumber ?? ""));
        const toCode = String(r.toConstituencyCode ?? "").trim().toUpperCase();
        const proof = String(r.proofDocumentRef ?? "").trim();
        const reason = String(r.reason ?? "").trim();

        if (!cnic || !toCode || !proof || reason.length < 5) {
          errors.push({
            row: rowNum,
            message: "Missing voterCnic, toConstituencyCode, proofDocumentRef, or reason (5+ chars).",
          });
          continue;
        }
        const voter = vByCnic.get(cnic);
        if (!voter) {
          errors.push({ row: rowNum, message: `Voter CNIC "${cnic}" not found.` });
          continue;
        }
        if (voter.isDeceased) {
          errors.push({ row: rowNum, message: `Cannot transfer deceased voter "${cnic}".` });
          continue;
        }
        const dest = cByCode.get(toCode);
        if (!dest) {
          errors.push({ row: rowNum, message: `Destination seat "${toCode}" not found.` });
          continue;
        }
        if (dest.id === voter.constituencyId) {
          errors.push({ row: rowNum, message: `Voter "${cnic}" is already enrolled in ${toCode}.` });
          continue;
        }

        const refCode = `TRF-2026-${Math.floor(3000 + Math.random() * 6999)}-${rowNum}`;
        await db.insert(transferRequests).values({
          referenceCode: refCode,
          voterId: voter.id,
          fromConstituencyId: voter.constituencyId,
          toConstituencyId: dest.id,
          toPollingStationId: firstStByC.get(dest.id) ?? null,
          reason,
          proofDocumentRef: proof,
          status: "PENDING",
          requestedBy: `${auth.actor.name} (Excel Upload)`,
        });
        importedCount++;
      }

      if (importedCount > 0) {
        await recordAuditLog({
          actorName: auth.actor.name,
          actorRole: auth.actor.role,
          action: "EXCEL_IMPORT",
          entityType: "TRANSFER",
          entityId: `TRF-XLS-${importedCount}`,
          summary: `Queued ${importedCount} Form-21 vote transfer petitions from "${file.name}" (${errors.length} skipped).`,
        });
      }
      return NextResponse.json({ importedCount, skippedCount: errors.length, errors });
    }

    // ─── ENTITY: VOTERS (DEFAULT) ────────────────────────────────────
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
          message: "Missing required fields (fullName, dateOfBirth, phone, permanentAddress, constituencyCode).",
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

      const rawGender = String(r.gender ?? "MALE").toUpperCase();
      const gender =
        rawGender === "FEMALE" || rawGender === "F"
          ? "FEMALE"
          : rawGender === "NON_BINARY" || rawGender === "TRANSGENDER"
          ? "NON_BINARY"
          : "MALE";

      let cnic = r.cnicNumber ? formatCnicInput(r.cnicNumber) : "";
      if (!cnic) cnic = generateCnicSuggestion("35202", gender);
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

      const isAbroad = String(r.residencyStatus ?? "IN_PAKISTAN").toUpperCase() === "ABROAD";
      const hasDisability = parseBool(r.hasDisability);
      const isDeceased = parseBool(r.isDeceased);
      const rawStatus = String(r.status ?? "PENDING").toUpperCase();
      const status = isDeceased
        ? "DECEASED"
        : ["VERIFIED", "PENDING", "TRANSFERRED", "FLAGGED", "DECEASED", "INACTIVE"].includes(rawStatus)
        ? rawStatus
        : "PENDING";

      const houseNumber = String(r.houseNumber ?? `H-${10 + rowNum}`).trim();
      const streetNumber = String(r.streetNumber ?? `St-${1 + (rowNum % 20)}`).trim();
      const famCount = Math.max(1, Number(r.familyMembersCount ?? 3) || 3);
      const votCount = Math.max(0, Math.min(famCount, Number(r.voterMembersCount ?? 2) || 2));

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
        cnicFamilyNumber: String(r.cnicFamilyNumber || `FRC-XLS-${4000 + rowNum}`).toUpperCase(),
        nadraVerified: false,
        nadraStatus: "UNVERIFIED",
        fullName,
        guardianName: String(r.guardianName || `Guardian of ${fullName}`).trim(),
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
        postalCode: String(r.postalCode || "44000").trim(),
        householdCode: `HH-${4000 + rowNum}`,
        nationalIdLast4: cnic.replace(/\D/g, "").slice(-4),
        ntnNumber: r.ntnNumber ? String(r.ntnNumber).trim() : null,
        isTaxFiler: Boolean(r.ntnNumber),
        educationLevel: [
          "UNFORMAL", "PRIMARY", "MIDDLE", "MATRIC", "INTERMEDIATE",
          "DIPLOMA", "BACHELORS", "MASTERS", "MPHIL_PHD", "RELIGIOUS",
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
        disabilityType: hasDisability ? String(r.disabilityType || "PHYSICAL_MOBILITY").toUpperCase() : "NONE",
        residencyStatus: isAbroad ? "ABROAD" : "IN_PAKISTAN",
        abroadCountry: isAbroad ? String(r.abroadCountry || "").trim() || null : null,
        abroadCity: isAbroad ? String(r.abroadCity || "").trim() || null : null,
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
        verificationNotes: `Imported via Excel workbook (${file.name}).`,
        votedLastCycle: false,
      });
      importedCount++;
    }

    if (importedCount > 0) {
      await recordAuditLog({
        actorName: auth.actor.name,
        actorRole: auth.actor.role,
        action: "EXCEL_IMPORT",
        entityType: "VOTER",
        entityId: `XLSX-${importedCount}`,
        summary: `Batch imported ${importedCount} voters from Excel workbook "${file.name}" (${errors.length} skipped).`,
        metadata: { fileName: file.name, imported: importedCount, skipped: errors.length },
      });
    }

    return NextResponse.json({ importedCount, skippedCount: errors.length, errors });
  } catch (err) {
    console.error("POST /api/excel/import error:", err);
    return NextResponse.json({ error: "Excel workbook ingestion failed." }, { status: 500 });
  }
}

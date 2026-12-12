import { NextRequest, NextResponse } from "next/server";
import { and, asc, desc, eq, gte, ilike, lte, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { constituencies, pollingStations, voters } from "@/db/schema";
import { ensureSeeded } from "@/db/ensure-seed";
import { voterCreateSchema } from "@/lib/validators";
import { computeAgeFromDob } from "@/lib/format";
import { requireWriteAccess } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    await ensureSeeded();
    const { searchParams } = new URL(request.url);
    const search = searchParams.get("search")?.trim();
    const constituencyId = searchParams.get("constituencyId");
    const pollingStationId = searchParams.get("pollingStationId");
    const status = searchParams.get("status");
    const gender = searchParams.get("gender");
    const category = searchParams.get("category");
    const ageBracket = searchParams.get("ageBracket");
    const nadraStatus = searchParams.get("nadraStatus");
    const residencyStatus = searchParams.get("residencyStatus");
    const hasDisability = searchParams.get("hasDisability");
    const educationLevel = searchParams.get("educationLevel");
    const biometric = searchParams.get("biometric");
    const sortBy = searchParams.get("sortBy") ?? "createdAt";
    const sortDir = searchParams.get("sortDir") === "asc" ? "asc" : "desc";
    const page = Math.max(1, Number(searchParams.get("page") ?? 1) || 1);
    const pageSize = Math.min(100, Math.max(5, Number(searchParams.get("pageSize") ?? 15) || 15));

    const conditions = [];

    if (search) {
      const pattern = `%${search}%`;
      conditions.push(
        or(
          ilike(voters.fullName, pattern),
          ilike(voters.cnicNumber, pattern),
          ilike(voters.epicNumber, pattern),
          ilike(voters.guardianName, pattern),
          ilike(voters.phone, pattern),
          ilike(voters.address, pattern),
          ilike(voters.permanentAddress, pattern),
          ilike(voters.currentAddress, pattern),
          ilike(voters.houseNumber, pattern),
          ilike(voters.streetNumber, pattern),
          ilike(voters.cnicFamilyNumber, pattern),
          ilike(voters.householdCode, pattern),
          ilike(voters.ntnNumber, pattern),
          ilike(voters.businessName, pattern),
          ilike(voters.abroadCountry, pattern),
          ilike(voters.abroadCity, pattern),
          ilike(voters.postalCode, pattern)
        )
      );
    }
    if (constituencyId && constituencyId !== "ALL") {
      const cid = Number(constituencyId);
      if (Number.isInteger(cid) && cid > 0) conditions.push(eq(voters.constituencyId, cid));
    }
    if (pollingStationId && pollingStationId !== "ALL") {
      const sid = Number(pollingStationId);
      if (Number.isInteger(sid) && sid > 0) conditions.push(eq(voters.pollingStationId, sid));
    }
    if (status && status !== "ALL") {
      conditions.push(eq(voters.status, status));
    }
    if (gender && gender !== "ALL") {
      conditions.push(eq(voters.gender, gender));
    }
    if (category && category !== "ALL") {
      conditions.push(eq(voters.voterCategory, category));
    }
    if (nadraStatus && nadraStatus !== "ALL") {
      conditions.push(eq(voters.nadraStatus, nadraStatus));
    }
    if (residencyStatus && residencyStatus !== "ALL") {
      conditions.push(eq(voters.residencyStatus, residencyStatus));
    }
    if (hasDisability === "true") {
      conditions.push(eq(voters.hasDisability, true));
    } else if (hasDisability === "false") {
      conditions.push(eq(voters.hasDisability, false));
    }
    if (educationLevel && educationLevel !== "ALL") {
      conditions.push(eq(voters.educationLevel, educationLevel));
    }
    if (biometric === "FULL") {
      conditions.push(
        and(
          eq(voters.faceBiometricStatus, "VERIFIED"),
          eq(voters.thumbBiometricStatus, "VERIFIED")
        )
      );
    } else if (biometric === "PENDING") {
      conditions.push(
        or(
          eq(voters.faceBiometricStatus, "NOT_ENROLLED"),
          eq(voters.thumbBiometricStatus, "NOT_ENROLLED")
        )
      );
    }
    if (ageBracket && ageBracket !== "ALL") {
      if (ageBracket === "18-25") {
        conditions.push(and(gte(voters.age, 18), lte(voters.age, 25)));
      } else if (ageBracket === "26-40") {
        conditions.push(and(gte(voters.age, 26), lte(voters.age, 40)));
      } else if (ageBracket === "41-60") {
        conditions.push(and(gte(voters.age, 41), lte(voters.age, 60)));
      } else if (ageBracket === "60+") {
        conditions.push(gte(voters.age, 61));
      }
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const dirFn = sortDir === "asc" ? asc : desc;
    let orderExpr;
    switch (sortBy) {
      case "fullName":
        orderExpr = dirFn(voters.fullName);
        break;
      case "cnicNumber":
        orderExpr = dirFn(voters.cnicNumber);
        break;
      case "epicNumber":
        orderExpr = dirFn(voters.epicNumber);
        break;
      case "age":
        orderExpr = dirFn(voters.age);
        break;
      case "memberFromDate":
        orderExpr = dirFn(voters.memberFromDate);
        break;
      case "status":
        orderExpr = dirFn(voters.status);
        break;
      case "serialNumber":
        orderExpr = dirFn(voters.serialNumber);
        break;
      default:
        orderExpr = asc(voters.id);
        break;
    }
    if (sortBy === "newest") {
      orderExpr = desc(voters.id);
    }

    const [rows, [{ total }], allConstituencies, allStations, statusRows] = await Promise.all([
      db
        .select()
        .from(voters)
        .where(whereClause)
        .orderBy(orderExpr, asc(voters.id))
        .limit(pageSize)
        .offset((page - 1) * pageSize),
      db
        .select({ total: sql<number>`count(*)::int` })
        .from(voters)
        .where(whereClause),
      db
        .select({
          id: constituencies.id,
          code: constituencies.code,
          name: constituencies.name,
          stateOrRegion: constituencies.stateOrRegion,
          tier: constituencies.tier,
          returningOfficer: constituencies.returningOfficer,
        })
        .from(constituencies),
      db
        .select({
          id: pollingStations.id,
          stationCode: pollingStations.stationCode,
          name: pollingStations.name,
          wardNumber: pollingStations.wardNumber,
          address: pollingStations.address,
          accessible: pollingStations.accessible,
        })
        .from(pollingStations),
      db
        .select({
          status: voters.status,
          cnt: sql<number>`count(*)::int`,
        })
        .from(voters)
        .where(
          constituencyId && constituencyId !== "ALL" && Number(constituencyId) > 0
            ? eq(voters.constituencyId, Number(constituencyId))
            : undefined
        )
        .groupBy(voters.status),
    ]);

    const cMap = new Map(allConstituencies.map((c) => [c.id, c]));
    const sMap = new Map(allStations.map((s) => [s.id, s]));

    const statusCounts: Record<string, number> = {
      ALL: 0,
      VERIFIED: 0,
      PENDING: 0,
      TRANSFERRED: 0,
      FLAGGED: 0,
      DECEASED: 0,
      INACTIVE: 0,
    };
    for (const r of statusRows) {
      statusCounts[r.status] = r.cnt;
      statusCounts.ALL += r.cnt;
    }

    const enriched = rows.map((v) => {
      const c = cMap.get(v.constituencyId);
      const s = v.pollingStationId ? sMap.get(v.pollingStationId) : null;
      return {
        ...v,
        faceMatchScore: v.faceMatchScore ? Number(v.faceMatchScore) : null,
        thumbMatchScore: v.thumbMatchScore ? Number(v.thumbMatchScore) : null,
        constituencyCode: c?.code ?? "—",
        constituencyName: c?.name ?? "—",
        stateOrRegion: c?.stateOrRegion ?? "—",
        constituencyTier: c?.tier ?? "PARLIAMENTARY",
        returningOfficer: c?.returningOfficer ?? "—",
        stationCode: s?.stationCode ?? null,
        stationName: s?.name ?? null,
        wardNumber: s?.wardNumber ?? null,
        stationAddress: s?.address ?? null,
        stationAccessible: s?.accessible ?? false,
      };
    });

    return NextResponse.json({
      voters: enriched,
      pagination: {
        page,
        pageSize,
        total,
        totalPages: Math.max(1, Math.ceil(total / pageSize)),
      },
      statusCounts,
    });
  } catch (err) {
    console.error("GET /api/voters error:", err);
    return NextResponse.json({ error: "Failed to load voter roll." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    await ensureSeeded();
    const auth = await requireWriteAccess(["CHIEF_ADMIN", "DISTRICT_OFFICER"]);
    if ("error" in auth) return auth.error;

    const body = await request.json();
    const parsed = voterCreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid voter registration payload." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const age = computeAgeFromDob(d.dateOfBirth);
    if (age < 18) {
      return NextResponse.json(
        { error: "Statutory eligibility error: Elector must be at least 18 years old." },
        { status: 400 }
      );
    }

    const [constituency] = await db
      .select()
      .from(constituencies)
      .where(eq(constituencies.id, d.constituencyId))
      .limit(1);
    if (!constituency) {
      return NextResponse.json({ error: "Selected constituency not found." }, { status: 404 });
    }

    const [dupEpic, dupCnic] = await Promise.all([
      db.select({ id: voters.id }).from(voters).where(eq(voters.epicNumber, d.epicNumber)).limit(1),
      db.select({ id: voters.id }).from(voters).where(eq(voters.cnicNumber, d.cnicNumber)).limit(1),
    ]);

    if (dupCnic.length > 0) {
      return NextResponse.json(
        { error: `CNIC ${d.cnicNumber} is already registered on the electoral roll.` },
        { status: 409 }
      );
    }
    if (dupEpic.length > 0) {
      return NextResponse.json(
        { error: `Vote Serial / EPIC ID ${d.epicNumber} is already registered.` },
        { status: 409 }
      );
    }

    let stationId = d.pollingStationId ?? null;
    if (stationId) {
      const [station] = await db
        .select()
        .from(pollingStations)
        .where(
          and(
            eq(pollingStations.id, stationId),
            eq(pollingStations.constituencyId, constituency.id)
          )
        )
        .limit(1);
      if (!station) {
        return NextResponse.json(
          { error: "Selected polling station does not belong to the chosen constituency." },
          { status: 400 }
        );
      }
    } else {
      const [defaultStation] = await db
        .select({ id: pollingStations.id })
        .from(pollingStations)
        .where(eq(pollingStations.constituencyId, constituency.id))
        .limit(1);
      stationId = defaultStation?.id ?? null;
    }

    const [{ maxSerial }] = await db
      .select({ maxSerial: sql<number>`coalesce(max(${voters.serialNumber}), 0)::int` })
      .from(voters)
      .where(eq(voters.constituencyId, constituency.id));

    const phoneMatches = await db
      .select({ epicNumber: voters.epicNumber, cnicNumber: voters.cnicNumber })
      .from(voters)
      .where(eq(voters.phone, d.phone))
      .limit(3);

    const cnicDigits = d.cnicNumber.replace(/\D/g, "");
    const last4 = d.nationalIdLast4?.trim() || cnicDigits.slice(-4);
    const isDeceased = Boolean(d.isDeceased || d.status === "DECEASED");
    const effectiveStatus = isDeceased ? "DECEASED" : d.status;
    const effectiveCategory = d.hasDisability
      ? "PWD"
      : d.residencyStatus === "ABROAD"
      ? "OVERSEAS"
      : d.voterCategory;

    const combinedAddress =
      d.address?.trim() ||
      `H# ${d.currentHouseNumber || d.houseNumber}, ${d.currentStreetNumber || d.streetNumber}${d.sectorOrBlock ? `, ${d.sectorOrBlock}` : ""} — ${d.currentAddress}`;

    const [created] = await db
      .insert(voters)
      .values({
        epicNumber: d.epicNumber,
        cnicNumber: d.cnicNumber,
        cnicIssueDate: d.cnicIssueDate,
        cnicExpiryDate: d.cnicIsLifetime ? "2099-12-31" : d.cnicExpiryDate,
        cnicIsLifetime: d.cnicIsLifetime,
        cnicFamilyNumber: d.cnicFamilyNumber.toUpperCase(),
        nadraVerified: Boolean(d.nadraVerified),
        nadraStatus: d.nadraVerified ? "VERIFIED" : d.nadraStatus,
        nadraTrackingId: d.nadraTrackingId || null,
        nadraVerifiedAt: d.nadraVerified ? new Date() : null,
        nadraRemarks: d.nadraRemarks || null,
        photoUrl: d.photoUrl || null,
        fullName: d.fullName,
        guardianName: d.guardianName,
        dateOfBirth: d.dateOfBirth,
        age,
        gender: d.gender,
        phone: d.phone,
        email: d.email || null,
        houseNumber: d.houseNumber,
        streetNumber: d.streetNumber,
        sectorOrBlock: d.sectorOrBlock || null,
        permanentAddress: d.permanentAddress,
        currentHouseNumber: d.currentHouseNumber || d.houseNumber,
        currentStreetNumber: d.currentStreetNumber || d.streetNumber,
        currentAddress: d.currentAddress,
        address: combinedAddress,
        postalCode: d.postalCode,
        householdCode: d.householdCode.toUpperCase(),
        nationalIdLast4: last4,
        ntnNumber: d.ntnNumber?.trim() || null,
        isTaxFiler: d.isTaxFiler,
        educationLevel: d.educationLevel,
        educationDetail: d.educationDetail?.trim() || null,
        occupation: d.occupation?.trim() || null,
        businessName: d.businessName?.trim() || null,
        memberFromDate: d.memberFromDate,
        familyMembersCount: d.familyMembersCount,
        voterMembersCount: d.voterMembersCount,
        hasDisability: d.hasDisability,
        disabilityType: d.hasDisability ? d.disabilityType : "NONE",
        disabilityCertificateNo: d.hasDisability ? d.disabilityCertificateNo?.trim() || null : null,
        disabilityNotes: d.hasDisability ? d.disabilityNotes?.trim() || null : null,
        residencyStatus: d.residencyStatus,
        abroadCountry: d.residencyStatus === "ABROAD" ? d.abroadCountry?.trim() || null : null,
        abroadCity: d.residencyStatus === "ABROAD" ? d.abroadCity?.trim() || null : null,
        isDeceased,
        dateOfDeath: isDeceased ? d.dateOfDeath || null : null,
        deathCertificateNo: isDeceased ? d.deathCertificateNo?.trim() || null : null,
        constituencyId: constituency.id,
        pollingStationId: stationId,
        previousConstituencyCode: d.previousConstituencyCode || null,
        previousConstituencyName: d.previousConstituencyName || null,
        transferredAt: d.status === "TRANSFERRED" ? new Date() : null,
        status: effectiveStatus,
        voterCategory: effectiveCategory,
        partNumber: d.partNumber || "Block-01",
        serialNumber: maxSerial + 1,
        verificationNotes:
          d.verificationNotes ||
          (phoneMatches.length > 0
            ? `Notice: Mobile matches existing elector(s): ${phoneMatches.map((m) => m.cnicNumber).join(", ")}.`
            : "Registered via CivitasRoll Pakistan ECP Form-21 console."),
        votedLastCycle: isDeceased ? false : d.votedLastCycle,
      })
      .returning();

    await recordAuditLog({
      actorName: auth.actor.name,
      actorRole: auth.actor.role,
      action: "CREATE_VOTER",
      entityType: "VOTER",
      entityId: created.cnicNumber,
      summary: `Registered voter ${created.fullName} (CNIC ${created.cnicNumber}) into ${constituency.code} — ${constituency.name}.`,
      metadata: {
        epicNumber: created.epicNumber,
        constituencyCode: constituency.code,
        nadraStatus: created.nadraStatus,
        residencyStatus: created.residencyStatus,
        hasDisability: created.hasDisability,
        sharedPhoneDetected: phoneMatches.length > 0,
      },
    });

    return NextResponse.json(
      {
        voter: created,
        warning:
          phoneMatches.length > 0
            ? `Shared mobile number found on CNIC ${phoneMatches.map((m) => m.cnicNumber).join(", ")}.`
            : null,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("POST /api/voters error:", err);
    return NextResponse.json({ error: "Failed to register voter." }, { status: 500 });
  }
}

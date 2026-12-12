import { NextRequest, NextResponse } from "next/server";
import { and, eq, ilike, or } from "drizzle-orm";
import { db } from "@/db";
import { constituencies, pollingStations, voters } from "@/db/schema";
import { ensureSeeded } from "@/db/ensure-seed";
import { formatCnicInput, maskCnic, maskPhone } from "@/lib/format";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    await ensureSeeded();
    const { searchParams } = new URL(request.url);
    const mode = searchParams.get("mode") ?? "cnic";
    const queryRaw = (searchParams.get("cnic") ?? searchParams.get("epic") ?? "").trim();
    const fullName = searchParams.get("fullName")?.trim();
    const dob = searchParams.get("dob")?.trim();
    const constituencyId = searchParams.get("constituencyId");

    let matches: Array<typeof voters.$inferSelect> = [];

    if (mode === "cnic" || mode === "epic") {
      if (!queryRaw || queryRaw.length < 4) {
        return NextResponse.json(
          { error: "Enter a valid 13-digit Pakistan CNIC (e.g., 61101-4829104-1) or Vote Serial ID." },
          { status: 400 }
        );
      }
      const formattedCnic = formatCnicInput(queryRaw);
      matches = await db
        .select()
        .from(voters)
        .where(
          or(
            ilike(voters.cnicNumber, formattedCnic),
            ilike(voters.cnicNumber, queryRaw),
            ilike(voters.epicNumber, queryRaw.toUpperCase())
          )
        )
        .limit(5);
    } else {
      if (!fullName || fullName.length < 2) {
        return NextResponse.json(
          { error: "Enter full legal name to search the electoral roll." },
          { status: 400 }
        );
      }
      const conditions = [ilike(voters.fullName, `%${fullName}%`)];
      if (dob) conditions.push(eq(voters.dateOfBirth, dob));
      if (constituencyId && constituencyId !== "ALL" && Number(constituencyId) > 0) {
        conditions.push(eq(voters.constituencyId, Number(constituencyId)));
      }
      matches = await db
        .select()
        .from(voters)
        .where(and(...conditions))
        .limit(8);
    }

    if (matches.length === 0) {
      return NextResponse.json({ results: [] });
    }

    const [allConst, allStations] = await Promise.all([
      db.select().from(constituencies),
      db.select().from(pollingStations),
    ]);
    const cMap = new Map(allConst.map((c) => [c.id, c]));
    const sMap = new Map(allStations.map((s) => [s.id, s]));

    // Privacy-preserving public payload (masks mobile number & middle CNIC digits)
    const results = matches.map((v) => {
      const c = cMap.get(v.constituencyId);
      const s = v.pollingStationId ? sMap.get(v.pollingStationId) : null;
      return {
        epicNumber: v.epicNumber,
        cnicMasked: maskCnic(v.cnicNumber),
        nadraStatus: v.nadraStatus,
        nadraVerified: v.nadraVerified,
        cnicExpiryDate: v.cnicIsLifetime ? "LIFETIME" : v.cnicExpiryDate,
        faceBiometricStatus: v.faceBiometricStatus,
        thumbBiometricStatus: v.thumbBiometricStatus,
        photoUrl: v.photoUrl,
        fullName: v.fullName,
        guardianName: v.guardianName,
        age: v.age,
        gender: v.gender,
        status: v.status,
        isDeceased: v.isDeceased,
        dateOfDeath: v.dateOfDeath,
        hasDisability: v.hasDisability,
        disabilityType: v.disabilityType,
        residencyStatus: v.residencyStatus,
        abroadCountry: v.abroadCountry,
        abroadCity: v.abroadCity,
        familyMembersCount: v.familyMembersCount,
        voterMembersCount: v.voterMembersCount,
        memberFromDate: v.memberFromDate,
        previousConstituencyCode: v.previousConstituencyCode,
        voterCategory: v.voterCategory,
        partNumber: v.partNumber,
        serialNumber: v.serialNumber,
        maskedPhone: maskPhone(v.phone),
        nationalIdMasked: maskCnic(v.cnicNumber),
        postalCode: v.postalCode,
        constituency: c
          ? {
              code: c.code,
              name: c.name,
              stateOrRegion: c.stateOrRegion,
              tier: c.tier,
              reservationType: c.reservationType,
              returningOfficer: c.returningOfficer,
              officerContact: c.officerContact,
              status: c.status,
            }
          : null,
        pollingStation: s
          ? {
              stationCode: s.stationCode,
              name: s.name,
              wardNumber: s.wardNumber,
              address: s.address,
              presidingOfficer: s.presidingOfficer,
              accessible: s.accessible,
              status: s.status,
            }
          : null,
      };
    });

    return NextResponse.json({ results });
  } catch (err) {
    console.error("GET /api/lookup error:", err);
    return NextResponse.json({ error: "Lookup service error." }, { status: 500 });
  }
}

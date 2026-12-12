import { NextRequest, NextResponse } from "next/server";
import { ilike, or } from "drizzle-orm";
import { db } from "@/db";
import { constituencies, pollingStations, voters } from "@/db/schema";
import { ensureSeeded } from "@/db/ensure-seed";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    await ensureSeeded();
    const q = new URL(request.url).searchParams.get("q")?.trim() ?? "";
    if (q.length < 1) {
      const topConst = await db
        .select({
          id: constituencies.id,
          code: constituencies.code,
          name: constituencies.name,
          stateOrRegion: constituencies.stateOrRegion,
          tier: constituencies.tier,
        })
        .from(constituencies)
        .orderBy(constituencies.code)
        .limit(5);
      return NextResponse.json({ constituencies: topConst, voters: [], stations: [] });
    }

    const pattern = `%${q}%`;
    const [constRows, voterRows, stationRows] = await Promise.all([
      db
        .select({
          id: constituencies.id,
          code: constituencies.code,
          name: constituencies.name,
          stateOrRegion: constituencies.stateOrRegion,
          tier: constituencies.tier,
        })
        .from(constituencies)
        .where(
          or(
            ilike(constituencies.name, pattern),
            ilike(constituencies.code, pattern),
            ilike(constituencies.stateOrRegion, pattern),
            ilike(constituencies.returningOfficer, pattern)
          )
        )
        .limit(5),
      db
        .select({
          id: voters.id,
          epicNumber: voters.epicNumber,
          cnicNumber: voters.cnicNumber,
          fullName: voters.fullName,
          status: voters.status,
          constituencyId: voters.constituencyId,
          photoUrl: voters.photoUrl,
        })
        .from(voters)
        .where(
          or(
            ilike(voters.fullName, pattern),
            ilike(voters.cnicNumber, pattern),
            ilike(voters.epicNumber, pattern),
            ilike(voters.phone, pattern),
            ilike(voters.businessName, pattern),
            ilike(voters.ntnNumber, pattern),
            ilike(voters.cnicFamilyNumber, pattern),
            ilike(voters.householdCode, pattern)
          )
        )
        .limit(6),
      db
        .select({
          id: pollingStations.id,
          stationCode: pollingStations.stationCode,
          name: pollingStations.name,
          wardNumber: pollingStations.wardNumber,
          constituencyId: pollingStations.constituencyId,
        })
        .from(pollingStations)
        .where(
          or(
            ilike(pollingStations.name, pattern),
            ilike(pollingStations.stationCode, pattern),
            ilike(pollingStations.wardNumber, pattern)
          )
        )
        .limit(5),
    ]);

    return NextResponse.json({
      constituencies: constRows,
      voters: voterRows,
      stations: stationRows,
    });
  } catch (err) {
    console.error("GET /api/search error:", err);
    return NextResponse.json({ error: "Search error." }, { status: 500 });
  }
}

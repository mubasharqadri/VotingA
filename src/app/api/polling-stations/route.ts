import { NextRequest, NextResponse } from "next/server";
import { and, eq, ilike, or } from "drizzle-orm";
import { db } from "@/db";
import { constituencies, pollingStations, voters } from "@/db/schema";
import { ensureSeeded } from "@/db/ensure-seed";
import { pollingStationCreateSchema } from "@/lib/validators";
import { requireWriteAccess } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    await ensureSeeded();
    const { searchParams } = new URL(request.url);
    const constituencyId = searchParams.get("constituencyId");
    const status = searchParams.get("status");
    const accessible = searchParams.get("accessible");
    const search = searchParams.get("search")?.trim();

    const conditions = [];
    if (constituencyId && constituencyId !== "ALL") {
      const cid = Number(constituencyId);
      if (Number.isInteger(cid) && cid > 0) {
        conditions.push(eq(pollingStations.constituencyId, cid));
      }
    }
    if (status && status !== "ALL") {
      conditions.push(eq(pollingStations.status, status));
    }
    if (accessible === "true") {
      conditions.push(eq(pollingStations.accessible, true));
    }
    if (search) {
      conditions.push(
        or(
          ilike(pollingStations.name, `%${search}%`),
          ilike(pollingStations.stationCode, `%${search}%`),
          ilike(pollingStations.wardNumber, `%${search}%`),
          ilike(pollingStations.presidingOfficer, `%${search}%`),
          ilike(pollingStations.address, `%${search}%`)
        )
      );
    }

    const rows =
      conditions.length > 0
        ? await db
            .select()
            .from(pollingStations)
            .where(and(...conditions))
            .orderBy(pollingStations.stationCode)
        : await db.select().from(pollingStations).orderBy(pollingStations.stationCode);

    const [allConstituencies, allVoters] = await Promise.all([
      db
        .select({
          id: constituencies.id,
          code: constituencies.code,
          name: constituencies.name,
          stateOrRegion: constituencies.stateOrRegion,
        })
        .from(constituencies),
      db
        .select({
          pollingStationId: voters.pollingStationId,
          status: voters.status,
        })
        .from(voters),
    ]);

    const cMap = new Map(allConstituencies.map((c) => [c.id, c]));
    const vCounts = new Map<number, { assigned: number; verified: number }>();
    for (const v of allVoters) {
      if (!v.pollingStationId) continue;
      const cur = vCounts.get(v.pollingStationId) ?? { assigned: 0, verified: 0 };
      cur.assigned++;
      if (v.status === "VERIFIED") cur.verified++;
      vCounts.set(v.pollingStationId, cur);
    }

    const enriched = rows.map((st) => {
      const c = cMap.get(st.constituencyId);
      const vc = vCounts.get(st.id) ?? { assigned: 0, verified: 0 };
      return {
        ...st,
        constituencyCode: c?.code ?? "—",
        constituencyName: c?.name ?? "—",
        stateOrRegion: c?.stateOrRegion ?? "—",
        assignedVoters: vc.assigned,
        verifiedVoters: vc.verified,
        utilizationPct:
          st.capacity > 0 ? Number(((vc.assigned / st.capacity) * 100).toFixed(1)) : 0,
      };
    });

    return NextResponse.json({
      stations: enriched,
      total: enriched.length,
    });
  } catch (err) {
    console.error("GET /api/polling-stations error:", err);
    return NextResponse.json({ error: "Failed to load polling stations." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    await ensureSeeded();
    const auth = await requireWriteAccess(["CHIEF_ADMIN", "DISTRICT_OFFICER"]);
    if ("error" in auth) return auth.error;

    const body = await request.json();
    const parsed = pollingStationCreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid polling station payload." },
        { status: 400 }
      );
    }

    const [constituency] = await db
      .select()
      .from(constituencies)
      .where(eq(constituencies.id, parsed.data.constituencyId))
      .limit(1);
    if (!constituency) {
      return NextResponse.json({ error: "Selected constituency does not exist." }, { status: 404 });
    }

    const dup = await db
      .select({ id: pollingStations.id })
      .from(pollingStations)
      .where(eq(pollingStations.stationCode, parsed.data.stationCode))
      .limit(1);
    if (dup.length > 0) {
      return NextResponse.json(
        { error: `Station code ${parsed.data.stationCode} already exists.` },
        { status: 409 }
      );
    }

    const [created] = await db.insert(pollingStations).values(parsed.data).returning();

    await recordAuditLog({
      actorName: auth.actor.name,
      actorRole: auth.actor.role,
      action: "CREATE_STATION",
      entityType: "POLLING_STATION",
      entityId: created.stationCode,
      summary: `Provisioned polling station ${created.stationCode} (${created.name}) in ${constituency.code}.`,
      metadata: { constituencyCode: constituency.code, capacity: created.capacity },
    });

    return NextResponse.json({ station: created }, { status: 201 });
  } catch (err) {
    console.error("POST /api/polling-stations error:", err);
    return NextResponse.json({ error: "Failed to create polling station." }, { status: 500 });
  }
}

import { NextRequest, NextResponse } from "next/server";
import { and, eq, ilike, or } from "drizzle-orm";
import { db } from "@/db";
import { constituencies, pollingStations, voters } from "@/db/schema";
import { ensureSeeded } from "@/db/ensure-seed";
import { constituencyCreateSchema } from "@/lib/validators";
import { requireWriteAccess } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    await ensureSeeded();
    const { searchParams } = new URL(request.url);
    const search = searchParams.get("search")?.trim();
    const region = searchParams.get("region")?.trim();
    const tier = searchParams.get("tier")?.trim();
    const status = searchParams.get("status")?.trim();
    const reservation = searchParams.get("reservation")?.trim();

    const conditions = [];
    if (search) {
      conditions.push(
        or(
          ilike(constituencies.name, `%${search}%`),
          ilike(constituencies.code, `%${search}%`),
          ilike(constituencies.returningOfficer, `%${search}%`),
          ilike(constituencies.stateOrRegion, `%${search}%`)
        )
      );
    }
    if (region && region !== "ALL") {
      conditions.push(eq(constituencies.stateOrRegion, region));
    }
    if (tier && tier !== "ALL") {
      conditions.push(eq(constituencies.tier, tier));
    }
    if (status && status !== "ALL") {
      conditions.push(eq(constituencies.status, status));
    }
    if (reservation && reservation !== "ALL") {
      conditions.push(eq(constituencies.reservationType, reservation));
    }

    const rows =
      conditions.length > 0
        ? await db
            .select()
            .from(constituencies)
            .where(and(...conditions))
            .orderBy(constituencies.code)
        : await db.select().from(constituencies).orderBy(constituencies.code);

    const [allVoters, allStations, allRegionsRows] = await Promise.all([
      db
        .select({
          constituencyId: voters.constituencyId,
          status: voters.status,
          gender: voters.gender,
          age: voters.age,
        })
        .from(voters),
      db
        .select({
          constituencyId: pollingStations.constituencyId,
          capacity: pollingStations.capacity,
          status: pollingStations.status,
          accessible: pollingStations.accessible,
        })
        .from(pollingStations),
      db.select({ region: constituencies.stateOrRegion }).from(constituencies),
    ]);

    const voterStats = new Map<
      number,
      { total: number; verified: number; pending: number; flagged: number; female: number; male: number; nonBinary: number }
    >();
    for (const v of allVoters) {
      const s = voterStats.get(v.constituencyId) ?? {
        total: 0,
        verified: 0,
        pending: 0,
        flagged: 0,
        female: 0,
        male: 0,
        nonBinary: 0,
      };
      s.total++;
      if (v.status === "VERIFIED") s.verified++;
      if (v.status === "PENDING") s.pending++;
      if (v.status === "FLAGGED") s.flagged++;
      if (v.gender === "FEMALE") s.female++;
      else if (v.gender === "MALE") s.male++;
      else s.nonBinary++;
      voterStats.set(v.constituencyId, s);
    }

    const stationStats = new Map<
      number,
      { count: number; ready: number; capacity: number; accessible: number }
    >();
    for (const st of allStations) {
      const s = stationStats.get(st.constituencyId) ?? {
        count: 0,
        ready: 0,
        capacity: 0,
        accessible: 0,
      };
      s.count++;
      if (st.status === "READY") s.ready++;
      if (st.accessible) s.accessible++;
      s.capacity += st.capacity;
      stationStats.set(st.constituencyId, s);
    }

    const enriched = rows.map((c) => {
      const vs = voterStats.get(c.id) ?? {
        total: 0,
        verified: 0,
        pending: 0,
        flagged: 0,
        female: 0,
        male: 0,
        nonBinary: 0,
      };
      const ss = stationStats.get(c.id) ?? { count: 0, ready: 0, capacity: 0, accessible: 0 };
      return {
        ...c,
        historicalTurnoutPct: Number(c.historicalTurnoutPct),
        areaSqKm: Number(c.areaSqKm),
        stats: {
          registeredVoters: vs.total,
          verifiedVoters: vs.verified,
          pendingVoters: vs.pending,
          flaggedVoters: vs.flagged,
          verifiedPct: vs.total > 0 ? Number(((vs.verified / vs.total) * 100).toFixed(1)) : 0,
          coveragePct:
            c.targetPopulation > 0
              ? Number(Math.min(100, (vs.total / c.targetPopulation) * 100).toFixed(1))
              : 0,
          female: vs.female,
          male: vs.male,
          nonBinary: vs.nonBinary,
          stationCount: ss.count,
          readyStations: ss.ready,
          accessibleStations: ss.accessible,
          totalCapacity: ss.capacity,
        },
      };
    });

    const regions = Array.from(new Set(allRegionsRows.map((r) => r.region))).sort();

    return NextResponse.json({ constituencies: enriched, regions, total: enriched.length });
  } catch (err) {
    console.error("GET /api/constituencies error:", err);
    return NextResponse.json({ error: "Failed to load constituencies." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    await ensureSeeded();
    const auth = await requireWriteAccess(["CHIEF_ADMIN", "DISTRICT_OFFICER"]);
    if ("error" in auth) return auth.error;

    const body = await request.json();
    const parsed = constituencyCreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid constituency payload." },
        { status: 400 }
      );
    }

    const existing = await db
      .select({ id: constituencies.id })
      .from(constituencies)
      .where(eq(constituencies.code, parsed.data.code))
      .limit(1);

    if (existing.length > 0) {
      return NextResponse.json(
        { error: `Constituency code ${parsed.data.code} already exists.` },
        { status: 409 }
      );
    }

    const [created] = await db
      .insert(constituencies)
      .values({
        code: parsed.data.code,
        name: parsed.data.name,
        stateOrRegion: parsed.data.stateOrRegion,
        tier: parsed.data.tier,
        reservationType: parsed.data.reservationType,
        returningOfficer: parsed.data.returningOfficer,
        officerContact: parsed.data.officerContact,
        targetPopulation: parsed.data.targetPopulation,
        pollingWardsCount: parsed.data.pollingWardsCount,
        historicalTurnoutPct: parsed.data.historicalTurnoutPct.toFixed(2),
        areaSqKm: parsed.data.areaSqKm.toFixed(2),
        status: parsed.data.status,
        mapCol: parsed.data.mapCol ?? 0,
        mapRow: parsed.data.mapRow ?? 3,
        description: parsed.data.description ?? null,
      })
      .returning();

    await recordAuditLog({
      actorName: auth.actor.name,
      actorRole: auth.actor.role,
      action: "CREATE_CONSTITUENCY",
      entityType: "CONSTITUENCY",
      entityId: created.code,
      summary: `Created constituency ${created.code} — ${created.name} (${created.stateOrRegion}).`,
      metadata: { tier: created.tier, reservationType: created.reservationType },
    });

    return NextResponse.json({ constituency: created }, { status: 201 });
  } catch (err) {
    console.error("POST /api/constituencies error:", err);
    return NextResponse.json({ error: "Failed to create constituency." }, { status: 500 });
  }
}

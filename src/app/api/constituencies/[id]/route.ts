import { NextResponse } from "next/server";
import { desc, eq, ilike, or } from "drizzle-orm";
import { db } from "@/db";
import { auditLogs, constituencies, pollingStations, voters } from "@/db/schema";
import { ensureSeeded } from "@/db/ensure-seed";
import { constituencyUpdateSchema } from "@/lib/validators";
import { requireWriteAccess } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";

export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await ensureSeeded();
    const { id: rawId } = await context.params;
    const id = Number(rawId);
    if (!Number.isInteger(id) || id <= 0) {
      return NextResponse.json({ error: "Invalid constituency ID." }, { status: 400 });
    }

    const [constituency] = await db
      .select()
      .from(constituencies)
      .where(eq(constituencies.id, id))
      .limit(1);

    if (!constituency) {
      return NextResponse.json({ error: "Constituency not found." }, { status: 404 });
    }

    const [stations, cVoters, logs] = await Promise.all([
      db
        .select()
        .from(pollingStations)
        .where(eq(pollingStations.constituencyId, id))
        .orderBy(pollingStations.stationCode),
      db
        .select()
        .from(voters)
        .where(eq(voters.constituencyId, id))
        .orderBy(voters.serialNumber),
      db
        .select()
        .from(auditLogs)
        .where(
          or(
            eq(auditLogs.entityId, constituency.code),
            ilike(auditLogs.summary, `%${constituency.name}%`),
            ilike(auditLogs.summary, `%${constituency.code}%`)
          )
        )
        .orderBy(desc(auditLogs.createdAt))
        .limit(25),
    ]);

    const countByStation = new Map<number, number>();
    const statusMap: Record<string, number> = {
      VERIFIED: 0,
      PENDING: 0,
      TRANSFERRED: 0,
      FLAGGED: 0,
      INACTIVE: 0,
    };
    const genderMap: Record<string, number> = { FEMALE: 0, MALE: 0, NON_BINARY: 0 };
    const categoryMap: Record<string, number> = {
      GENERAL: 0,
      FIRST_TIME: 0,
      SENIOR: 0,
      PWD: 0,
      SERVICE: 0,
      OVERSEAS: 0,
    };
    const ageMap: Record<string, number> = {
      "18-25": 0,
      "26-40": 0,
      "41-60": 0,
      "60+": 0,
    };

    for (const v of cVoters) {
      statusMap[v.status] = (statusMap[v.status] ?? 0) + 1;
      genderMap[v.gender] = (genderMap[v.gender] ?? 0) + 1;
      categoryMap[v.voterCategory] = (categoryMap[v.voterCategory] ?? 0) + 1;
      if (v.age <= 25) ageMap["18-25"]++;
      else if (v.age <= 40) ageMap["26-40"]++;
      else if (v.age <= 60) ageMap["41-60"]++;
      else ageMap["60+"]++;
      if (v.pollingStationId) {
        countByStation.set(v.pollingStationId, (countByStation.get(v.pollingStationId) ?? 0) + 1);
      }
    }

    const enrichedStations = stations.map((st) => {
      const assignedVoters = countByStation.get(st.id) ?? 0;
      return {
        ...st,
        assignedVoters,
        utilizationPct:
          st.capacity > 0 ? Number(((assignedVoters / st.capacity) * 100).toFixed(1)) : 0,
      };
    });

    const totalCapacity = stations.reduce((s, st) => s + st.capacity, 0);

    return NextResponse.json({
      constituency: {
        ...constituency,
        historicalTurnoutPct: Number(constituency.historicalTurnoutPct),
        areaSqKm: Number(constituency.areaSqKm),
      },
      summary: {
        registeredVoters: cVoters.length,
        verifiedVoters: statusMap.VERIFIED,
        pendingVoters: statusMap.PENDING,
        flaggedVoters: statusMap.FLAGGED,
        transferredVoters: statusMap.TRANSFERRED,
        verifiedPct:
          cVoters.length > 0 ? Number(((statusMap.VERIFIED / cVoters.length) * 100).toFixed(1)) : 0,
        coveragePct:
          constituency.targetPopulation > 0
            ? Number(Math.min(100, (cVoters.length / constituency.targetPopulation) * 100).toFixed(1))
            : 0,
        stationCount: stations.length,
        readyStations: stations.filter((s) => s.status === "READY").length,
        accessibleStations: stations.filter((s) => s.accessible).length,
        totalCapacity,
        avgLoadPerStation:
          stations.length > 0 ? Number((cVoters.length / stations.length).toFixed(1)) : 0,
        priorVotedPct:
          cVoters.length > 0
            ? Number(
                ((cVoters.filter((v) => v.votedLastCycle).length / cVoters.length) * 100).toFixed(1)
              )
            : 0,
      },
      demographics: {
        status: Object.entries(statusMap).map(([status, count]) => ({ status, count })),
        gender: Object.entries(genderMap).map(([gender, count]) => ({ gender, count })),
        age: Object.entries(ageMap).map(([bracket, count]) => ({ bracket, count })),
        category: Object.entries(categoryMap).map(([category, count]) => ({ category, count })),
      },
      stations: enrichedStations,
      auditLogs: logs,
    });
  } catch (err) {
    console.error("GET /api/constituencies/[id] error:", err);
    return NextResponse.json({ error: "Failed to load constituency details." }, { status: 500 });
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await ensureSeeded();
    const auth = await requireWriteAccess(["CHIEF_ADMIN", "DISTRICT_OFFICER"]);
    if ("error" in auth) return auth.error;

    const { id: rawId } = await context.params;
    const id = Number(rawId);
    if (!Number.isInteger(id) || id <= 0) {
      return NextResponse.json({ error: "Invalid constituency ID." }, { status: 400 });
    }

    const body = await request.json();
    const parsed = constituencyUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid update payload." },
        { status: 400 }
      );
    }

    const [existing] = await db
      .select()
      .from(constituencies)
      .where(eq(constituencies.id, id))
      .limit(1);
    if (!existing) {
      return NextResponse.json({ error: "Constituency not found." }, { status: 404 });
    }

    const updates: Record<string, unknown> = { updatedAt: new Date() };
    if (parsed.data.code !== undefined) updates.code = parsed.data.code;
    if (parsed.data.name !== undefined) updates.name = parsed.data.name;
    if (parsed.data.stateOrRegion !== undefined) updates.stateOrRegion = parsed.data.stateOrRegion;
    if (parsed.data.tier !== undefined) updates.tier = parsed.data.tier;
    if (parsed.data.reservationType !== undefined)
      updates.reservationType = parsed.data.reservationType;
    if (parsed.data.returningOfficer !== undefined)
      updates.returningOfficer = parsed.data.returningOfficer;
    if (parsed.data.officerContact !== undefined)
      updates.officerContact = parsed.data.officerContact;
    if (parsed.data.targetPopulation !== undefined)
      updates.targetPopulation = parsed.data.targetPopulation;
    if (parsed.data.pollingWardsCount !== undefined)
      updates.pollingWardsCount = parsed.data.pollingWardsCount;
    if (parsed.data.historicalTurnoutPct !== undefined)
      updates.historicalTurnoutPct = parsed.data.historicalTurnoutPct.toFixed(2);
    if (parsed.data.areaSqKm !== undefined) updates.areaSqKm = parsed.data.areaSqKm.toFixed(2);
    if (parsed.data.status !== undefined) updates.status = parsed.data.status;
    if (parsed.data.description !== undefined) updates.description = parsed.data.description;

    const [updated] = await db
      .update(constituencies)
      .set(updates)
      .where(eq(constituencies.id, id))
      .returning();

    await recordAuditLog({
      actorName: auth.actor.name,
      actorRole: auth.actor.role,
      action:
        parsed.data.status === "SEALED" && existing.status !== "SEALED"
          ? "SEAL_ROLL"
          : "UPDATE_CONSTITUENCY",
      entityType: "CONSTITUENCY",
      entityId: updated.code,
      summary: `Updated constituency ${updated.code} — ${updated.name} (Status: ${updated.status}).`,
      metadata: { fieldsChanged: Object.keys(parsed.data) },
    });

    return NextResponse.json({ constituency: updated });
  } catch (err) {
    console.error("PATCH /api/constituencies/[id] error:", err);
    return NextResponse.json({ error: "Failed to update constituency." }, { status: 500 });
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await ensureSeeded();
    const auth = await requireWriteAccess(["CHIEF_ADMIN"]);
    if ("error" in auth) return auth.error;

    const { id: rawId } = await context.params;
    const id = Number(rawId);
    if (!Number.isInteger(id) || id <= 0) {
      return NextResponse.json({ error: "Invalid constituency ID." }, { status: 400 });
    }

    const [existing] = await db
      .select()
      .from(constituencies)
      .where(eq(constituencies.id, id))
      .limit(1);
    if (!existing) {
      return NextResponse.json({ error: "Constituency not found." }, { status: 404 });
    }

    const assigned = await db
      .select({ id: voters.id })
      .from(voters)
      .where(eq(voters.constituencyId, id))
      .limit(1);
    if (assigned.length > 0) {
      return NextResponse.json(
        {
          error:
            "Cannot delete constituency with assigned registered voters. Transfer electors to another district first.",
        },
        { status: 409 }
      );
    }

    await db.delete(constituencies).where(eq(constituencies.id, id));

    await recordAuditLog({
      actorName: auth.actor.name,
      actorRole: auth.actor.role,
      action: "DELETE_CONSTITUENCY",
      entityType: "CONSTITUENCY",
      entityId: existing.code,
      summary: `Removed empty constituency ${existing.code} — ${existing.name}.`,
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("DELETE /api/constituencies/[id] error:", err);
    return NextResponse.json({ error: "Failed to delete constituency." }, { status: 500 });
  }
}

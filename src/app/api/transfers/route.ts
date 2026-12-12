import { NextRequest, NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { constituencies, pollingStations, transferRequests, voters } from "@/db/schema";
import { ensureSeeded } from "@/db/ensure-seed";
import { transferCreateSchema } from "@/lib/validators";
import { requireWriteAccess } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    await ensureSeeded();
    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status");

    const rows =
      status && status !== "ALL"
        ? await db
            .select()
            .from(transferRequests)
            .where(eq(transferRequests.status, status))
            .orderBy(desc(transferRequests.createdAt))
        : await db.select().from(transferRequests).orderBy(desc(transferRequests.createdAt));

    const [allVoters, allConst, allStations, allCountsRows] = await Promise.all([
      db
        .select({
          id: voters.id,
          epicNumber: voters.epicNumber,
          fullName: voters.fullName,
          status: voters.status,
          address: voters.address,
        })
        .from(voters),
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
          id: pollingStations.id,
          stationCode: pollingStations.stationCode,
          name: pollingStations.name,
        })
        .from(pollingStations),
      db.select({ status: transferRequests.status }).from(transferRequests),
    ]);

    const vMap = new Map(allVoters.map((v) => [v.id, v]));
    const cMap = new Map(allConst.map((c) => [c.id, c]));
    const sMap = new Map(allStations.map((s) => [s.id, s]));

    const counts = { ALL: allCountsRows.length, PENDING: 0, APPROVED: 0, REJECTED: 0 };
    for (const r of allCountsRows) {
      if (r.status === "PENDING") counts.PENDING++;
      else if (r.status === "APPROVED") counts.APPROVED++;
      else if (r.status === "REJECTED") counts.REJECTED++;
    }

    const enriched = rows.map((t) => {
      const voter = vMap.get(t.voterId);
      const fromC = cMap.get(t.fromConstituencyId);
      const toC = cMap.get(t.toConstituencyId);
      const toS = t.toPollingStationId ? sMap.get(t.toPollingStationId) : null;
      return {
        ...t,
        voterName: voter?.fullName ?? "Unknown Elector",
        voterEpic: voter?.epicNumber ?? "—",
        voterStatus: voter?.status ?? "ACTIVE",
        voterAddress: voter?.address ?? "",
        fromCode: fromC?.code ?? "—",
        fromName: fromC?.name ?? "—",
        fromRegion: fromC?.stateOrRegion ?? "",
        toCode: toC?.code ?? "—",
        toName: toC?.name ?? "—",
        toRegion: toC?.stateOrRegion ?? "",
        toStationCode: toS?.stationCode ?? null,
        toStationName: toS?.name ?? null,
      };
    });

    return NextResponse.json({ transfers: enriched, counts });
  } catch (err) {
    console.error("GET /api/transfers error:", err);
    return NextResponse.json({ error: "Failed to load transfer petitions." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    await ensureSeeded();
    const auth = await requireWriteAccess(["CHIEF_ADMIN", "DISTRICT_OFFICER"]);
    if ("error" in auth) return auth.error;

    const body = await request.json();
    const parsed = transferCreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid transfer request." },
        { status: 400 }
      );
    }

    const [voter] = await db
      .select()
      .from(voters)
      .where(eq(voters.id, parsed.data.voterId))
      .limit(1);
    if (!voter) {
      return NextResponse.json({ error: "Voter record not found." }, { status: 404 });
    }
    if (voter.constituencyId === parsed.data.toConstituencyId) {
      return NextResponse.json(
        { error: "Destination constituency must differ from current constituency." },
        { status: 400 }
      );
    }

    const [toC] = await db
      .select()
      .from(constituencies)
      .where(eq(constituencies.id, parsed.data.toConstituencyId))
      .limit(1);
    if (!toC) {
      return NextResponse.json({ error: "Destination constituency not found." }, { status: 404 });
    }

    let targetStationId = parsed.data.toPollingStationId ?? null;
    if (!targetStationId) {
      const [firstSt] = await db
        .select({ id: pollingStations.id })
        .from(pollingStations)
        .where(eq(pollingStations.constituencyId, toC.id))
        .limit(1);
      targetStationId = firstSt?.id ?? null;
    }

    const referenceCode = `TRF-2026-${Math.floor(2000 + Math.random() * 7999)}`;

    const [created] = await db
      .insert(transferRequests)
      .values({
        referenceCode,
        voterId: voter.id,
        fromConstituencyId: voter.constituencyId,
        toConstituencyId: toC.id,
        toPollingStationId: targetStationId,
        reason: parsed.data.reason,
        proofDocumentRef: parsed.data.proofDocumentRef,
        status: "PENDING",
        requestedBy: auth.actor.name,
      })
      .returning();

    await recordAuditLog({
      actorName: auth.actor.name,
      actorRole: auth.actor.role,
      action: "TRANSFER_REQUEST",
      entityType: "TRANSFER",
      entityId: created.referenceCode,
      summary: `Filed constituency transfer petition ${created.referenceCode} for ${voter.fullName} (${voter.epicNumber}) → ${toC.code}.`,
      metadata: {
        voterEpic: voter.epicNumber,
        toConstituency: toC.code,
        proofDocumentRef: created.proofDocumentRef,
      },
    });

    return NextResponse.json({ transfer: created }, { status: 201 });
  } catch (err) {
    console.error("POST /api/transfers error:", err);
    return NextResponse.json({ error: "Failed to submit transfer request." }, { status: 500 });
  }
}

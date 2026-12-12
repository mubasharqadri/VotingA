import { NextResponse } from "next/server";
import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { constituencies, pollingStations, transferRequests, voters } from "@/db/schema";
import { ensureSeeded } from "@/db/ensure-seed";
import { transferReviewSchema } from "@/lib/validators";
import { requireWriteAccess } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";

export const dynamic = "force-dynamic";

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
      return NextResponse.json({ error: "Invalid transfer ID." }, { status: 400 });
    }

    const body = await request.json();
    const parsed = transferReviewSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid review payload." },
        { status: 400 }
      );
    }

    const [existing] = await db
      .select()
      .from(transferRequests)
      .where(eq(transferRequests.id, id))
      .limit(1);
    if (!existing) {
      return NextResponse.json({ error: "Transfer petition not found." }, { status: 404 });
    }
    if (existing.status !== "PENDING") {
      return NextResponse.json(
        { error: `Petition has already been marked ${existing.status}.` },
        { status: 409 }
      );
    }

    const [voter] = await db
      .select()
      .from(voters)
      .where(eq(voters.id, existing.voterId))
      .limit(1);
    const [[fromC], [toC]] = await Promise.all([
      db
        .select()
        .from(constituencies)
        .where(eq(constituencies.id, existing.fromConstituencyId))
        .limit(1),
      db
        .select()
        .from(constituencies)
        .where(eq(constituencies.id, existing.toConstituencyId))
        .limit(1),
    ]);

    const resolvedStationId = parsed.data.toPollingStationId ?? existing.toPollingStationId;

    const updated = await db.transaction(async (tx) => {
      let finalStationId = resolvedStationId;
      if (parsed.data.decision === "APPROVED" && voter && toC) {
        if (!finalStationId) {
          const [firstSt] = await tx
            .select({ id: pollingStations.id })
            .from(pollingStations)
            .where(eq(pollingStations.constituencyId, toC.id))
            .limit(1);
          finalStationId = firstSt?.id ?? null;
        }
        const [{ maxSerial }] = await tx
          .select({ maxSerial: sql<number>`coalesce(max(${voters.serialNumber}), 0)::int` })
          .from(voters)
          .where(eq(voters.constituencyId, toC.id));

        await tx
          .update(voters)
          .set({
            constituencyId: toC.id,
            pollingStationId: finalStationId,
            previousConstituencyCode: fromC?.code ?? null,
            previousConstituencyName: fromC?.name ?? null,
            transferredAt: new Date(),
            status: "TRANSFERRED",
            serialNumber: maxSerial + 1,
            verificationNotes: `Vote transferred from ${fromC?.code ?? "prior seat"} → ${toC.code} under approved petition ${existing.referenceCode}. ${parsed.data.reviewNotes ?? ""}`.trim(),
            updatedAt: new Date(),
          })
          .where(eq(voters.id, voter.id));
      }

      const [tr] = await tx
        .update(transferRequests)
        .set({
          status: parsed.data.decision,
          toPollingStationId: finalStationId,
          reviewedBy: auth.actor.name,
          reviewNotes:
            parsed.data.reviewNotes ||
            (parsed.data.decision === "APPROVED"
              ? "Relocation evidence verified and electoral roll updated."
              : "Petition declined following residency verification review."),
          reviewedAt: new Date(),
        })
        .where(eq(transferRequests.id, id))
        .returning();

      return tr;
    });

    await recordAuditLog({
      actorName: auth.actor.name,
      actorRole: auth.actor.role,
      action: parsed.data.decision === "APPROVED" ? "TRANSFER_APPROVED" : "TRANSFER_REJECTED",
      entityType: "TRANSFER",
      entityId: updated.referenceCode,
      summary:
        parsed.data.decision === "APPROVED"
          ? `Approved transfer ${updated.referenceCode}: relocated ${voter?.fullName ?? "elector"} (${voter?.epicNumber ?? ""}) into ${toC?.code ?? ""}.`
          : `Rejected transfer petition ${updated.referenceCode} for ${voter?.fullName ?? "elector"}.`,
      metadata: {
        decision: parsed.data.decision,
        voterEpic: voter?.epicNumber,
        destination: toC?.code,
      },
    });

    return NextResponse.json({ transfer: updated });
  } catch (err) {
    console.error("PATCH /api/transfers/[id] error:", err);
    return NextResponse.json({ error: "Failed to review transfer petition." }, { status: 500 });
  }
}

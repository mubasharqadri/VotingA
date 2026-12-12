import { NextResponse } from "next/server";
import { eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { constituencies, pollingStations, voters } from "@/db/schema";
import { ensureSeeded } from "@/db/ensure-seed";
import { voterBulkActionSchema } from "@/lib/validators";
import { requireWriteAccess } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";
import { verifyCnicWithNadra } from "@/lib/nadra";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    await ensureSeeded();
    const auth = await requireWriteAccess(["CHIEF_ADMIN", "DISTRICT_OFFICER"]);
    if ("error" in auth) return auth.error;

    const body = await request.json();
    const parsed = voterBulkActionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid bulk operation payload." },
        { status: 400 }
      );
    }

    const { voterIds, action, constituencyId, pollingStationId, notes } = parsed.data;
    let updatedCount = 0;

    if (action === "NADRA_VERIFY") {
      const targetVoters = await db
        .select()
        .from(voters)
        .where(inArray(voters.id, voterIds));
      let verifiedOk = 0;
      for (const v of targetVoters) {
        const res = await verifyCnicWithNadra({
          cnicNumber: v.cnicNumber,
          fullName: v.fullName,
          dateOfBirth: v.dateOfBirth,
          gender: v.gender,
          cnicIssueDate: v.cnicIssueDate,
          cnicExpiryDate: v.cnicExpiryDate,
          cnicIsLifetime: v.cnicIsLifetime,
          isDeceased: v.isDeceased,
        });
        await db
          .update(voters)
          .set({
            nadraVerified: res.verified,
            nadraStatus: res.status,
            nadraTrackingId: res.trackingId,
            nadraVerifiedAt: new Date(res.verifiedAt),
            nadraRemarks: res.remarks,
            ...(res.verified && v.status === "PENDING" ? { status: "VERIFIED" } : {}),
            updatedAt: new Date(),
          })
          .where(eq(voters.id, v.id));
        updatedCount++;
        if (res.verified) verifiedOk++;
      }

      await recordAuditLog({
        actorName: auth.actor.name,
        actorRole: auth.actor.role,
        action: "BULK_NADRA_VERIFY",
        entityType: "VOTER",
        entityId: `NADRA-${updatedCount}`,
        summary: `Batch verified ${updatedCount} CNICs via NADRA Pakistan Verisys (${verifiedOk} verified, ${updatedCount - verifiedOk} flagged/expired).`,
        metadata: { count: updatedCount, verifiedOk },
      });

      return NextResponse.json({ ok: true, updatedCount, verifiedOk });
    }

    if (action === "TRANSFER") {
      if (!constituencyId) {
        return NextResponse.json(
          { error: "Select a destination constituency for bulk transfer." },
          { status: 400 }
        );
      }
      const [targetC] = await db
        .select()
        .from(constituencies)
        .where(eq(constituencies.id, constituencyId))
        .limit(1);
      if (!targetC) {
        return NextResponse.json({ error: "Destination constituency not found." }, { status: 404 });
      }

      let resolvedStationId = pollingStationId ?? null;
      if (!resolvedStationId) {
        const [firstSt] = await db
          .select({ id: pollingStations.id })
          .from(pollingStations)
          .where(eq(pollingStations.constituencyId, targetC.id))
          .limit(1);
        resolvedStationId = firstSt?.id ?? null;
      }

      const [existingVoters, allConst] = await Promise.all([
        db
          .select({ id: voters.id, constituencyId: voters.constituencyId })
          .from(voters)
          .where(inArray(voters.id, voterIds)),
        db
          .select({ id: constituencies.id, code: constituencies.code, name: constituencies.name })
          .from(constituencies),
      ]);
      const cMap = new Map(allConst.map((c) => [c.id, c]));

      const now = new Date();
      for (const ev of existingVoters) {
        const prev = cMap.get(ev.constituencyId);
        await db
          .update(voters)
          .set({
            constituencyId: targetC.id,
            pollingStationId: resolvedStationId,
            previousConstituencyCode: prev?.code ?? null,
            previousConstituencyName: prev?.name ?? null,
            transferredAt: now,
            status: "TRANSFERRED",
            verificationNotes:
              notes ||
              `Vote transferred from ${prev?.code ?? "prior district"} to ${targetC.code} (${targetC.name}) by ${auth.actor.name}.`,
            updatedAt: now,
          })
          .where(eq(voters.id, ev.id));
        updatedCount++;
      }

      await recordAuditLog({
        actorName: auth.actor.name,
        actorRole: auth.actor.role,
        action: "BULK_TRANSFER",
        entityType: "VOTER",
        entityId: targetC.code,
        summary: `Bulk transferred ${updatedCount} voters to constituency ${targetC.code} — ${targetC.name}.`,
        metadata: { count: updatedCount, voterIds, destination: targetC.code },
      });
    } else {
      const statusMap: Record<string, string> = {
        VERIFY: "VERIFIED",
        FLAG: "FLAGGED",
        PENDING: "PENDING",
        INACTIVE: "INACTIVE",
        DECEASED: "DECEASED",
      };
      const newStatus = statusMap[action] ?? "VERIFIED";
      const isDeceased = action === "DECEASED";
      const res = await db
        .update(voters)
        .set({
          status: newStatus,
          ...(isDeceased
            ? { isDeceased: true, dateOfDeath: new Date().toISOString().slice(0, 10) }
            : {}),
          ...(notes ? { verificationNotes: notes } : {}),
          updatedAt: new Date(),
        })
        .where(inArray(voters.id, voterIds))
        .returning({ id: voters.id });
      updatedCount = res.length;

      await recordAuditLog({
        actorName: auth.actor.name,
        actorRole: auth.actor.role,
        action: action === "VERIFY" ? "BULK_VERIFY" : `BULK_${action}`,
        entityType: "VOTER",
        entityId: `BATCH-${updatedCount}`,
        summary: `Updated status of ${updatedCount} selected voters to ${newStatus}.`,
        metadata: { count: updatedCount, newStatus, voterIds },
      });
    }

    return NextResponse.json({ ok: true, updatedCount });
  } catch (err) {
    console.error("POST /api/voters/bulk error:", err);
    return NextResponse.json({ error: "Bulk operation failed." }, { status: 500 });
  }
}

import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { voters } from "@/db/schema";
import { ensureSeeded } from "@/db/ensure-seed";
import { requireWriteAccess } from "@/lib/auth";
import { verifyCnicWithNadra } from "@/lib/nadra";
import { recordAuditLog } from "@/lib/audit";

export const dynamic = "force-dynamic";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await ensureSeeded();
    const auth = await requireWriteAccess(["CHIEF_ADMIN", "DISTRICT_OFFICER"]);
    if ("error" in auth) return auth.error;

    const { id: rawId } = await context.params;
    const id = Number(rawId);
    if (!Number.isInteger(id) || id <= 0) {
      return NextResponse.json({ error: "Invalid voter ID." }, { status: 400 });
    }

    const [voter] = await db.select().from(voters).where(eq(voters.id, id)).limit(1);
    if (!voter) {
      return NextResponse.json({ error: "Voter record not found." }, { status: 404 });
    }

    const result = await verifyCnicWithNadra({
      cnicNumber: voter.cnicNumber,
      fullName: voter.fullName,
      dateOfBirth: voter.dateOfBirth,
      gender: voter.gender,
      cnicIssueDate: voter.cnicIssueDate,
      cnicExpiryDate: voter.cnicExpiryDate,
      cnicIsLifetime: voter.cnicIsLifetime,
      isDeceased: voter.isDeceased,
    });

    const [updated] = await db
      .update(voters)
      .set({
        nadraVerified: result.verified,
        nadraStatus: result.status,
        nadraTrackingId: result.trackingId,
        nadraVerifiedAt: new Date(result.verifiedAt),
        nadraRemarks: result.remarks,
        ...(result.verified && voter.status === "PENDING" ? { status: "VERIFIED" } : {}),
        updatedAt: new Date(),
      })
      .where(eq(voters.id, voter.id))
      .returning();

    await recordAuditLog({
      actorName: auth.actor.name,
      actorRole: auth.actor.role,
      action: "NADRA_VERIFY",
      entityType: "VOTER",
      entityId: voter.cnicNumber,
      summary: `NADRA Pakistan verification [${result.status}] for ${voter.fullName} (CNIC ${voter.cnicNumber}) · Ref ${result.trackingId}.`,
      metadata: {
        gatewayMode: result.gatewayMode,
        trackingId: result.trackingId,
        provinceName: result.provinceName,
        cnicExpired: result.cnicExpired,
        genderParityMatch: result.genderParityMatch,
        vitalStatus: result.vitalStatus,
      },
    });

    return NextResponse.json({
      result,
      voter: {
        ...updated,
        faceMatchScore: updated.faceMatchScore ? Number(updated.faceMatchScore) : null,
        thumbMatchScore: updated.thumbMatchScore ? Number(updated.thumbMatchScore) : null,
      },
    });
  } catch (err) {
    console.error("POST /api/voters/[id]/nadra-verify error:", err);
    return NextResponse.json({ error: "NADRA verification service error." }, { status: 500 });
  }
}

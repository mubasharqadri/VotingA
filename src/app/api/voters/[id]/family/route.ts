import { NextRequest, NextResponse } from "next/server";
import { and, asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { voterFamilyMembers, voters } from "@/db/schema";
import { ensureSeeded } from "@/db/ensure-seed";
import { requireWriteAccess } from "@/lib/auth";
import { familyMemberCreateSchema } from "@/lib/validators";
import { computeAgeFromDob } from "@/lib/format";
import { recordAuditLog } from "@/lib/audit";

export const dynamic = "force-dynamic";

async function syncParentFamilyCounts(voterId: number, parentIsDeceased: boolean) {
  const members = await db
    .select({ isVoter: voterFamilyMembers.isVoter, isDeceased: voterFamilyMembers.isDeceased })
    .from(voterFamilyMembers)
    .where(eq(voterFamilyMembers.voterId, voterId));

  const totalMembers = 1 + members.length;
  const voterCount =
    (parentIsDeceased ? 0 : 1) + members.filter((m) => m.isVoter && !m.isDeceased).length;

  await db
    .update(voters)
    .set({
      familyMembersCount: totalMembers,
      voterMembersCount: voterCount,
      updatedAt: new Date(),
    })
    .where(eq(voters.id, voterId));

  return { familyMembersCount: totalMembers, voterMembersCount: voterCount };
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  await ensureSeeded();
  const { id: rawId } = await context.params;
  const voterId = Number(rawId);
  if (!Number.isInteger(voterId) || voterId <= 0) {
    return NextResponse.json({ error: "Invalid voter ID." }, { status: 400 });
  }
  const members = await db
    .select()
    .from(voterFamilyMembers)
    .where(eq(voterFamilyMembers.voterId, voterId))
    .orderBy(asc(voterFamilyMembers.id));
  return NextResponse.json({ familyMembers: members });
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await ensureSeeded();
    const auth = await requireWriteAccess(["CHIEF_ADMIN", "DISTRICT_OFFICER"]);
    if ("error" in auth) return auth.error;

    const { id: rawId } = await context.params;
    const voterId = Number(rawId);
    if (!Number.isInteger(voterId) || voterId <= 0) {
      return NextResponse.json({ error: "Invalid voter ID." }, { status: 400 });
    }

    const [parent] = await db.select().from(voters).where(eq(voters.id, voterId)).limit(1);
    if (!parent) {
      return NextResponse.json({ error: "Voter record not found." }, { status: 404 });
    }

    const body = await request.json();
    const parsed = familyMemberCreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid family member details." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const age = d.dateOfBirth ? computeAgeFromDob(d.dateOfBirth) : null;

    // Auto-link if member CNIC exists in the master voters table
    const [existingVoter] = await db
      .select({ id: voters.id })
      .from(voters)
      .where(eq(voters.cnicNumber, d.cnicNumber))
      .limit(1);

    const [created] = await db
      .insert(voterFamilyMembers)
      .values({
        voterId: parent.id,
        linkedVoterId: existingVoter?.id ?? null,
        frcNumber: parent.cnicFamilyNumber,
        fullName: d.fullName,
        cnicNumber: d.cnicNumber,
        relation: d.relation,
        dateOfBirth: d.dateOfBirth || null,
        age,
        gender: d.gender,
        isVoter: existingVoter ? true : Boolean(d.isVoter && (age === null || age >= 18)),
        isDeceased: d.isDeceased,
        hasDisability: d.hasDisability,
        residencyStatus: d.residencyStatus,
        abroadLocation: d.residencyStatus === "ABROAD" ? d.abroadLocation?.trim() || null : null,
        mobileNumber: d.mobileNumber?.trim() || null,
      })
      .returning();

    const counts = await syncParentFamilyCounts(parent.id, parent.isDeceased);

    await recordAuditLog({
      actorName: auth.actor.name,
      actorRole: auth.actor.role,
      action: "ADD_FAMILY_MEMBER",
      entityType: "VOTER",
      entityId: parent.cnicNumber,
      summary: `Linked CNIC family member ${created.fullName} (${created.relation}, ${created.cnicNumber}) to ${parent.fullName}'s FRC tree.`,
      metadata: { frcNumber: parent.cnicFamilyNumber, isVoter: created.isVoter },
    });

    return NextResponse.json({ member: created, counts }, { status: 201 });
  } catch (err) {
    console.error("POST /api/voters/[id]/family error:", err);
    return NextResponse.json({ error: "Failed to add family member." }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await ensureSeeded();
    const auth = await requireWriteAccess(["CHIEF_ADMIN", "DISTRICT_OFFICER"]);
    if ("error" in auth) return auth.error;

    const { id: rawId } = await context.params;
    const voterId = Number(rawId);
    const memberId = Number(new URL(request.url).searchParams.get("memberId"));
    if (!Number.isInteger(voterId) || !Number.isInteger(memberId) || memberId <= 0) {
      return NextResponse.json({ error: "Invalid member ID." }, { status: 400 });
    }

    const [parent] = await db.select().from(voters).where(eq(voters.id, voterId)).limit(1);
    if (!parent) {
      return NextResponse.json({ error: "Voter record not found." }, { status: 404 });
    }

    const [deleted] = await db
      .delete(voterFamilyMembers)
      .where(and(eq(voterFamilyMembers.id, memberId), eq(voterFamilyMembers.voterId, voterId)))
      .returning();

    if (!deleted) {
      return NextResponse.json({ error: "Family member not found." }, { status: 404 });
    }

    const counts = await syncParentFamilyCounts(parent.id, parent.isDeceased);

    await recordAuditLog({
      actorName: auth.actor.name,
      actorRole: auth.actor.role,
      action: "REMOVE_FAMILY_MEMBER",
      entityType: "VOTER",
      entityId: parent.cnicNumber,
      summary: `Unlinked family member ${deleted.fullName} (${deleted.cnicNumber}) from ${parent.fullName}'s FRC tree.`,
    });

    return NextResponse.json({ ok: true, counts });
  } catch (err) {
    console.error("DELETE /api/voters/[id]/family error:", err);
    return NextResponse.json({ error: "Failed to remove family member." }, { status: 500 });
  }
}

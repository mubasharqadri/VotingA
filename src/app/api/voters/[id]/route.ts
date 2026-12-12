import { NextResponse } from "next/server";
import { and, asc, desc, eq, ilike, ne, or } from "drizzle-orm";
import { db } from "@/db";
import {
  auditLogs,
  constituencies,
  pollingStations,
  transferRequests,
  voterFamilyMembers,
  voters,
} from "@/db/schema";
import { ensureSeeded } from "@/db/ensure-seed";
import { voterUpdateSchema } from "@/lib/validators";
import { computeAgeFromDob } from "@/lib/format";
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
      return NextResponse.json({ error: "Invalid voter ID." }, { status: 400 });
    }

    const [voter] = await db.select().from(voters).where(eq(voters.id, id)).limit(1);
    if (!voter) {
      return NextResponse.json({ error: "Voter record not found." }, { status: 404 });
    }

    const [
      constituencyRows,
      stationRows,
      history,
      transfers,
      allConstituencies,
      familyMembers,
      linkedHouseholdVoters,
    ] = await Promise.all([
      db.select().from(constituencies).where(eq(constituencies.id, voter.constituencyId)).limit(1),
      voter.pollingStationId
        ? db
            .select()
            .from(pollingStations)
            .where(eq(pollingStations.id, voter.pollingStationId))
            .limit(1)
        : Promise.resolve([]),
      db
        .select()
        .from(auditLogs)
        .where(
          or(
            eq(auditLogs.entityId, voter.epicNumber),
            eq(auditLogs.entityId, voter.cnicNumber),
            ilike(auditLogs.summary, `%${voter.epicNumber}%`),
            ilike(auditLogs.summary, `%${voter.cnicNumber}%`)
          )
        )
        .orderBy(desc(auditLogs.createdAt))
        .limit(25),
      db
        .select()
        .from(transferRequests)
        .where(eq(transferRequests.voterId, voter.id))
        .orderBy(desc(transferRequests.createdAt)),
      db
        .select({ id: constituencies.id, code: constituencies.code, name: constituencies.name })
        .from(constituencies),
      db
        .select()
        .from(voterFamilyMembers)
        .where(eq(voterFamilyMembers.voterId, voter.id))
        .orderBy(asc(voterFamilyMembers.id)),
      db
        .select({
          id: voters.id,
          fullName: voters.fullName,
          cnicNumber: voters.cnicNumber,
          epicNumber: voters.epicNumber,
          age: voters.age,
          gender: voters.gender,
          status: voters.status,
          constituencyId: voters.constituencyId,
          photoUrl: voters.photoUrl,
        })
        .from(voters)
        .where(
          and(
            ne(voters.id, voter.id),
            or(
              eq(voters.cnicFamilyNumber, voter.cnicFamilyNumber),
              eq(voters.householdCode, voter.householdCode)
            )
          )
        )
        .limit(15),
    ]);

    const cMap = new Map(allConstituencies.map((c) => [c.id, c]));
    const constituency = constituencyRows[0] ?? null;
    const station = stationRows[0] ?? null;

    return NextResponse.json({
      voter: {
        ...voter,
        faceMatchScore: voter.faceMatchScore ? Number(voter.faceMatchScore) : null,
        thumbMatchScore: voter.thumbMatchScore ? Number(voter.thumbMatchScore) : null,
        constituencyCode: constituency?.code ?? "—",
        constituencyName: constituency?.name ?? "—",
        stateOrRegion: constituency?.stateOrRegion ?? "—",
        constituencyTier: constituency?.tier ?? "PARLIAMENTARY",
        returningOfficer: constituency?.returningOfficer ?? "—",
        stationCode: station?.stationCode ?? null,
        stationName: station?.name ?? null,
        wardNumber: station?.wardNumber ?? null,
        stationAddress: station?.address ?? null,
        stationAccessible: station?.accessible ?? false,
      },
      familyMembers,
      linkedHouseholdVoters: linkedHouseholdVoters.map((hv) => ({
        ...hv,
        constituencyCode: cMap.get(hv.constituencyId)?.code ?? "—",
      })),
      auditLogs: history,
      transfers: transfers.map((t) => ({
        ...t,
        fromCode: cMap.get(t.fromConstituencyId)?.code ?? "—",
        fromName: cMap.get(t.fromConstituencyId)?.name ?? "—",
        toCode: cMap.get(t.toConstituencyId)?.code ?? "—",
        toName: cMap.get(t.toConstituencyId)?.name ?? "—",
      })),
    });
  } catch (err) {
    console.error("GET /api/voters/[id] error:", err);
    return NextResponse.json({ error: "Failed to fetch voter dossier." }, { status: 500 });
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
      return NextResponse.json({ error: "Invalid voter ID." }, { status: 400 });
    }

    const [existing] = await db.select().from(voters).where(eq(voters.id, id)).limit(1);
    if (!existing) {
      return NextResponse.json({ error: "Voter record not found." }, { status: 404 });
    }

    const body = await request.json();
    const parsed = voterUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid update payload." },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const updates: Record<string, unknown> = { updatedAt: new Date() };

    if (data.cnicNumber !== undefined && data.cnicNumber !== existing.cnicNumber) {
      const dup = await db
        .select({ id: voters.id })
        .from(voters)
        .where(and(eq(voters.cnicNumber, data.cnicNumber), ne(voters.id, id)))
        .limit(1);
      if (dup.length > 0) {
        return NextResponse.json(
          { error: `CNIC ${data.cnicNumber} belongs to another registered voter.` },
          { status: 409 }
        );
      }
      updates.cnicNumber = data.cnicNumber;
      updates.nationalIdLast4 = data.cnicNumber.replace(/\D/g, "").slice(-4);
      // Reset NADRA flag if CNIC edited without explicit new verification
      if (data.nadraVerified === undefined) {
        updates.nadraVerified = false;
        updates.nadraStatus = "PENDING";
      }
    }

    if (data.dateOfBirth !== undefined) {
      const age = computeAgeFromDob(data.dateOfBirth);
      if (age < 18) {
        return NextResponse.json(
          { error: "Elector must be at least 18 years old." },
          { status: 400 }
        );
      }
      updates.dateOfBirth = data.dateOfBirth;
      updates.age = age;
    }

    const targetConstituencyId = data.constituencyId ?? existing.constituencyId;
    if (data.constituencyId !== undefined && data.constituencyId !== existing.constituencyId) {
      const [prevConst] = await db
        .select({ code: constituencies.code, name: constituencies.name })
        .from(constituencies)
        .where(eq(constituencies.id, existing.constituencyId))
        .limit(1);
      updates.constituencyId = data.constituencyId;
      updates.previousConstituencyCode = prevConst?.code ?? null;
      updates.previousConstituencyName = prevConst?.name ?? null;
      updates.transferredAt = new Date();
      if (data.status === undefined) {
        updates.status = "TRANSFERRED";
      }
    }

    if (data.pollingStationId !== undefined) {
      if (data.pollingStationId === null) {
        updates.pollingStationId = null;
      } else {
        const [st] = await db
          .select({ id: pollingStations.id })
          .from(pollingStations)
          .where(
            and(
              eq(pollingStations.id, data.pollingStationId),
              eq(pollingStations.constituencyId, targetConstituencyId)
            )
          )
          .limit(1);
        if (!st) {
          return NextResponse.json(
            { error: "Polling station does not match assigned constituency." },
            { status: 400 }
          );
        }
        updates.pollingStationId = data.pollingStationId;
      }
    } else if (data.constituencyId !== undefined && data.constituencyId !== existing.constituencyId) {
      const [fallback] = await db
        .select({ id: pollingStations.id })
        .from(pollingStations)
        .where(eq(pollingStations.constituencyId, data.constituencyId))
        .limit(1);
      updates.pollingStationId = fallback?.id ?? null;
    }

    const copyIfDefined = <K extends keyof typeof data>(key: K) => {
      if (data[key] !== undefined) updates[key] = data[key];
    };

    copyIfDefined("epicNumber");
    copyIfDefined("cnicIssueDate");
    copyIfDefined("cnicExpiryDate");
    copyIfDefined("cnicIsLifetime");
    copyIfDefined("cnicFamilyNumber");
    copyIfDefined("nadraVerified");
    copyIfDefined("nadraStatus");
    copyIfDefined("nadraTrackingId");
    copyIfDefined("nadraRemarks");
    copyIfDefined("photoUrl");
    copyIfDefined("fullName");
    copyIfDefined("guardianName");
    copyIfDefined("gender");
    copyIfDefined("phone");
    if (data.email !== undefined) updates.email = data.email || null;
    copyIfDefined("houseNumber");
    copyIfDefined("streetNumber");
    copyIfDefined("sectorOrBlock");
    copyIfDefined("permanentAddress");
    copyIfDefined("currentHouseNumber");
    copyIfDefined("currentStreetNumber");
    copyIfDefined("currentAddress");
    copyIfDefined("postalCode");
    copyIfDefined("householdCode");
    copyIfDefined("nationalIdLast4");
    copyIfDefined("ntnNumber");
    copyIfDefined("isTaxFiler");
    copyIfDefined("educationLevel");
    copyIfDefined("educationDetail");
    copyIfDefined("occupation");
    copyIfDefined("businessName");
    copyIfDefined("memberFromDate");
    copyIfDefined("familyMembersCount");
    copyIfDefined("voterMembersCount");
    copyIfDefined("hasDisability");
    copyIfDefined("disabilityType");
    copyIfDefined("disabilityCertificateNo");
    copyIfDefined("disabilityNotes");
    copyIfDefined("residencyStatus");
    copyIfDefined("abroadCountry");
    copyIfDefined("abroadCity");
    copyIfDefined("isDeceased");
    copyIfDefined("dateOfDeath");
    copyIfDefined("deathCertificateNo");
    copyIfDefined("status");
    copyIfDefined("voterCategory");
    copyIfDefined("partNumber");
    copyIfDefined("verificationNotes");
    copyIfDefined("votedLastCycle");

    if (data.cnicIsLifetime) {
      updates.cnicExpiryDate = "2099-12-31";
    }
    if (data.residencyStatus === "IN_PAKISTAN") {
      updates.abroadCountry = null;
      updates.abroadCity = null;
    }
    if (data.hasDisability === false) {
      updates.disabilityType = "NONE";
      updates.disabilityCertificateNo = null;
      updates.disabilityNotes = null;
    }

    // Keep deceased flag & status synchronized
    if (data.isDeceased === true || data.status === "DECEASED") {
      updates.isDeceased = true;
      updates.status = "DECEASED";
      if (!data.dateOfDeath && !existing.dateOfDeath) {
        updates.dateOfDeath = new Date().toISOString().slice(0, 10);
      }
    } else if (data.isDeceased === false && existing.isDeceased) {
      updates.isDeceased = false;
      updates.dateOfDeath = null;
      updates.deathCertificateNo = null;
      if (!data.status) {
        updates.status = "PENDING";
      }
    }

    // Keep combined display address fresh
    if (
      data.houseNumber !== undefined ||
      data.streetNumber !== undefined ||
      data.currentHouseNumber !== undefined ||
      data.currentStreetNumber !== undefined ||
      data.currentAddress !== undefined
    ) {
      const h = String(
        data.currentHouseNumber ?? data.houseNumber ?? existing.currentHouseNumber ?? existing.houseNumber
      );
      const st = String(
        data.currentStreetNumber ?? data.streetNumber ?? existing.currentStreetNumber ?? existing.streetNumber
      );
      const cur = String(data.currentAddress ?? existing.currentAddress);
      updates.address = cur.includes(h) ? cur : `H# ${h}, ${st}, ${cur}`;
    } else if (data.address !== undefined) {
      updates.address = data.address;
    }

    const [updated] = await db.update(voters).set(updates).where(eq(voters.id, id)).returning();

    let action = "UPDATE_VOTER";
    if (updated.isDeceased && !existing.isDeceased) action = "MARK_DECEASED";
    else if (updated.status === "VERIFIED" && existing.status !== "VERIFIED") action = "VERIFY_VOTER";
    else if (updated.status === "FLAGGED" && existing.status !== "FLAGGED") action = "FLAG_VOTER";
    else if (updated.constituencyId !== existing.constituencyId) action = "TRANSFER_DIRECT";

    await recordAuditLog({
      actorName: auth.actor.name,
      actorRole: auth.actor.role,
      action,
      entityType: "VOTER",
      entityId: updated.cnicNumber,
      summary:
        action === "MARK_DECEASED"
          ? `Recorded vital status DECEASED (Died) for ${updated.fullName} (CNIC ${updated.cnicNumber}, DOD: ${updated.dateOfDeath ?? "N/A"}).`
          : `Updated voter ${updated.fullName} (CNIC ${updated.cnicNumber}) — Status: ${updated.status}.`,
      metadata: {
        epicNumber: updated.epicNumber,
        previousStatus: existing.status,
        newStatus: updated.status,
        fieldsChanged: Object.keys(data),
      },
    });

    return NextResponse.json({
      voter: {
        ...updated,
        faceMatchScore: updated.faceMatchScore ? Number(updated.faceMatchScore) : null,
        thumbMatchScore: updated.thumbMatchScore ? Number(updated.thumbMatchScore) : null,
      },
    });
  } catch (err) {
    console.error("PATCH /api/voters/[id] error:", err);
    return NextResponse.json({ error: "Failed to update voter record." }, { status: 500 });
  }
}

export async function DELETE(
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

    const [deleted] = await db.delete(voters).where(eq(voters.id, id)).returning();
    if (!deleted) {
      return NextResponse.json({ error: "Voter record not found." }, { status: 404 });
    }

    await recordAuditLog({
      actorName: auth.actor.name,
      actorRole: auth.actor.role,
      action: "DELETE_VOTER",
      entityType: "VOTER",
      entityId: deleted.cnicNumber,
      summary: `Removed voter record ${deleted.fullName} (CNIC ${deleted.cnicNumber} / ${deleted.epicNumber}) from active roll.`,
      metadata: { previousConstituencyId: deleted.constituencyId },
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("DELETE /api/voters/[id] error:", err);
    return NextResponse.json({ error: "Failed to delete voter record." }, { status: 500 });
  }
}

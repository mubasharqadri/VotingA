import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { pollingStations } from "@/db/schema";
import { ensureSeeded } from "@/db/ensure-seed";
import { pollingStationUpdateSchema } from "@/lib/validators";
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
      return NextResponse.json({ error: "Invalid station ID." }, { status: 400 });
    }

    const body = await request.json();
    const parsed = pollingStationUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid station update." },
        { status: 400 }
      );
    }

    const [updated] = await db
      .update(pollingStations)
      .set(parsed.data)
      .where(eq(pollingStations.id, id))
      .returning();

    if (!updated) {
      return NextResponse.json({ error: "Polling station not found." }, { status: 404 });
    }

    await recordAuditLog({
      actorName: auth.actor.name,
      actorRole: auth.actor.role,
      action: "UPDATE_STATION",
      entityType: "POLLING_STATION",
      entityId: updated.stationCode,
      summary: `Updated polling station ${updated.stationCode} (${updated.name}) — Status: ${updated.status}.`,
    });

    return NextResponse.json({ station: updated });
  } catch (err) {
    console.error("PATCH /api/polling-stations/[id] error:", err);
    return NextResponse.json({ error: "Failed to update polling station." }, { status: 500 });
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
      return NextResponse.json({ error: "Invalid station ID." }, { status: 400 });
    }

    const [deleted] = await db
      .delete(pollingStations)
      .where(eq(pollingStations.id, id))
      .returning();

    if (!deleted) {
      return NextResponse.json({ error: "Polling station not found." }, { status: 404 });
    }

    await recordAuditLog({
      actorName: auth.actor.name,
      actorRole: auth.actor.role,
      action: "DELETE_STATION",
      entityType: "POLLING_STATION",
      entityId: deleted.stationCode,
      summary: `Decommissioned polling station ${deleted.stationCode} (${deleted.name}).`,
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("DELETE /api/polling-stations/[id] error:", err);
    return NextResponse.json({ error: "Failed to delete polling station." }, { status: 500 });
  }
}

import { NextResponse } from "next/server";
import { clearSessionCookie, getSessionActor } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";

export const dynamic = "force-dynamic";

export async function POST() {
  const actor = await getSessionActor();
  if (actor) {
    await recordAuditLog({
      actorName: actor.name,
      actorRole: actor.role,
      action: "LOGOUT",
      entityType: "SESSION",
      entityId: actor.badgeCode,
      summary: `Officer ${actor.name} ended active portal session.`,
    });
  }
  const res = NextResponse.json({ ok: true });
  clearSessionCookie(res);
  return res;
}

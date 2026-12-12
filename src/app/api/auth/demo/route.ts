import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { ensureSeeded } from "@/db/ensure-seed";
import { attachSessionCookie, OfficerRole, signSessionToken } from "@/lib/auth";
import { demoSwitchSchema } from "@/lib/validators";
import { recordAuditLog } from "@/lib/audit";

export const dynamic = "force-dynamic";

const ROLE_EMAILS: Record<OfficerRole, string> = {
  CHIEF_ADMIN: "admin@civitasroll.gov",
  DISTRICT_OFFICER: "officer@civitasroll.gov",
  AUDITOR: "auditor@civitasroll.gov",
};

export async function POST(request: Request) {
  try {
    await ensureSeeded();
    const body = await request.json();
    const parsed = demoSwitchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid officer role selection." }, { status: 400 });
    }

    const email = ROLE_EMAILS[parsed.data.role];
    const [user] = await db.select().from(users).where(eq(users.email, email)).limit(1);
    if (!user) {
      return NextResponse.json({ error: "Demo officer account not found." }, { status: 404 });
    }

    const role = user.role as OfficerRole;
    const token = await signSessionToken({
      id: user.id,
      name: user.name,
      email: user.email,
      role,
      department: user.department,
      badgeCode: user.badgeCode,
      avatarUrl: user.avatarUrl,
    });

    await recordAuditLog({
      actorName: user.name,
      actorRole: role,
      action: "LOGIN",
      entityType: "SESSION",
      entityId: user.badgeCode,
      summary: `Switched authenticated session to ${user.name} (${role}).`,
    });

    const res = NextResponse.json({
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role,
        department: user.department,
        badgeCode: user.badgeCode,
        avatarUrl: user.avatarUrl,
        isAuthenticated: true,
        isPreviewSession: false,
      },
    });
    attachSessionCookie(res, token);
    return res;
  } catch (err) {
    console.error("Demo switch error:", err);
    return NextResponse.json({ error: "Failed to switch officer role." }, { status: 500 });
  }
}

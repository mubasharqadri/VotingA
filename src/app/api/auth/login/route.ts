import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { ensureSeeded } from "@/db/ensure-seed";
import { attachSessionCookie, OfficerRole, signSessionToken } from "@/lib/auth";
import { loginSchema } from "@/lib/validators";
import { recordAuditLog } from "@/lib/audit";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    await ensureSeeded();
    const body = await request.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid login payload" },
        { status: 400 }
      );
    }

    const email = parsed.data.email.toLowerCase();
    const [user] = await db.select().from(users).where(eq(users.email, email)).limit(1);
    if (!user) {
      return NextResponse.json({ error: "Invalid official email or password." }, { status: 401 });
    }

    const valid = await bcrypt.compare(parsed.data.password, user.passwordHash);
    if (!valid) {
      return NextResponse.json({ error: "Invalid official email or password." }, { status: 401 });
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
      summary: `Officer ${user.name} (${user.badgeCode}) signed in with ${role} clearance.`,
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
    console.error("Login error:", err);
    return NextResponse.json({ error: "Authentication service error." }, { status: 500 });
  }
}

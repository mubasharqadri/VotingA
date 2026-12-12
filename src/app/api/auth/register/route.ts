import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import { ensureSeeded } from "@/db/ensure-seed";
import { attachSessionCookie, OfficerRole, signSessionToken } from "@/lib/auth";
import { registerSchema } from "@/lib/validators";
import { recordAuditLog } from "@/lib/audit";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    await ensureSeeded();
    const body = await request.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid registration details" },
        { status: 400 }
      );
    }

    const email = parsed.data.email.toLowerCase();
    const existing = await db.select({ id: users.id }).from(users).where(eq(users.email, email));
    if (existing.length > 0) {
      return NextResponse.json(
        { error: "An officer account with this email already exists." },
        { status: 409 }
      );
    }

    const passwordHash = await bcrypt.hash(parsed.data.password, 10);
    const prefix =
      parsed.data.role === "CHIEF_ADMIN"
        ? "CEO"
        : parsed.data.role === "AUDITOR"
        ? "AUD"
        : "DRO";
    const badgeCode = `${prefix}-${Math.floor(300 + Math.random() * 699)}`;

    const [created] = await db
      .insert(users)
      .values({
        name: parsed.data.name,
        email,
        passwordHash,
        role: parsed.data.role,
        department: parsed.data.department,
        badgeCode,
      })
      .returning();

    const role = created.role as OfficerRole;
    const token = await signSessionToken({
      id: created.id,
      name: created.name,
      email: created.email,
      role,
      department: created.department,
      badgeCode: created.badgeCode,
      avatarUrl: created.avatarUrl,
    });

    await recordAuditLog({
      actorName: created.name,
      actorRole: role,
      action: "CREATE_OFFICER",
      entityType: "SESSION",
      entityId: created.badgeCode,
      summary: `Provisioned new officer credential for ${created.name} in ${created.department}.`,
    });

    const res = NextResponse.json(
      {
        user: {
          id: created.id,
          name: created.name,
          email: created.email,
          role,
          department: created.department,
          badgeCode: created.badgeCode,
          avatarUrl: created.avatarUrl,
          isAuthenticated: true,
          isPreviewSession: false,
        },
      },
      { status: 201 }
    );
    attachSessionCookie(res, token);
    return res;
  } catch (err) {
    console.error("Register error:", err);
    return NextResponse.json({ error: "Unable to create officer account." }, { status: 500 });
  }
}

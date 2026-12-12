import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";

export type OfficerRole = "CHIEF_ADMIN" | "DISTRICT_OFFICER" | "AUDITOR";

export interface SessionActor {
  id: number;
  name: string;
  email: string;
  role: OfficerRole;
  department: string;
  badgeCode: string;
  avatarUrl: string | null;
  isAuthenticated: boolean;
  isPreviewSession: boolean;
}

const SESSION_COOKIE = "civitas_session";
const SIGNED_OUT_COOKIE = "civitas_signed_out";

function getSecretKey(): Uint8Array {
  const raw =
    process.env.AUTH_SECRET ||
    process.env.JWT_SECRET ||
    "civitasroll-national-electoral-secret-2026-dev-key";
  return new TextEncoder().encode(raw);
}

export async function signSessionToken(payload: {
  id: number;
  name: string;
  email: string;
  role: OfficerRole;
  department: string;
  badgeCode: string;
  avatarUrl?: string | null;
}): Promise<string> {
  return new SignJWT({
    id: payload.id,
    name: payload.name,
    email: payload.email,
    role: payload.role,
    department: payload.department,
    badgeCode: payload.badgeCode,
    avatarUrl: payload.avatarUrl ?? null,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(getSecretKey());
}

export async function verifySessionToken(token: string): Promise<SessionActor | null> {
  try {
    const { payload } = await jwtVerify(token, getSecretKey());
    if (
      typeof payload.id !== "number" ||
      typeof payload.email !== "string" ||
      typeof payload.name !== "string" ||
      typeof payload.role !== "string"
    ) {
      return null;
    }
    const role = payload.role as OfficerRole;
    if (!["CHIEF_ADMIN", "DISTRICT_OFFICER", "AUDITOR"].includes(role)) {
      return null;
    }
    return {
      id: payload.id,
      name: payload.name,
      email: payload.email,
      role,
      department: typeof payload.department === "string" ? payload.department : "Electoral Commission",
      badgeCode: typeof payload.badgeCode === "string" ? payload.badgeCode : "CEO-001",
      avatarUrl: typeof payload.avatarUrl === "string" ? payload.avatarUrl : null,
      isAuthenticated: true,
      isPreviewSession: false,
    };
  } catch {
    return null;
  }
}

export function attachSessionCookie(res: NextResponse, token: string): void {
  res.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production" && process.env.FORCE_HTTPS === "true",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
  res.cookies.set(SIGNED_OUT_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
    expires: new Date(0),
  });
}

export function clearSessionCookie(res: NextResponse): void {
  res.cookies.set(SESSION_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
    expires: new Date(0),
  });
  res.cookies.set(SIGNED_OUT_COOKIE, "1", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24,
  });
}

const DEFAULT_PREVIEW_ACTOR: SessionActor = {
  id: 1,
  name: "Eleanor Vance",
  email: "admin@civitasroll.gov",
  role: "CHIEF_ADMIN",
  department: "Office of the Chief Electoral Officer",
  badgeCode: "CEO-001",
  avatarUrl: "/images/officer-avatar.png",
  isAuthenticated: true,
  isPreviewSession: true,
};

export async function getSessionActor(): Promise<SessionActor | null> {
  const cookieStore = await cookies();
  const signedOut = cookieStore.get(SIGNED_OUT_COOKIE)?.value;
  if (signedOut === "1") {
    return null;
  }
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (token) {
    const verified = await verifySessionToken(token);
    if (verified) return verified;
  }
  return DEFAULT_PREVIEW_ACTOR;
}

export async function requireWriteAccess(
  requiredRoles: OfficerRole[] = ["CHIEF_ADMIN", "DISTRICT_OFFICER"]
): Promise<{ actor: SessionActor } | { error: NextResponse }> {
  const actor = await getSessionActor();
  if (!actor) {
    return {
      error: NextResponse.json(
        { error: "Officer authentication required. Please sign in to modify electoral records." },
        { status: 401 }
      ),
    };
  }
  if (!requiredRoles.includes(actor.role)) {
    return {
      error: NextResponse.json(
        {
          error:
            actor.role === "AUDITOR"
              ? "Read-only RBAC restriction: Compliance Auditors cannot modify electoral roll records."
              : "Insufficient privilege: Chief Electoral Officer clearance required for this action.",
        },
        { status: 403 }
      ),
    };
  }
  return { actor };
}

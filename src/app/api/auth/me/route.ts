import { NextResponse } from "next/server";
import { getSessionActor } from "@/lib/auth";
import { ensureSeeded } from "@/db/ensure-seed";

export const dynamic = "force-dynamic";

export async function GET() {
  await ensureSeeded();
  const actor = await getSessionActor();
  return NextResponse.json({
    user: actor,
    authenticated: Boolean(actor),
  });
}

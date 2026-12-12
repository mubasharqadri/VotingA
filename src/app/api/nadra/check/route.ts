import { NextResponse } from "next/server";
import { nadraCheckSchema } from "@/lib/validators";
import { verifyCnicWithNadra } from "@/lib/nadra";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = nadraCheckSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid CNIC verification input." },
        { status: 400 }
      );
    }

    const result = await verifyCnicWithNadra({
      cnicNumber: parsed.data.cnicNumber,
      fullName: parsed.data.fullName,
      dateOfBirth: parsed.data.dateOfBirth,
      gender: parsed.data.gender,
      cnicIssueDate: parsed.data.cnicIssueDate ?? undefined,
      cnicExpiryDate: parsed.data.cnicExpiryDate ?? undefined,
      cnicIsLifetime: parsed.data.cnicIsLifetime,
      isDeceased: parsed.data.isDeceased,
    });

    return NextResponse.json({ result });
  } catch (err) {
    console.error("POST /api/nadra/check error:", err);
    return NextResponse.json({ error: "NADRA pre-check error." }, { status: 500 });
  }
}

import { NextRequest, NextResponse } from "next/server";
import { asc } from "drizzle-orm";
import { db } from "@/db";
import { constituencies } from "@/db/schema";
import { ensureSeeded } from "@/db/ensure-seed";
import { generateImportTemplateExcel } from "@/lib/excel-generator";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    await ensureSeeded();
    const raw = (new URL(request.url).searchParams.get("entity") ?? "voters").toLowerCase();
    const entity =
      raw === "constituencies" ||
      raw === "polling-stations" ||
      raw === "family-members" ||
      raw === "transfers"
        ? raw
        : "voters";

    const constRows = await db
      .select({
        code: constituencies.code,
        name: constituencies.name,
        region: constituencies.stateOrRegion,
      })
      .from(constituencies)
      .orderBy(asc(constituencies.code));

    const xlsxBytes = await generateImportTemplateExcel(entity, constRows);
    return new NextResponse(Buffer.from(xlsxBytes), {
      status: 200,
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="civitasroll-${entity}-import-template.xlsx"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    console.error("GET /api/excel/template error:", err);
    return NextResponse.json({ error: "Failed to generate Excel template." }, { status: 500 });
  }
}

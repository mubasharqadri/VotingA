import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { asc, eq, ilike, or } from "drizzle-orm";
import { db } from "@/db";
import {
  constituencies,
  pollingStations,
  voterFamilyMembers,
  voters,
} from "@/db/schema";
import { ensureSeeded } from "@/db/ensure-seed";
import { getSessionActor } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";
import { ROLE_LABELS, maskCnic, maskPhone } from "@/lib/format";
import { formatOfficialPrintTime } from "@/lib/reports";
import { generateVoterCardPdf } from "@/lib/pdf-generator";
import { generateVoterCardExcel } from "@/lib/excel-generator";
import type { ReportOrientation } from "@/lib/report-catalog";

export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await ensureSeeded();
    const { id: rawKey } = await context.params;
    const { searchParams } = new URL(request.url);
    const orientation: ReportOrientation =
      searchParams.get("orientation") === "landscape" ? "landscape" : "portrait";
    const format = searchParams.get("format") === "xlsx" ? "xlsx" : "pdf";
    const inline = searchParams.get("inline") === "1";
    const masked = searchParams.get("masked") === "1";

    const numericId = Number(rawKey);
    const [voter] =
      Number.isInteger(numericId) && numericId > 0
        ? await db.select().from(voters).where(eq(voters.id, numericId)).limit(1)
        : await db
            .select()
            .from(voters)
            .where(
              or(
                ilike(voters.epicNumber, rawKey.trim()),
                ilike(voters.cnicNumber, rawKey.trim())
              )
            )
            .limit(1);

    if (!voter) {
      return NextResponse.json({ error: "Voter record not found." }, { status: 404 });
    }

    const [[constituency], stationRows, familyRows] = await Promise.all([
      db.select().from(constituencies).where(eq(constituencies.id, voter.constituencyId)).limit(1),
      voter.pollingStationId
        ? db
            .select()
            .from(pollingStations)
            .where(eq(pollingStations.id, voter.pollingStationId))
            .limit(1)
        : Promise.resolve([]),
      masked
        ? Promise.resolve([])
        : db
            .select()
            .from(voterFamilyMembers)
            .where(eq(voterFamilyMembers.voterId, voter.id))
            .orderBy(asc(voterFamilyMembers.id)),
    ]);

    const actor = await getSessionActor();
    const printedAt = formatOfficialPrintTime(new Date());
    const printedBy = masked
      ? "Citizen Self-Service Portal (8300)"
      : actor?.name ?? "Public Portal User";
    const printedByBadge = masked ? "8300-WEB" : actor?.badgeCode ?? "PUBLIC";
    const printedByRole = masked
      ? "Masked Public Copy"
      : actor
      ? (ROLE_LABELS[actor.role] ?? actor.role)
      : "Public";

    const displayCnic = masked ? maskCnic(voter.cnicNumber) : voter.cnicNumber;
    const displayPhone = masked ? maskPhone(voter.phone) : voter.phone;
    const digest = crypto
      .createHash("sha256")
      .update(`${voter.cnicNumber}|${voter.epicNumber}|${printedAt}`)
      .digest("hex")
      .slice(0, 16)
      .toUpperCase();

    if (format === "xlsx") {
      const xlsxBytes = await generateVoterCardExcel({
        voter,
        constituency: constituency ?? null,
        station: stationRows[0] ?? null,
        familyMembers: familyRows,
        printedBy: `${printedBy} (${printedByBadge} · ${printedByRole})`,
        printedAt,
        orientation,
        privacyMasked: masked,
        displayCnic,
        displayPhone,
        digest,
      });
      await recordAuditLog({
        actorName: printedBy,
        actorRole: actor?.role ?? "AUDITOR",
        action: "VOTER_SLIP_EXCEL",
        entityType: "REPORT",
        entityId: masked ? voter.epicNumber : voter.cnicNumber,
        summary: `Exported A4 ${orientation.toUpperCase()} e-CNIC Excel dossier for ${voter.fullName} (${masked ? "privacy masked" : "officer copy"}).`,
        metadata: { orientation, masked, digest },
      });
      const xlsxName = `civitasroll-ecnic-${voter.epicNumber.toLowerCase()}-a4-${orientation}.xlsx`;
      return new NextResponse(Buffer.from(xlsxBytes), {
        status: 200,
        headers: {
          "Content-Type":
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          "Content-Disposition": `attachment; filename="${xlsxName}"`,
          "Cache-Control": "no-store",
        },
      });
    }

    const pdfBytes = await generateVoterCardPdf({
      voter,
      constituency: constituency ?? null,
      station: stationRows[0] ?? null,
      familyMembers: familyRows,
      printedBy,
      printedByBadge,
      printedByRole,
      printedAt,
      orientation,
      privacyMasked: masked,
      displayCnic,
      displayPhone,
      digest,
    });

    await recordAuditLog({
      actorName: printedBy,
      actorRole: actor?.role ?? "AUDITOR",
      action: "VOTER_SLIP_PDF",
      entityType: "REPORT",
      entityId: masked ? voter.epicNumber : voter.cnicNumber,
      summary: `Generated official A4 ${orientation.toUpperCase()} e-CNIC PDF slip for ${voter.fullName} (${masked ? "privacy masked" : "officer dossier"}).`,
      metadata: { orientation, masked, digest },
    });

    const fileName = `civitasroll-ecnic-${voter.epicNumber.toLowerCase()}-a4-${orientation}.pdf`;
    return new NextResponse(Buffer.from(pdfBytes), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `${inline ? "inline" : "attachment"}; filename="${fileName}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    console.error("GET /api/reports/voter-card/[id] error:", err);
    return NextResponse.json({ error: "Failed to generate voter slip PDF." }, { status: 500 });
  }
}

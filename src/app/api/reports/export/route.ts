import { NextRequest, NextResponse } from "next/server";
import { and, asc, eq, ilike, inArray, or } from "drizzle-orm";
import { db } from "@/db";
import { constituencies, pollingStations, voters } from "@/db/schema";
import { getSessionActor } from "@/lib/auth";
import { recordAuditLog } from "@/lib/audit";
import {
  ReportFormat,
  ReportOrientation,
  ReportSlug,
  getReportCatalogItem,
} from "@/lib/report-catalog";
import { ReportFilterParams, buildReportDataset } from "@/lib/reports";
import { generateReportPdf } from "@/lib/pdf-generator";
import { generateReportExcel } from "@/lib/excel-generator";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const slug = (searchParams.get("report") ?? "voters-roll") as ReportSlug;
    const meta = getReportCatalogItem(slug);
    if (!meta) {
      return NextResponse.json(
        { error: `Unknown report "${slug}".` },
        { status: 400 }
      );
    }

    const rawFormat = (searchParams.get("format") ?? "json").toLowerCase();
    const format: ReportFormat =
      rawFormat === "pdf" || rawFormat === "xlsx" ? rawFormat : "json";

    const rawOrient = (searchParams.get("orientation") ?? "").toLowerCase();
    const orientation: ReportOrientation =
      rawOrient === "portrait" || rawOrient === "landscape"
        ? rawOrient
        : meta.defaultOrientation;

    const inline = searchParams.get("inline") === "1";

    const filters: ReportFilterParams = {
      orientation,
      constituencyId: searchParams.get("constituencyId") ?? undefined,
      region: searchParams.get("region") ?? undefined,
      status: searchParams.get("status") ?? undefined,
      nadraStatus: searchParams.get("nadraStatus") ?? undefined,
      residencyStatus: searchParams.get("residencyStatus") ?? undefined,
      hasDisability: searchParams.get("hasDisability") ?? undefined,
      transferStatus: searchParams.get("transferStatus") ?? undefined,
      stationStatus: searchParams.get("stationStatus") ?? undefined,
      accessible: searchParams.get("accessible") ?? undefined,
      entityType: searchParams.get("entityType") ?? undefined,
      search: searchParams.get("search") ?? undefined,
      ids: searchParams.get("ids") ?? undefined,
    };

    const actor = await getSessionActor();
    const dataset = await buildReportDataset(slug, filters, actor);

    if (format === "json") {
      return NextResponse.json({ report: dataset });
    }

    const dateStamp = new Date().toISOString().slice(0, 10);
    const baseName = `civitasroll-${slug}-a4-${orientation}-${dateStamp}`;

    if (format === "pdf") {
      const pdfBytes = generateReportPdf(dataset);
      await recordAuditLog({
        actorName: dataset.printedBy,
        actorRole: actor?.role ?? "AUDITOR",
        action: "REPORT_PDF",
        entityType: "REPORT",
        entityId: dataset.code,
        summary: `Generated A4 ${orientation.toUpperCase()} PDF report "${dataset.title}" (${dataset.recordCount} rows · Digest ${dataset.verificationDigest}).`,
        metadata: {
          slug,
          orientation,
          recordCount: dataset.recordCount,
          digest: dataset.verificationDigest,
          filters: dataset.filterSummary,
        },
      });

      return new NextResponse(Buffer.from(pdfBytes), {
        status: 200,
        headers: {
          "Content-Type": "application/pdf",
          "Content-Disposition": `${inline ? "inline" : "attachment"}; filename="${baseName}.pdf"`,
          "Cache-Control": "no-store",
        },
      });
    }

    // format === "xlsx"
    let extraFullVotersSheet;
    if (slug === "voters-roll") {
      const conds: Array<unknown> = [];
      if (filters.ids?.trim()) {
        const ids = filters.ids
          .split(",")
          .map((n) => Number(n.trim()))
          .filter((n) => Number.isInteger(n) && n > 0);
        if (ids.length > 0) conds.push(inArray(voters.id, ids));
      }
      if (filters.constituencyId && filters.constituencyId !== "ALL") {
        const cid = Number(filters.constituencyId);
        if (Number.isInteger(cid) && cid > 0) conds.push(eq(voters.constituencyId, cid));
      }
      if (filters.status && filters.status !== "ALL") conds.push(eq(voters.status, filters.status));
      if (filters.nadraStatus && filters.nadraStatus !== "ALL")
        conds.push(eq(voters.nadraStatus, filters.nadraStatus));
      if (filters.residencyStatus && filters.residencyStatus !== "ALL")
        conds.push(eq(voters.residencyStatus, filters.residencyStatus));
      if (filters.hasDisability === "true") conds.push(eq(voters.hasDisability, true));
      if (filters.search?.trim()) {
        const p = `%${filters.search.trim()}%`;
        conds.push(
          or(
            ilike(voters.fullName, p),
            ilike(voters.cnicNumber, p),
            ilike(voters.epicNumber, p),
            ilike(voters.phone, p),
            ilike(voters.businessName, p),
            ilike(voters.address, p)
          )
        );
      }
      const [fullRows, allC, allS] = await Promise.all([
        db
          .select()
          .from(voters)
          .where(conds.length > 0 ? and(...(conds as Parameters<typeof and>)) : undefined)
          .orderBy(asc(voters.constituencyId), asc(voters.serialNumber)),
        db.select().from(constituencies),
        db.select().from(pollingStations),
      ]);
      extraFullVotersSheet = {
        voters: fullRows,
        constMap: new Map(allC.map((c) => [c.id, c])),
        stationMap: new Map(allS.map((s) => [s.id, s])),
      };
    }

    const xlsxBytes = await generateReportExcel(dataset, extraFullVotersSheet);
    await recordAuditLog({
      actorName: dataset.printedBy,
      actorRole: actor?.role ?? "AUDITOR",
      action: "REPORT_EXCEL",
      entityType: "REPORT",
      entityId: dataset.code,
      summary: `Exported A4 ${orientation.toUpperCase()} Excel (.xlsx) report "${dataset.title}" (${dataset.recordCount} rows · Digest ${dataset.verificationDigest}).`,
      metadata: {
        slug,
        orientation,
        recordCount: dataset.recordCount,
        digest: dataset.verificationDigest,
      },
    });

    return new NextResponse(Buffer.from(xlsxBytes), {
      status: 200,
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${baseName}.xlsx"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    console.error("GET /api/reports/export error:", err);
    return NextResponse.json(
      { error: "Failed to generate official report." },
      { status: 500 }
    );
  }
}

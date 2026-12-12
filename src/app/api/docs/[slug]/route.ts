import crypto from "crypto";
import fs from "fs/promises";
import path from "path";
import { NextRequest, NextResponse } from "next/server";
import { getSessionActor } from "@/lib/auth";
import { ROLE_LABELS } from "@/lib/format";
import { formatOfficialPrintTime } from "@/lib/reports";
import { generateMarkdownDocPdf } from "@/lib/pdf-generator";
import type { ReportOrientation } from "@/lib/report-catalog";

export const dynamic = "force-dynamic";

const DOC_FILES: Record<
  string,
  { fileName: string; title: string; subtitle: string; category: string }
> = {
  installation: {
    fileName: "INSTALLATION.md",
    title: "Installation & Deployment Guide",
    subtitle: "Web / Cloud, Windows (10/11 & Server) & Linux (Ubuntu/Debian/RHEL)",
    category: "Operations",
  },
  technical: {
    fileName: "TECHNICAL_DOCUMENTATION.md",
    title: "Technical Architecture Documentation",
    subtitle: "7-Table PostgreSQL Schema, REST APIs, Reporting Engine, NADRA & Biometrics",
    category: "Engineering",
  },
  "user-guide": {
    fileName: "USER_GUIDE_OPTIONS_AND_REPORTS.md",
    title: "User Guide: All Developed Options & Reports",
    subtitle: "Complete Feature Inventory, Official A4 Reports & Excel Import/Export",
    category: "User Manual",
  },
};

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const meta = DOC_FILES[slug];
    if (!meta) {
      return NextResponse.json(
        { error: "Unknown documentation slug. Use installation, technical, or user-guide." },
        { status: 404 }
      );
    }

    const filePath = path.join(process.cwd(), "docs", meta.fileName);
    const content = await fs.readFile(filePath, "utf-8");
    const stat = await fs.stat(filePath);
    const { searchParams } = new URL(request.url);

    if (searchParams.get("format") === "pdf") {
      const orientation: ReportOrientation =
        searchParams.get("orientation") === "landscape" ? "landscape" : "portrait";
      const inline = searchParams.get("inline") === "1";
      const actor = await getSessionActor();
      const printedAt = formatOfficialPrintTime(new Date());
      const digest = crypto
        .createHash("sha256")
        .update(content)
        .digest("hex")
        .slice(0, 16)
        .toUpperCase();

      const pdfBytes = generateMarkdownDocPdf({
        title: meta.title,
        subtitle: meta.subtitle,
        filePath: `docs/${meta.fileName}`,
        markdown: content,
        printedBy: actor?.name ?? "Public Portal User",
        printedByBadge: actor?.badgeCode ?? "PUBLIC",
        printedByRole: actor ? (ROLE_LABELS[actor.role] ?? actor.role) : "Public",
        printedAt,
        orientation,
        digest,
      });

      const pdfName = meta.fileName.replace(/\.md$/i, `-a4-${orientation}.pdf`);
      return new NextResponse(Buffer.from(pdfBytes), {
        status: 200,
        headers: {
          "Content-Type": "application/pdf",
          "Content-Disposition": `${inline ? "inline" : "attachment"}; filename="${pdfName}"`,
          "Cache-Control": "no-store",
        },
      });
    }

    const download = searchParams.get("download") === "1";
    if (download) {
      return new NextResponse(content, {
        status: 200,
        headers: {
          "Content-Type": "text/markdown; charset=utf-8",
          "Content-Disposition": `attachment; filename="${meta.fileName}"`,
        },
      });
    }

    return NextResponse.json({
      slug,
      fileName: meta.fileName,
      filePath: `docs/${meta.fileName}`,
      title: meta.title,
      subtitle: meta.subtitle,
      category: meta.category,
      sizeBytes: stat.size,
      updatedAt: stat.mtime.toISOString(),
      content,
    });
  } catch (err) {
    console.error("GET /api/docs/[slug] error:", err);
    return NextResponse.json({ error: "Failed to read documentation file." }, { status: 500 });
  }
}

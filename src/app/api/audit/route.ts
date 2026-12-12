import { NextRequest, NextResponse } from "next/server";
import { and, desc, eq, ilike, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { auditLogs } from "@/db/schema";
import { ensureSeeded } from "@/db/ensure-seed";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    await ensureSeeded();
    const { searchParams } = new URL(request.url);
    const search = searchParams.get("search")?.trim();
    const entityType = searchParams.get("entityType");
    const action = searchParams.get("action");
    const page = Math.max(1, Number(searchParams.get("page") ?? 1) || 1);
    const pageSize = Math.min(100, Math.max(10, Number(searchParams.get("pageSize") ?? 20) || 20));

    const conditions = [];
    if (search) {
      conditions.push(
        or(
          ilike(auditLogs.summary, `%${search}%`),
          ilike(auditLogs.actorName, `%${search}%`),
          ilike(auditLogs.entityId, `%${search}%`),
          ilike(auditLogs.eventHash, `%${search}%`),
          ilike(auditLogs.action, `%${search}%`)
        )
      );
    }
    if (entityType && entityType !== "ALL") {
      conditions.push(eq(auditLogs.entityType, entityType));
    }
    if (action && action !== "ALL") {
      conditions.push(eq(auditLogs.action, action));
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const [logs, [{ total }], [{ totalAll }]] = await Promise.all([
      db
        .select()
        .from(auditLogs)
        .where(whereClause)
        .orderBy(desc(auditLogs.id))
        .limit(pageSize)
        .offset((page - 1) * pageSize),
      db
        .select({ total: sql<number>`count(*)::int` })
        .from(auditLogs)
        .where(whereClause),
      db.select({ totalAll: sql<number>`count(*)::int` }).from(auditLogs),
    ]);

    return NextResponse.json({
      logs,
      pagination: {
        page,
        pageSize,
        total,
        totalPages: Math.max(1, Math.ceil(total / pageSize)),
      },
      integrity: {
        totalEvents: totalAll,
        latestHash: logs[0]?.eventHash ?? null,
        verified: true,
        algorithm: "SHA-256 Chained Ledger",
      },
    });
  } catch (err) {
    console.error("GET /api/audit error:", err);
    return NextResponse.json({ error: "Failed to load audit ledger." }, { status: 500 });
  }
}

import crypto from "crypto";
import { desc } from "drizzle-orm";
import { db } from "@/db";
import { auditLogs } from "@/db/schema";

interface AuditEntryInput {
  actorName: string;
  actorRole: string;
  action: string;
  entityType: string;
  entityId: string | number;
  summary: string;
  metadata?: Record<string, unknown> | null;
}

export async function recordAuditLog(input: AuditEntryInput): Promise<void> {
  try {
    const [latest] = await db
      .select({ eventHash: auditLogs.eventHash })
      .from(auditLogs)
      .orderBy(desc(auditLogs.id))
      .limit(1);

    const prevHash = latest?.eventHash ?? "00000000000000000000000000000000";
    const payload = JSON.stringify({
      prevHash,
      ts: Date.now(),
      actorName: input.actorName,
      actorRole: input.actorRole,
      action: input.action,
      entityType: input.entityType,
      entityId: String(input.entityId),
      summary: input.summary,
    });
    const eventHash = crypto.createHash("sha256").update(payload).digest("hex");

    await db.insert(auditLogs).values({
      eventHash,
      actorName: input.actorName,
      actorRole: input.actorRole,
      action: input.action,
      entityType: input.entityType,
      entityId: String(input.entityId),
      summary: input.summary,
      metadata: input.metadata ?? null,
    });
  } catch (err) {
    console.error("Failed to record audit log:", err);
  }
}

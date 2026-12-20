import { headers } from "next/headers";
import { getDb } from "@/db";
import { auditLogs } from "@/db/schema";

export interface AuditInput {
  schoolId: string | null;
  actorUserId: string | null;
  actorRole?: string;
  action: string;
  resourceType?: string;
  resourceId?: string;
  metadata?: Record<string, unknown>;
}

/** Append-only audit trail. Never throws into the calling action. */
export async function audit(input: AuditInput): Promise<void> {
  try {
    const db = await getDb();
    let ip = "";
    let userAgent = "";
    try {
      const h = await headers();
      ip = h.get("cf-connecting-ip") ?? h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "";
      userAgent = (h.get("user-agent") ?? "").slice(0, 300);
    } catch {
      /* headers unavailable (e.g. cron/scripts) */
    }
    await db.insert(auditLogs).values({
      schoolId: input.schoolId,
      actorUserId: input.actorUserId,
      actorRole: input.actorRole ?? "",
      action: input.action,
      resourceType: input.resourceType ?? "",
      resourceId: input.resourceId ?? "",
      metadataJson: input.metadata ?? {},
      ip,
      userAgent,
    });
  } catch (err) {
    console.error("[audit] failed", err);
  }
}

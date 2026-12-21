import { and, eq, isNull } from "drizzle-orm";
import { getDb, type AppDb } from "@/db";
import * as s from "@/db/schema";

/** Platform-wide feature flags live in `feature_flags` with `school_id IS NULL`. */
export const GLOBAL_FLAGS = {
  announcement: "system.announcement",
  signupsEnabled: "system.signups_enabled",
} as const;

export interface SystemAnnouncement {
  message: string;
  linkLabel?: string;
  linkUrl?: string;
  tone?: "info" | "warning" | "success";
}

export async function getGlobalFlag(db: AppDb, key: string): Promise<{ id: string; key: string; enabled: boolean; configJson?: Record<string, unknown> } | null> {
  const rows = await db
    .select()
    .from(s.featureFlags)
    .where(and(isNull(s.featureFlags.schoolId), eq(s.featureFlags.key, key)))
    .limit(1);
  return rows[0] ?? null;
}

export async function setGlobalFlag(db: AppDb, key: string, enabled: boolean, config: Record<string, unknown>): Promise<void> {
  const existing = await getGlobalFlag(db, key);
  if (existing) {
    await db.update(s.featureFlags).set({ enabled, configJson: config, updatedAt: new Date() }).where(eq(s.featureFlags.id, existing.id));
  } else {
    await db.insert(s.featureFlags).values({
      id: crypto.randomUUID(),
      schoolId: null,
      key,
      enabled,
      configJson: config,
    });
  }
}

/** The banner shown across the marketing site, school sites and portals. Null when none is active. */
export async function getSystemAnnouncement(db?: AppDb): Promise<SystemAnnouncement | null> {
  try {
    const database = db ?? (await getDb());
    const flag = await getGlobalFlag(database, GLOBAL_FLAGS.announcement);
    if (!flag || !flag.enabled) return null;
    const cfg = (flag.configJson ?? {}) as Record<string, unknown>;
    const message = typeof cfg.message === "string" ? cfg.message.trim() : "";
    if (!message) return null;
    const linkLabel = typeof cfg.linkLabel === "string" && cfg.linkLabel.trim() ? cfg.linkLabel.trim() : undefined;
    const rawUrl = typeof cfg.linkUrl === "string" ? cfg.linkUrl.trim() : "";
    const linkUrl = rawUrl && (/^\/[^/]/.test(rawUrl) || /^https?:\/\//.test(rawUrl)) ? rawUrl : undefined;
    const tone = cfg.tone === "warning" || cfg.tone === "success" ? cfg.tone : "info";
    return { message, linkLabel, linkUrl, tone };
  } catch (err) {
    console.error("[platform] failed to load system announcement", err);
    return null;
  }
}

/** Signups can be paused platform-wide from the console. Missing flag = allowed. */
export async function areSignupsEnabled(db?: AppDb): Promise<boolean> {
  try {
    const database = db ?? (await getDb());
    const flag = await getGlobalFlag(database, GLOBAL_FLAGS.signupsEnabled);
    return flag ? flag.enabled : true;
  } catch {
    return true;
  }
}

import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import type BetterSqlite3 from "better-sqlite3";

export type SqliteDb = BetterSqlite3.Database;

export function localDbPath() {
  return process.env.SCHOOLSVERSE_DB_PATH || path.join(process.cwd(), "data", "schoolsverse.sqlite");
}

export function migrationsDir() {
  return process.env.SCHOOLSVERSE_MIGRATIONS_DIR || path.join(process.cwd(), "migrations");
}

function loadBetterSqlite3(): typeof BetterSqlite3 {
  // Loaded at runtime so the Cloudflare Worker bundle never tries to include the native module.
  const req = createRequire(import.meta.url);
  return req("better-sqlite3") as typeof BetterSqlite3;
}

export function splitStatements(sqlText: string): string[] {
  return sqlText
    .split("--> statement-breakpoint")
    .map((s) => s.trim())
    .filter(Boolean);
}

export function applyMigrations(sqlite: SqliteDb) {
  sqlite.exec("CREATE TABLE IF NOT EXISTS _sv_migrations (name TEXT PRIMARY KEY, applied_at INTEGER NOT NULL)");
  const dir = migrationsDir();
  if (!fs.existsSync(dir)) return;
  const files = fs
    .readdirSync(dir)
    .filter((f) => f.endsWith(".sql"))
    .sort();
  const applied = new Set<string>(
    (sqlite.prepare("SELECT name FROM _sv_migrations").all() as { name: string }[]).map((r) => r.name),
  );
  for (const file of files) {
    if (applied.has(file)) continue;
    const content = fs.readFileSync(path.join(dir, file), "utf8");
    const statements = splitStatements(content);
    const run = sqlite.transaction(() => {
      for (const stmt of statements) {
        try {
          sqlite.exec(stmt);
        } catch (err) {
          // Allow idempotent re-runs of statements generated without guards.
          const msg = err instanceof Error ? err.message : String(err);
          if (!/already exists|duplicate column name/i.test(msg)) throw err;
        }
      }
      sqlite.prepare("INSERT INTO _sv_migrations (name, applied_at) VALUES (?, ?)").run(file, Date.now());
    });
    run();
  }
}

export function openLocalSqlite(opts?: { path?: string; migrate?: boolean }): SqliteDb {
  const Database = loadBetterSqlite3();
  const dbPath = opts?.path ?? localDbPath();
  if (dbPath !== ":memory:") fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  const sqlite = new Database(dbPath);
  if (dbPath !== ":memory:") sqlite.pragma("journal_mode = WAL");
  sqlite.pragma("foreign_keys = ON");
  if (opts?.migrate !== false) applyMigrations(sqlite);
  return sqlite;
}

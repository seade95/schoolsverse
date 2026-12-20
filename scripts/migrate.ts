/**
 * Applies pending SQL migrations in /migrations to the local SQLite database.
 * For D1 use: pnpm db:migrate:remote (wrangler d1 migrations apply)
 */
import { localDbPath, openLocalSqlite } from "../src/db/local";

const sqlite = openLocalSqlite();
const tables = sqlite.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").all() as { name: string }[];
console.log(`✔ Migrations applied to ${localDbPath()} (${tables.length} tables)`);
sqlite.close();

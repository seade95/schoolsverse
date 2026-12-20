/**
 * Seeds the local database (or D1 when run through wrangler) with:
 * - plans + platform super admin
 * - the "Sunrise Academy" demo school (slug: demo) with all levels
 *
 * Usage: pnpm db:seed            (idempotent — replaces the demo school)
 *        pnpm db:reset           (same, explicit)
 */
import { getLocalDb } from "../src/db/index";
import { DEMO_CREDENTIALS, seedDemoSchool, seedPlatform } from "../src/db/seed";

async function main() {
  const db = await getLocalDb();
  const platform = await seedPlatform(db);
  const result = await seedDemoSchool(db);
  console.log("✔ Platform super admin:", platform.email, "/", platform.password);
  console.log("✔ Demo school seeded:", result.slug, JSON.stringify(result.counts));
  console.log("\nDemo logins (password shown once here):");
  for (const [key, c] of Object.entries(DEMO_CREDENTIALS)) {
    console.log(`  ${key.padEnd(14)} ${c.role.padEnd(15)} ${c.email}  ${c.password}`);
  }
}

main().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});

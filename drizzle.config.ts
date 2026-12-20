import { defineConfig } from "drizzle-kit";

export default defineConfig({
  dialect: "sqlite",
  schema: "./src/db/schema.ts",
  out: "./migrations",
  dbCredentials: {
    url: process.env.SCHOOLSVERSE_DB_PATH || "./data/schoolsverse.sqlite",
  },
  strict: true,
  verbose: false,
});

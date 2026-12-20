import { and, eq, sql, type InferSelectModel, type SQL } from "drizzle-orm";
import type { SQLiteTable } from "drizzle-orm/sqlite-core";
import type { TenantContext } from "@/lib/tenant";

/**
 * Tenant-scoped data-access layer.
 *
 * Every helper below injects `school_id = ctx.school.id` into reads/updates/deletes,
 * and stamps `school_id` on inserts. Module code must use these helpers (or include
 * `eq(table.schoolId, ctx.school.id)` explicitly for custom joins). Raw unscoped
 * queries are only permitted in the platform super-admin module and scripts.
 */

type AnyTable = SQLiteTable & { id: any; schoolId: any };
type Row<T extends AnyTable> = InferSelectModel<T>;

export function tenantWhere<T extends AnyTable>(ctx: TenantContext, table: T, where?: SQL | undefined): SQL {
  const scope = eq(table.schoolId, ctx.school.id);
  return where ? (and(scope, where) as SQL) : scope;
}

export async function tSelect<T extends AnyTable>(ctx: TenantContext, table: T, where?: SQL): Promise<Row<T>[]> {
  const query = ctx.db.select().from(table as any).where(tenantWhere(ctx, table, where));
  return (await query) as Row<T>[];
}

export async function tFindById<T extends AnyTable>(ctx: TenantContext, table: T, id: string): Promise<Row<T> | undefined> {
  const rows = (await ctx.db
    .select()
    .from(table as any)
    .where(tenantWhere(ctx, table, eq(table.id, id)))
    .limit(1)) as Row<T>[];
  return rows[0];
}

export async function tFindOne<T extends AnyTable>(ctx: TenantContext, table: T, where: SQL): Promise<Row<T> | undefined> {
  const rows = (await ctx.db
    .select()
    .from(table as any)
    .where(tenantWhere(ctx, table, where))
    .limit(1)) as Row<T>[];
  return rows[0];
}

export async function tCount(ctx: TenantContext, table: AnyTable, where?: SQL): Promise<number> {
  const rows = (await ctx.db
    .select({ n: sql<number>`count(*)` })
    .from(table as any)
    .where(tenantWhere(ctx, table, where))) as { n: number }[];
  return Number(rows[0]?.n ?? 0);
}

/** Insert a row, stamping school_id automatically. Returns the created row. */
export async function tInsert<T extends AnyTable>(
  ctx: TenantContext,
  table: T,
  values: Partial<Row<T>> & Record<string, unknown>,
): Promise<Row<T>> {
  const payload = { ...values, schoolId: ctx.school.id };
  const rows = (await ctx.db
    .insert(table as any)
    .values(payload as any)
    .returning()) as Row<T>[];
  return rows[0];
}

/** Update a row by id, scoped to the current tenant. Returns the updated row or undefined. */
export async function tUpdate<T extends AnyTable>(
  ctx: TenantContext,
  table: T,
  id: string,
  values: Partial<Row<T>> & Record<string, unknown>,
): Promise<Row<T> | undefined> {
  const payload = { ...values } as Record<string, unknown>;
  delete payload.schoolId;
  delete payload.id;
  const rows = (await ctx.db
    .update(table as any)
    .set(payload as any)
    .where(tenantWhere(ctx, table, eq(table.id, id)))
    .returning()) as Row<T>[];
  return rows[0];
}

/** Delete a row by id, scoped to the current tenant. */
export async function tDelete<T extends AnyTable>(ctx: TenantContext, table: T, id: string): Promise<boolean> {
  const rows = (await ctx.db
    .delete(table as any)
    .where(tenantWhere(ctx, table, eq(table.id, id)))
    .returning({ id: table.id })) as { id: string }[];
  return rows.length > 0;
}

/** Soft delete (sets deleted_at) for tables that support it. */
export async function tSoftDelete<T extends AnyTable>(ctx: TenantContext, table: T, id: string): Promise<boolean> {
  const rows = (await ctx.db
    .update(table as any)
    .set({ deletedAt: new Date() } as any)
    .where(tenantWhere(ctx, table, eq(table.id, id)))
    .returning({ id: table.id })) as { id: string }[];
  return rows.length > 0;
}


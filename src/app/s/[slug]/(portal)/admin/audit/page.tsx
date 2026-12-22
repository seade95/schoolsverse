import Link from "next/link";
import { and, desc, eq, like, or, sql } from "drizzle-orm";
import { ScrollText, Search } from "lucide-react";
import { getDb } from "@/db";
import * as s from "@/db/schema";
import { requirePortal } from "@/lib/tenant";
import { PageHeader } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/fields";
import { EmptyRow, Panel, Table, TableWrap, Td, Th, Tr, pretty } from "@/components/portal/ui";
import { formatDateTime } from "@/lib/utils";

export const dynamic = "force-dynamic";

const PAGE_SIZE = 50;

export default async function AdminAuditPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ page?: string; q?: string }>;
}) {
  const { slug } = await params;
  const sp = await searchParams;
  const ctx = await requirePortal(slug, "admin");
  const db = await getDb();
  const schoolId = ctx.school.id;
  const page = Math.max(1, Math.min(2000, Number.parseInt(sp.page ?? "1", 10) || 1));
  const q = (sp.q ?? "").trim().slice(0, 80);

  const conditions = [eq(s.auditLogs.schoolId, schoolId)];
  if (q) {
    conditions.push(
      or(
        like(s.auditLogs.action, `%${q}%`),
        like(s.auditLogs.actorRole, `%${q}%`),
        like(s.auditLogs.resourceType, `%${q}%`),
        like(s.auditLogs.resourceId, `%${q}%`),
      )!,
    );
  }
  const where = and(...conditions);

  const [rows, countRows] = await Promise.all([
    db
      .select({ log: s.auditLogs, actorName: s.users.name, actorEmail: s.users.email })
      .from(s.auditLogs)
      .leftJoin(s.users, eq(s.users.id, s.auditLogs.actorUserId))
      .where(where)
      .orderBy(desc(s.auditLogs.createdAt))
      .limit(PAGE_SIZE)
      .offset((page - 1) * PAGE_SIZE),
    db.select({ n: sql<number>`count(*)` }).from(s.auditLogs).where(where),
  ]);
  const total = Number(countRows[0]?.n ?? 0);
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const qs = (p: number) => `/s/${slug}/admin/audit?page=${p}${q ? `&q=${encodeURIComponent(q)}` : ""}`;

  return (
    <div className="space-y-6">
      <PageHeader title="Audit log" description={`${total.toLocaleString()} recorded action${total === 1 ? "" : "s"} in this school. Every sensitive change is traced to a user, role, IP and time.`} />

      <Panel>
        <form method="get" className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input name="q" defaultValue={q} placeholder="Search action, role or resource (e.g. results.published, school_admin)" className="pl-9" />
          </div>
          <Button type="submit" variant="secondary">Filter</Button>
          {q ? (
            <Button asChild variant="ghost">
              <Link href={`/s/${slug}/admin/audit`}>Clear</Link>
            </Button>
          ) : null}
        </form>
      </Panel>

      <Panel title={`Events · page ${page} of ${pages}`}>
        <TableWrap>
          <Table>
            <thead>
              <tr><Th>When</Th><Th>Action</Th><Th>Actor</Th><Th>Resource</Th><Th>Details</Th><Th>Source</Th></tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <EmptyRow colSpan={6}>
                  {q ? `No audit events match “${q}”.` : "No audit events recorded yet."}
                </EmptyRow>
              ) : (
                rows.map(({ log, actorName, actorEmail }) => (
                  <Tr key={log.id}>
                    <Td className="whitespace-nowrap text-xs text-muted-foreground">{formatDateTime(log.createdAt)}</Td>
                    <Td>
                      <span className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold">
                        <ScrollText className="h-3.5 w-3.5 text-[rgb(var(--brand))]" /> {log.action}
                      </span>
                    </Td>
                    <Td className="text-xs">
                      <p className="font-semibold">{actorName || "System"}</p>
                      <p className="text-muted-foreground">{log.actorRole ? pretty(log.actorRole) : actorEmail || "automated"}</p>
                    </Td>
                    <Td className="text-xs">
                      {log.resourceType ? (
                        <>
                          <p className="font-medium">{pretty(log.resourceType)}</p>
                          <p className="font-mono text-[10px] text-muted-foreground">{log.resourceId || "—"}</p>
                        </>
                      ) : (
                        "—"
                      )}
                    </Td>
                    <Td className="max-w-[280px]">
                      <code className="line-clamp-2 break-all text-[10px] text-muted-foreground">
                        {Object.keys(log.metadataJson ?? {}).length ? JSON.stringify(log.metadataJson) : "—"}
                      </code>
                    </Td>
                    <Td className="text-[10px] text-muted-foreground">
                      <p className="font-mono">{log.ip || "—"}</p>
                      <p className="line-clamp-1 max-w-[160px]">{log.userAgent || ""}</p>
                    </Td>
                  </Tr>
                ))
              )}
            </tbody>
          </Table>
        </TableWrap>
        {pages > 1 ? (
          <div className="flex items-center justify-between gap-3 border-t px-5 py-3 text-xs">
            <span className="text-muted-foreground">Showing {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, total)} of {total}</span>
            <div className="flex gap-2">
              {page > 1 ? <Button asChild variant="outline" size="sm"><Link href={qs(page - 1)}>Previous</Link></Button> : null}
              {page < pages ? <Button asChild variant="outline" size="sm"><Link href={qs(page + 1)}>Next</Link></Button> : null}
            </div>
          </div>
        ) : null}
      </Panel>
    </div>
  );
}

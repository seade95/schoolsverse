import { and, asc, eq, like, or } from "drizzle-orm";
import { BookOpen, Library, Search } from "lucide-react";
import { getDb } from "@/db";
import * as s from "@/db/schema";
import { requirePortal } from "@/lib/tenant";
import { currentStudent } from "@/lib/portal-data";
import { PageHeader } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/fields";
import { EmptyRow, Panel, Pill, Table, TableWrap, Td, Th, Tr } from "@/components/portal/ui";
import { formatDate } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function StudentLibraryPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ q?: string; category?: string }>;
}) {
  const { slug } = await params;
  const sp = await searchParams;
  const ctx = await requirePortal(slug, "student");
  const db = await getDb();
  const schoolId = ctx.school.id;
  const student = await currentStudent(ctx);
  const q = (sp.q ?? "").trim();

  const books = await db
    .select()
    .from(s.libraryBooks)
    .where(and(eq(s.libraryBooks.schoolId, schoolId), ...(q ? [or(like(s.libraryBooks.title, `%${q}%`), like(s.libraryBooks.author, `%${q}%`), like(s.libraryBooks.isbn, `%${q}%`))!] : [])))
    .orderBy(asc(s.libraryBooks.title))
    .limit(200);
  const categories = Array.from(new Set(books.map((b) => b.category))).sort();
  const filtered = sp.category ? books.filter((b) => b.category === sp.category) : books;

  const loans = student
    ? await db
        .select({ loan: s.libraryLoans, title: s.libraryBooks.title, author: s.libraryBooks.author })
        .from(s.libraryLoans)
        .innerJoin(s.libraryBooks, eq(s.libraryBooks.id, s.libraryLoans.bookId))
        .where(and(eq(s.libraryLoans.schoolId, schoolId), eq(s.libraryLoans.studentId, student.id)))
        .orderBy(asc(s.libraryLoans.dueAt))
    : [];
  const activeLoans = loans.filter((l) => l.loan.status !== "returned");

  return (
    <div className="space-y-6">
      <PageHeader
        title="Library"
        description={`${books.length} book${books.length === 1 ? "" : "s"} in the catalogue${student ? ` · ${activeLoans.length} on loan to you` : ""}. Ask the librarian to borrow a title.`}
      />

      {activeLoans.length > 0 ? (
        <Panel title="My borrowed books" description="Return items to the school library before the due date">
          <TableWrap>
            <Table>
              <thead><tr><Th>Book</Th><Th>Borrowed</Th><Th>Due</Th><Th>Status</Th></tr></thead>
              <tbody>
                {activeLoans.map(({ loan, title, author }) => (
                  <Tr key={loan.id}>
                    <Td><p className="font-semibold">{title}</p><p className="text-xs text-muted-foreground">{author || "—"}</p></Td>
                    <Td>{formatDate(loan.borrowedAt)}</Td>
                    <Td>{formatDate(loan.dueAt)}</Td>
                    <Td><Pill tone={loan.status === "overdue" ? "red" : "blue"}>{loan.status === "overdue" ? "Overdue" : "Borrowed"}</Pill></Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
          </TableWrap>
        </Panel>
      ) : null}

      <Panel>
        <form method="get" className="flex flex-col gap-3 p-4 sm:flex-row sm:items-end">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input name="q" defaultValue={q} placeholder="Search by title, author or ISBN…" className="pl-9" aria-label="Search books" />
          </div>
          <Select name="category" defaultValue={sp.category ?? ""} className="sm:w-52" aria-label="Filter by category">
            <option value="">All categories</option>
            {categories.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </Select>
          <Button type="submit" variant="secondary">Search</Button>
        </form>
      </Panel>

      <Panel title="Catalogue" description="Titles with copies available can be borrowed from the librarian">
        <TableWrap>
          <Table>
            <thead><tr><Th>Title</Th><Th>Author</Th><Th>Category</Th><Th>ISBN</Th><Th>Availability</Th></tr></thead>
            <tbody>
              {filtered.length === 0 ? (
                <EmptyRow colSpan={5}>No books found{q ? ` matching “${q}”` : ""}.</EmptyRow>
              ) : (
                filtered.map((b) => (
                  <Tr key={b.id}>
                    <Td>
                      <span className="inline-flex items-center gap-2 font-semibold"><BookOpen className="h-4 w-4 text-[hsl(var(--brand))]" /> {b.title}</span>
                    </Td>
                    <Td>{b.author || "—"}</Td>
                    <Td><Pill tone="slate">{b.category}</Pill></Td>
                    <Td className="font-mono text-xs">{b.isbn || "—"}</Td>
                    <Td>
                      {b.copiesAvailable > 0 ? (
                        <Pill tone="green">{b.copiesAvailable} of {b.copiesTotal} available</Pill>
                      ) : (
                        <Pill tone="red">All {b.copiesTotal} on loan</Pill>
                      )}
                    </Td>
                  </Tr>
                ))
              )}
            </tbody>
          </Table>
        </TableWrap>
      </Panel>

      <p className="flex items-center gap-2 text-xs text-muted-foreground">
        <Library className="h-4 w-4" /> Visit the school library with your student ID to borrow or return a book.
      </p>
    </div>
  );
}

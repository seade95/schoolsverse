import { and, asc, desc, eq } from "drizzle-orm";
import { BookPlus, FolderOpen, Library, Plus, Undo2 } from "lucide-react";
import { getDb } from "@/db";
import * as s from "@/db/schema";
import { requirePortal } from "@/lib/tenant";
import { LEVELS, LEVEL_KEYS } from "@/lib/levels";
import { addResourceAction } from "@/actions/learning";
import { addBookAction, issueLoanAction, returnLoanAction } from "@/actions/operations";
import { PageHeader } from "@/components/ui/misc";
import { Field, Input, Select, Textarea } from "@/components/ui/fields";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { Collapsible, EmptyRow, Panel, Pill, Table, TableWrap, Td, Th, Tr, statusTone, pretty } from "@/components/portal/ui";
import { InlineAction } from "@/components/portal/form-bits";
import { formatDate } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function AdminLibraryPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const ctx = await requirePortal(slug, "admin");
  const db = await getDb();
  const schoolId = ctx.school.id;
  const canManage = ctx.can("library:manage");

  const [books, loans, students, resources] = await Promise.all([
    db.select().from(s.libraryBooks).where(eq(s.libraryBooks.schoolId, schoolId)).orderBy(asc(s.libraryBooks.title)),
    db
      .select({ loan: s.libraryLoans, title: s.libraryBooks.title, firstName: s.students.firstName, lastName: s.students.lastName, admissionNumber: s.students.admissionNumber })
      .from(s.libraryLoans)
      .innerJoin(s.libraryBooks, eq(s.libraryBooks.id, s.libraryLoans.bookId))
      .innerJoin(s.students, eq(s.students.id, s.libraryLoans.studentId))
      .where(eq(s.libraryLoans.schoolId, schoolId))
      .orderBy(desc(s.libraryLoans.borrowedAt))
      .limit(200),
    db.select({ id: s.students.id, firstName: s.students.firstName, lastName: s.students.lastName, admissionNumber: s.students.admissionNumber }).from(s.students).where(and(eq(s.students.schoolId, schoolId), eq(s.students.status, "active"))).orderBy(asc(s.students.lastName)).limit(1000),
    db.select().from(s.resources).where(eq(s.resources.schoolId, schoolId)).orderBy(desc(s.resources.createdAt)).limit(100),
  ]);

  const today = new Date().toISOString().slice(0, 10);
  const borrowed = loans.filter((l) => l.loan.status === "borrowed");
  const overdue = borrowed.filter((l) => l.loan.dueAt < today);

  return (
    <div className="space-y-6">
      <PageHeader title="Library" description={`${books.length} titles · ${borrowed.length} on loan · ${overdue.length} overdue · ${resources.length} digital resources`} />

      {canManage ? (
        <div className="grid gap-4 xl:grid-cols-2">
          <Collapsible summary={<span className="inline-flex items-center gap-2"><BookPlus className="h-4 w-4" /> Add a book to the catalogue</span>}>
            <ActionForm action={addBookAction} resetOnSuccess>
              <input type="hidden" name="slug" value={slug} />
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Title" required className="sm:col-span-2"><Input name="title" required placeholder="Things Fall Apart" /></Field>
                <Field label="Author"><Input name="author" placeholder="Chinua Achebe" /></Field>
                <Field label="ISBN"><Input name="isbn" placeholder="978…" /></Field>
                <Field label="Category"><Input name="category" placeholder="African literature" /></Field>
                <Field label="Copies" required><Input type="number" name="copiesTotal" min={1} defaultValue={3} required /></Field>
              </div>
              <SubmitButton variant="brand">Add book</SubmitButton>
            </ActionForm>
          </Collapsible>

          <Collapsible summary={<span className="inline-flex items-center gap-2"><Library className="h-4 w-4" /> Issue a book to a student</span>}>
            <ActionForm action={issueLoanAction} resetOnSuccess>
              <input type="hidden" name="slug" value={slug} />
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Book" required className="sm:col-span-2">
                  <Select name="bookId" required defaultValue="">
                    <option value="" disabled>Select…</option>
                    {books.filter((b) => b.copiesAvailable > 0).map((b) => (
                      <option key={b.id} value={b.id}>{b.title} — {b.copiesAvailable} available</option>
                    ))}
                  </Select>
                </Field>
                <Field label="Student" required>
                  <Select name="studentId" required defaultValue="">
                    <option value="" disabled>Select…</option>
                    {students.map((st) => (
                      <option key={st.id} value={st.id}>{st.lastName} {st.firstName} ({st.admissionNumber})</option>
                    ))}
                  </Select>
                </Field>
                <Field label="Due date" required><Input type="date" name="dueAt" required defaultValue={new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10)} /></Field>
              </div>
              <SubmitButton variant="brand">Issue book</SubmitButton>
            </ActionForm>
          </Collapsible>
        </div>
      ) : null}

      <div className="grid gap-6 xl:grid-cols-2">
        <Panel title={`Catalogue (${books.length})`}>
          <TableWrap>
            <Table>
              <thead><tr><Th>Title</Th><Th>Author</Th><Th>Category</Th><Th>Available</Th></tr></thead>
              <tbody>
                {books.length === 0 ? (
                  <EmptyRow colSpan={4}>No books in the catalogue yet.</EmptyRow>
                ) : (
                  books.map((b) => (
                    <Tr key={b.id}>
                      <Td>
                        <p className="font-semibold">{b.title}</p>
                        <p className="font-mono text-[11px] text-muted-foreground">{b.isbn || "No ISBN"}</p>
                      </Td>
                      <Td>{b.author || "—"}</Td>
                      <Td>{b.category}</Td>
                      <Td>
                        <Pill tone={b.copiesAvailable > 0 ? "green" : "red"}>{b.copiesAvailable} / {b.copiesTotal}</Pill>
                      </Td>
                    </Tr>
                  ))
                )}
              </tbody>
            </Table>
          </TableWrap>
        </Panel>

        <Panel title={`Loans (${loans.length})`} description={`${overdue.length} overdue`}>
          <TableWrap>
            <Table>
              <thead><tr><Th>Book</Th><Th>Student</Th><Th>Due</Th><Th>Status</Th>{canManage ? <Th /> : null}</tr></thead>
              <tbody>
                {loans.length === 0 ? (
                  <EmptyRow colSpan={canManage ? 5 : 4}>No loans recorded yet.</EmptyRow>
                ) : (
                  loans.map(({ loan, title, firstName, lastName, admissionNumber }) => {
                    const isOverdue = loan.status === "borrowed" && loan.dueAt < today;
                    return (
                      <Tr key={loan.id}>
                        <Td className="font-semibold">{title}</Td>
                        <Td>
                          {lastName} {firstName}
                          <p className="font-mono text-[11px] text-muted-foreground">{admissionNumber}</p>
                        </Td>
                        <Td className="text-xs">{formatDate(loan.dueAt)}</Td>
                        <Td>
                          <Pill tone={isOverdue ? "red" : statusTone(loan.status)}>{isOverdue ? "Overdue" : pretty(loan.status)}</Pill>
                        </Td>
                        {canManage ? (
                          <Td className="text-right">
                            {loan.status === "borrowed" ? (
                              <InlineAction action={returnLoanAction} fields={{ slug, id: loan.id }} label={<><Undo2 /> Return</>} variant="outline" size="sm" />
                            ) : null}
                          </Td>
                        ) : null}
                      </Tr>
                    );
                  })
                )}
              </tbody>
            </Table>
          </TableWrap>
        </Panel>
      </div>

      <Panel title={`Digital learning resources (${resources.length})`}>
        {canManage || ctx.can("academics:manage") ? (
          <div className="border-b p-5">
            <Collapsible summary={<span className="inline-flex items-center gap-2"><Plus className="h-4 w-4" /> Add a learning resource link</span>} tone="plain">
              <ActionForm action={addResourceAction} resetOnSuccess>
                <input type="hidden" name="slug" value={slug} />
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Title" required><Input name="title" required placeholder="WAEC past questions — Mathematics" /></Field>
                  <Field label="URL" required><Input name="url" type="url" required placeholder="https://…" /></Field>
                  <Field label="Type">
                    <Select name="type" defaultValue="link">
                      <option value="link">Web link</option>
                      <option value="document">Document</option>
                      <option value="video">Video</option>
                      <option value="audio">Audio</option>
                    </Select>
                  </Field>
                  <Field label="Level">
                    <Select name="level" defaultValue="">
                      <option value="">All levels</option>
                      {LEVEL_KEYS.filter((l) => ctx.levels.includes(l)).map((l) => (
                        <option key={l} value={l}>{LEVELS[l].label}</option>
                      ))}
                    </Select>
                  </Field>
                </div>
                <Field label="Description"><Textarea name="description" rows={2} /></Field>
                <SubmitButton>Add resource</SubmitButton>
              </ActionForm>
            </Collapsible>
          </div>
        ) : null}
        {resources.length === 0 ? (
          <p className="px-5 py-10 text-center text-sm text-muted-foreground">No digital resources yet. Add links to past questions, videos and reading materials for students.</p>
        ) : (
          <ul className="divide-y">
            {resources.map((r) => (
              <li key={r.id} className="flex items-start justify-between gap-3 px-5 py-3.5">
                <div className="flex items-start gap-3">
                  <FolderOpen className="mt-0.5 h-4 w-4 text-[rgb(var(--brand))]" />
                  <div>
                    <a href={r.url ?? "#"} target="_blank" rel="noreferrer" className="text-sm font-semibold hover:underline">{r.title}</a>
                    <p className="text-xs text-muted-foreground">{[r.type, r.level ? LEVELS[r.level as keyof typeof LEVELS]?.label ?? r.level : "All levels", r.description].filter(Boolean).join(" · ")}</p>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}

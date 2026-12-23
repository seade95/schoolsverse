import Link from "next/link";
import { and, asc, desc, eq, sql } from "drizzle-orm";
import { BookOpen, Calendar, CheckCircle, Clock, DollarSign, FolderOpen, HeartPulse, ListOrdered, Package, Palette, Star, Users } from "lucide-react";
import { getDb } from "@/db";
import * as s from "@/db/schema";
import { requirePortal } from "@/lib/tenant";
import { formatDate, formatDateTime } from "@/lib/utils";
import { PageHeader, StatCard } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { Panel, Pill, Table, TableWrap, Td, Th, Tr } from "@/components/portal/ui";
import { formatMoney } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function LibrarianDashboard({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const ctx = await requirePortal(slug, "librarian");
  const db = await getDb();
  const schoolId = ctx.school.id;
  const today = new Date().toISOString().slice(0, 10);
  const now = new Date();

  // === Library Statistics ===
  const [books, loans, students, todayBorrows, todayReturns, overdue, pendingRequests, fines] = await Promise.all([
    // Total books in catalogue
    db.select({ 
      title: s.libraryBooks.title,
      author: s.libraryBooks.author,
      isbn: s.libraryBooks.isbn,
      category: s.libraryBooks.category,
      copiesTotal: s.libraryBooks.copiesTotal,
      copiesAvailable: s.libraryBooks.copiesAvailable,
    }).from(s.libraryBooks).where(eq(s.libraryBooks.schoolId, schoolId)).orderBy(asc(s.libraryBooks.title)),

    // All loans (borrowed, returned, overdue)
    db.select({ 
      loan: s.libraryLoans,
      title: s.libraryBooks.title,
      studentId: s.libraryLoans.studentId,
      borrowedAt: s.libraryLoans.borrowedAt,
      dueAt: s.libraryLoans.dueAt,
      returnedAt: s.libraryLoans.returnedAt,
      status: s.libraryLoans.status,
      firstName: s.students.firstName,
      lastName: s.students.lastName,
      className: sql<string | null>`null`,
    })
    .from(s.libraryLoans)
    .innerJoin(s.libraryBooks, eq(s.libraryBooks.id, s.libraryLoans.bookId))
    .innerJoin(s.students, eq(s.students.id, s.libraryLoans.studentId))
    .where(eq(s.libraryLoans.schoolId, schoolId))
    .orderBy(desc(s.libraryLoans.borrowedAt))
    .limit(200),

    // Active students at this school
    db.select({ id: s.students.id, firstName: s.students.firstName, lastName: s.students.lastName, level: s.students.level, classId: s.students.classId }).from(s.students).where(and(eq(s.students.schoolId, schoolId), eq(s.students.status, "active"))).orderBy(asc(s.students.lastName)),

    // Today's borrows
    db.select({ 
      loan: s.libraryLoans,
      title: s.libraryBooks.title,
      studentId: s.libraryLoans.studentId,
      firstName: s.students.firstName,
      lastName: s.students.lastName,
      level: s.students.level,
    })
    .from(s.libraryLoans)
    .innerJoin(s.libraryBooks, eq(s.libraryBooks.id, s.libraryLoans.bookId))
    .innerJoin(s.students, eq(s.students.id, s.libraryLoans.studentId))
    .where(and(eq(s.libraryLoans.schoolId, schoolId), sql`date(${s.libraryLoans.borrowedAt} / 1000, 'unixepoch') = ${today}`))
    .limit(50),

    // Today's returns
    db.select({ 
      loan: s.libraryLoans,
      title: s.libraryBooks.title,
      studentId: s.libraryLoans.studentId,
      firstName: s.students.firstName,
      lastName: s.students.lastName,
      level: s.students.level,
      returnedAt: s.libraryLoans.returnedAt,
    })
    .from(s.libraryLoans)
    .innerJoin(s.libraryBooks, eq(s.libraryBooks.id, s.libraryLoans.bookId))
    .innerJoin(s.students, eq(s.students.id, s.libraryLoans.studentId))
    .where(and(eq(s.libraryLoans.schoolId, schoolId), eq(s.libraryLoans.status, "returned"), sql`date(${s.libraryLoans.returnedAt} / 1000, 'unixepoch') = ${today}`))
    .limit(50),

    // Overdue books
    db.select({ 
      loan: s.libraryLoans,
      title: s.libraryBooks.title,
      studentId: s.libraryLoans.studentId,
      dueAt: s.libraryLoans.dueAt,
      firstName: s.students.firstName,
      lastName: s.students.lastName,
      level: s.students.level,
    })
    .from(s.libraryLoans)
    .innerJoin(s.libraryBooks, eq(s.libraryBooks.id, s.libraryLoans.bookId))
    .innerJoin(s.students, eq(s.students.id, s.libraryLoans.studentId))
    .where(and(eq(s.libraryLoans.schoolId, schoolId), eq(s.libraryLoans.status, "borrowed"), sql`${s.libraryLoans.dueAt} < ${today}`))
    .limit(100),

    // Pending book requests
    db.select({ 
      request: s.libraryRequests,
      title: s.libraryBooks.title,
      studentId: s.libraryRequests.studentId,
      requestedAt: s.libraryRequests.requestedAt,
      status: s.libraryRequests.status,
      firstName: s.students.firstName,
      lastName: s.students.lastName,
      level: s.students.level,
      className: s.classes.name,
    })
    .from(s.libraryRequests)
    .innerJoin(s.libraryBooks, eq(s.libraryBooks.id, s.libraryRequests.bookId))
    .leftJoin(s.classes, eq(s.classes.id, s.libraryRequests.classId))
    .innerJoin(s.students, eq(s.students.id, s.libraryRequests.studentId))
    .where(and(eq(s.libraryRequests.schoolId, schoolId), eq(s.libraryRequests.status, "Pending")))
    .orderBy(asc(s.libraryRequests.requestedAt))
    .limit(50),

    // Fines outstanding (library fines only)
    db.select({ 
      fine: sql`coalesce(sum(case when ${s.libraryFines.status} in ('unpaid','partial') then ${s.libraryFines.amount} else 0 end), 0)`,
      count: sql`count(*)`,
    })
    .from(s.libraryFines)
    .where(eq(s.libraryFines.schoolId, schoolId)),
  ]);

  // Compute summary stats from the raw data
  const totalTitles = new Set(books.map((b) => b.title)).size;
  const totalCopies = books.reduce((sum, b) => sum + (b.copiesTotal ?? 0), 0);
  const availableCopies = books.reduce((sum, b) => sum + (b.copiesAvailable ?? 0), 0);
  const issuedCopies = totalCopies - availableCopies;
  const overdueCount = overdue.length;
  const dueTodayCount = todayBorrows.length;
  const returnsToday = todayReturns.length;
  const pendingRequestsCount = pendingRequests.length;
  const finesOutstanding = Number(fines[0]?.fine ?? 0);
  const finesCount = Number(fines[0]?.count ?? 0);

  // Active borrowers (students with at least one book out)
  const borrowedStudentIds = new Set(loans.map((l) => l.studentId));
  const activeBorrowers = students.filter((s) => borrowedStudentIds.has(s.id));

  // Books due today count
  const dueTodaySet = new Set(todayBorrows.map((b) => b.studentId));
  const dueTodayStudents = students.filter((s) => dueTodaySet.has(s.id));

  // Most borrowed books this term (simple calculation from loans)
  const bookBorrowCount: Record<string, number> = {};
  loans.forEach((l) => {
    const key = l.title || "Unknown";
    bookBorrowCount[key] = (bookBorrowCount[key] || 0) + 1;
  });
  const mostBorrowed = Object.entries(bookBorrowCount)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([title, count]) => ({ title, count }));

  // Most active readers
  const readerCount: Record<string, number> = {};
  loans.forEach((l) => {
    const key = l.studentId || "unknown";
    readerCount[key] = (readerCount[key] || 0) + 1;
  });
  const mostActiveReaders = Object.entries(readerCount)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([studentId, count]) => {
      const student = students.find((s) => s.id === studentId);
      return { student: student ? `${student.firstName} ${student.lastName}` : "Unknown", count };
    });

  // Category breakdown
  const categoryCounts: Record<string, number> = {};
  books.forEach((b) => {
    const cat = b.category || "General";
    categoryCounts[cat] = (categoryCounts[cat] || 0) + 1;
  });

  // Low stock alerts
  const lowStock = books.filter((b) => (b.copiesAvailable ?? 0) <= 1);

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Library Dashboard`}
        description={`${ctx.school.name} · Library • ${ctx.school.level ? ctx.school.level.toUpperCase() : ""}`}
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total titles" value={totalTitles.toLocaleString()} icon={<BookOpen className="h-4 w-4" />} />
        <StatCard label="Total copies" value={totalCopies.toLocaleString()} icon={<Package className="h-4 w-4" />} />
        <StatCard label="Available on shelf" value={availableCopies.toLocaleString()} icon={<Star className="h-4 w-4" />} hint="Ready to borrow" />
        <StatCard label="Issued (borrowed)" value={issuedCopies.toLocaleString()} icon={<Users className="h-4 w-4" />} hint="Currently checked out" />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Overdue books" value={overdueCount} icon={<Clock className="h-4 w-4" />} hint={"Red count: books past due date"} tone="red" />
        <StatCard label="Due today" value={dueTodayCount} icon={<Calendar className="h-4 w-4" />} hint="Books due today" tone="lightgreen" />
        <StatCard label="Returns today" value={returnsToday} icon={<CheckCircle className="h-4 w-4" />} hint="Books returned today" tone="green" />
        <StatCard label="Pending requests" value={pendingRequestsCount} icon={<ListOrdered className="h-4 w-4" />} hint="Students waiting for books" tone="amber" />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Active borrowers" value={activeBorrowers.length} icon={<Users className="h-4 w-4" />} hint="Students & staff with books out" />
        <StatCard label="Fines outstanding" value={formatMoney(finesOutstanding, ctx.school.currency ?? "NGN")} icon={<DollarSign className="h-4 w-4" />} hint={finesCount} tone="red" />
        <StatCard label="Most borrowed" value={"Top 5"} icon={<HeartPulse className="h-4 w-4" />} />
        <StatCard label="By category" value={"See below"} icon={<Palette className="h-4 w-4" />} />
      </div>

      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        <Panel title="Book requests queue" description="Pending requests from students">
          {pendingRequests.length === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-muted-foreground">No pending requests at this time.</p>
          ) : (
            <TableWrap>
              <Table>
                <thead>
                  <tr>
                    <th>Student</th>
                    <th>Class</th>
                    <th>Requested Title</th>
                    <th>Date Requested</th>
                    <th>Status</th>
                    <th className="text-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {pendingRequests.map((req) => (
                    <Tr key={req.request.id}>
                      <Td>
                        <p className="font-semibold">{req.firstName} {req.lastName}</p>
                        <p className="text-xs text-muted-foreground">{req.level}</p>
                      </Td>
                      <Td className="text-center">{req.className || "—"}</Td>
                      <Td>{req.title}</Td>
                      <Td className="text-xs text-muted-foreground">{formatDate(req.requestedAt)}</Td>
                      <Td>
                        <Pill tone={req.status === "Pending" ? "amber" : req.status === "Approved" ? "green" : "red"}>
                          {req.status}
                        </Pill>
                      </Td>
                      <Td className="text-right">
                        <Button variant="ghost" size="sm" className="text-xs">
                          <Link href={`/s/${slug}/librarian/requests/${req.request.id}`}>View</Link>
                        </Button>
                        <Button variant="outline" size="sm" className="text-xs ml-1">
                          <Link href={`/s/${slug}/librarian/requests/approve/${req.request.id}`}>Approve</Link>
                        </Button>
                        <Button variant="outline" size="sm" className="text-xs ml-1">
                          <Link href={`/s/${slug}/librarian/requests/reject/${req.request.id}`}>Reject</Link>
                        </Button>
                      </Td>
                    </Tr>
                  ))}
                </tbody>
              </Table>
            </TableWrap>
          )}
        </Panel>

        <Panel title="Today's circulation" description="Books issued/returned today">
          <div className="space-y-4">
            <div>
              <h4 className="font-medium">Issued today</h4>
              {todayBorrows.length === 0 ? (
                <p className="text-sm text-muted-foreground">No books issued today.</p>
              ) : (
                <TableWrap>
                  <Table>
                    <thead>
                      <tr>
                        <th>Student</th>
                        <th>Book</th>
                        <th>Issued At</th>
                        <th>Due Date</th>
                        <th className="text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {todayBorrows.map((borrow) => (
                        <Tr key={borrow.loan.id}>
                          <Td>
                            <p className="font-semibold">{borrow.firstName} {borrow.lastName}</p>
                            <p className="text-xs text-muted-foreground">{borrow.level}</p>
                          </Td>
                          <Td>{borrow.title}</Td>
                          <Td className="text-xs">{formatDateTime(borrow.loan.borrowedAt)}</Td>
                          <Td className="text-xs">{formatDate(borrow.loan.dueAt)}</Td>
                          <Td className="text-right">
                            <Button variant="outline" size="sm">Mark returned</Button>
                          </Td>
                        </Tr>
                      ))}
                    </tbody>
                  </Table>
                </TableWrap>
              )}
            </div>

            <div>
              <h4 className="font-medium">Returns today</h4>
              {todayReturns.length === 0 ? (
                <p className="text-sm text-muted-foreground">No books returned today. Everything is on the shelf!</p>
              ) : (
                <TableWrap>
                  <Table>
                    <thead>
                      <tr>
                        <th>Student</th>
                        <th>Book</th>
                        <th>Returned At</th>
                        <th className="text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {todayReturns.map((ret) => (
                        <Tr key={ret.loan.id}>
                          <Td>
                            <p className="font-semibold">{ret.firstName} {ret.lastName}</p>
                            <p className="text-xs text-muted-foreground">{ret.level}</p>
                          </Td>
                          <Td>{ret.title}</Td>
                          <Td className="text-xs">{formatDateTime(ret.loan.returnedAt)}</Td>
                          <Td className="text-right">
                            <Button variant="outline" size="sm">Record returned</Button>
                          </Td>
                        </Tr>
                      ))}
                    </tbody>
                  </Table>
                </TableWrap>
              )}
            </div>
          </div>
        </Panel>

        <Panel title="Overdue books" description={`${overdueCount} books overdue`}>
          {overdue.length === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-muted-foreground">No overdue books. All copies are back on the shelf.</p>
          ) : (
            <TableWrap>
              <Table>
                <thead>
                  <tr>
                    <th>Book</th>
                    <th>Borrower</th>
                    <th>Due Date</th>
                    <th>Days Late</th>
                    <th>Fine</th>
                    <th className="text-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {overdue.map((ol) => {
                    const daysLate = Math.max(0, new Date().getTime() - new Date(ol.dueAt).getTime()) / (1000 * 60 * 60 * 24);
                    const fineAmount = Math.round(daysLate * 50); // ₦50 per day overdue
                    return (
                      <Tr key={ol.loan.id}>
                        <Td className="font-semibold">{ol.title}</Td>
                        <Td>
                          <p className="font-semibold">{ol.firstName} {ol.lastName}</p>
                          <p className="text-xs text-muted-foreground">{ol.level}</p>
                        </Td>
                        <Td className="text-xs">{formatDate(ol.dueAt)}</Td>
                        <Td className="text-center">{Math.round(daysLate)}</Td>
                        <Td className="text-right font-bold">₦{fineAmount.toLocaleString()}</Td>
                        <Td className="text-right">
                          <Button variant="outline" size="sm">Mark returned</Button>
                          <Button variant="outline" size="sm" className="ml-1 text-xs">Send reminder</Button>
                          <Button variant="outline" size="sm" className="ml-1 text-xs">Renew</Button>
                          <Button variant="destructive" size="sm" className="ml-1 text-xs">Record lost</Button>
                        </Td>
                      </Tr>
                    );
                  })}
                </tbody>
              </Table>
            </TableWrap>
          )}
        </Panel>
      </div>

      <div className="grid gap-6">
        <Panel title="Most borrowed books this term" description="Top 5 titles by circulation">
          {mostBorrowed.length === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-muted-foreground">No circulation data yet. Start issuing books to build the stats.</p>
          ) : (
            <ul className="divide-y">
              {mostBorrowed.map((item, i) => (
                <li key={i} className="flex items-center justify-between gap-3 px-5 py-3">
                  <div>
                    <p className="truncate text-sm font-semibold">{item.title}</p>
                    <p className="text-xs text-muted-foreground">Borrowed {item.count} time{item.count === 1 ? "" : "s"}</p>
                  </div>
                  <span className="text-[11px] text-muted-foreground">{i + 1}</span>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="Most active readers" description="Top 5 students by books borrowed">
          {mostActiveReaders.length === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-muted-foreground">No borrowed books yet.</p>
          ) : (
            <ul className="divide-y">
              {mostActiveReaders.map((item, i) => (
                <li key={i} className="flex items-center justify-between gap-3 px-5 py-3">
                  <div>
                    <p className="truncate text-sm font-semibold">{item.student}</p>
                    <p className="text-xs text-muted-foreground">{item.count} book{item.count === 1 ? "" : "s"}</p>
                  </div>
                  <span className="text-[11px] text-muted-foreground">{i + 1}</span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        <Panel title="Books by category" description="Collection breakdown">
          {Object.keys(categoryCounts).length === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-muted-foreground">No books in catalogue yet.</p>
          ) : (
            <ul className="divide-y">
              {Object.entries(categoryCounts).map(([category, count]) => (
                <li key={category} className="flex items-center justify-between gap-3 px-5 py-3">
                  <span>{category}</span>
                  <span className="text-[11px]">{count} title{count === 1 ? "" : "s"}</span>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="New arrivals" description="Recently added books">
          {books.length === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-muted-foreground">No books in catalogue yet. Add your first book to get started.</p>
          ) : (
            <ul className="divide-y">
              {books.slice(0, 5).map((b, i) => (
                <li key={b.title + "-" + b.isbn + "-" + i} className="flex items-center justify-between gap-3 px-5 py-3">
                  <div>
                    <p className="truncate text-sm font-semibold">{b.title}</p>
                    <p className="text-xs text-muted-foreground">{b.author || "—"} · {b.category}</p>
                  </div>
                  <span className="text-[11px]">{b.copiesAvailable} / {b.copiesTotal} available</span>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="Low stock alerts" description="Titles with 0 or 1 copy available">
          {lowStock.length === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-muted-foreground">All titles have 2+ copies available. No low-stock alerts.</p>
          ) : (
            <ul className="divide-y">
              {lowStock.map((b) => (
                <li key={b.id} className="flex items-center justify-between gap-3 px-5 py-3">
                  <div>
                    <p className="truncate text-sm font-semibold">{b.title}</p>
                    <p className="text-xs text-muted-foreground">{b.author || "—"}</p>
                  </div>
                  <span className="text-[11px] text-red-600 font-medium">⚠ {b.copiesAvailable} / {b.copiesTotal}</span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <div className="mt-8">
        <Panel title="Library Announcements" description="Library-only notices">
          {/* Library announcements - school-level announcements with audience filtered to library roles */}
          {/* TODO: Implement announcements table with library audience */}
          <p className="px-5 py-8 text-center text-sm text-muted-foreground">No library announcements yet. Add notices for borrowing rules, closing times, or new arrivals.</p>
        </Panel>
      </div>
    </div>
  );
}
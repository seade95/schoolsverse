"use server";

import { and, eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { getDb } from "@/db";
import * as s from "@/db/schema";
import { fail, formError, parseWith, succeed, type ActionState } from "@/lib/form";
import { assertPermission, getTenantContext, type TenantContext } from "@/lib/tenant";
import { canAccessPortal } from "@/lib/rbac";
import { bookSchema, clinicSchema, disciplineSchema, hostelSchema, inventorySchema, loanSchema, routeSchema } from "@/lib/validation";
import { audit } from "@/lib/audit";

async function admin(slug: string): Promise<TenantContext> {
  const ctx = await getTenantContext(slug);
  if (!ctx) throw new Error("School not found.");
  if (!ctx.user || !canAccessPortal(ctx.roles, "admin")) throw new Error("You do not have access to the admin portal.");
  return ctx;
}

/* --------------------------------- Library --------------------------------- */

async function libraryCtx(slug: string) {
  const ctx = await getTenantContext(slug);
  if (!ctx) throw new Error("School not found.");
  if (!ctx.user) throw new Error("User not authenticated.");
  return ctx;
}

export async function addBookAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const ctx = await libraryCtx(String(fd.get("slug") ?? ""));
    if (!ctx.can("library:manage")) throw new Error("You do not have permission to add books to the library.");
    const parsed = parseWith(bookSchema, { title: fd.get("title"), author: fd.get("author") ?? "", isbn: fd.get("isbn") ?? "", category: fd.get("category") ?? "", copiesTotal: fd.get("copiesTotal") || 1 });
    if (!parsed.ok) return parsed.state;
    const db = await getDb();
    const copies = parsed.data.copiesTotal ?? 1;
    await db.insert(s.libraryBooks).values({
      id: crypto.randomUUID(),
      schoolId: ctx.school.id,
      title: parsed.data.title,
      author: parsed.data.author ?? "",
      isbn: parsed.data.isbn ?? "",
      category: parsed.data.category ?? "General",
      copiesTotal: copies,
      copiesAvailable: copies,
    });
    revalidatePath(`/s/${ctx.school.slug}/librarian`);
    return succeed(`“${parsed.data.title}” added to the library (${copies} copies).`);
  } catch (err) {
    return formError(err);
  }
}

export async function issueLoanAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const ctx = await libraryCtx(String(fd.get("slug") ?? ""));
    if (!ctx.can("library:issue")) throw new Error("You do not have permission to issue books.");
    const parsed = parseWith(loanSchema, { bookId: fd.get("bookId"), studentId: fd.get("studentId"), dueAt: fd.get("dueAt") });
    if (!parsed.ok) return parsed.state;
    const db = await getDb();
    const book = (await db.select().from(s.libraryBooks).where(and(eq(s.libraryBooks.id, parsed.data.bookId), eq(s.libraryBooks.schoolId, ctx.school.id))).limit(1))[0];
    if (!book) return fail("Book not found.");
    if (book.copiesAvailable < 1) return fail("No copies of this book are currently available.");
    const student = (await db.select().from(s.students).where(and(eq(s.students.id, parsed.data.studentId), eq(s.students.schoolId, ctx.school.id))).limit(1))[0];
    if (!student) return fail("Student not found.");
    await db.insert(s.libraryLoans).values({ id: crypto.randomUUID(), schoolId: ctx.school.id, bookId: book.id, studentId: student.id, dueAt: parsed.data.dueAt, status: "borrowed" });
    await db.update(s.libraryBooks).set({ copiesAvailable: Math.max(0, book.copiesAvailable - 1) }).where(eq(s.libraryBooks.id, book.id));
    revalidatePath(`/s/${ctx.school.slug}/librarian`);
    return succeed(`“${book.title}” issued to ${student.firstName} ${student.lastName}, due ${parsed.data.dueAt}.`);
  } catch (err) {
    return formError(err);
  }
}

export async function returnLoanAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const ctx = await libraryCtx(String(fd.get("slug") ?? ""));
    if (!ctx.can("library:manage")) throw new Error("You do not have permission to return books.");
    const id = String(fd.get("id") ?? "");
    const db = await getDb();
    const loan = (await db.select().from(s.libraryLoans).where(and(eq(s.libraryLoans.id, id), eq(s.libraryLoans.schoolId, ctx.school.id), eq(s.libraryLoans.status, "borrowed"))).limit(1))[0];
    if (!loan) return fail("Loan not found or already returned.");
    await db.update(s.libraryLoans).set({ returnedAt: new Date(), status: "returned" }).where(eq(s.libraryLoans.id, loan.id));
    const book = (await db.select().from(s.libraryBooks).where(eq(s.libraryBooks.id, loan.bookId)).limit(1))[0];
    if (book) await db.update(s.libraryBooks).set({ copiesAvailable: Math.min(book.copiesTotal, book.copiesAvailable + 1) }).where(eq(s.libraryBooks.id, book.id));
    revalidatePath(`/s/${ctx.school.slug}/librarian`);
    return succeed("Book marked as returned.");
  } catch (err) {
    return formError(err);
  }
}

export async function approveRequestAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const ctx = await libraryCtx(String(fd.get("slug") ?? ""));
    if (!ctx.can("library:requests")) throw new Error("You do not have permission to approve book requests.");
    const requestId = String(fd.get("requestId") ?? "");
    const action = String(fd.get("action") ?? ""); // "approve" | "reject" | "ready"
    const db = await getDb();
    const request = (await db.select().from(s.libraryRequests).where(and(eq(s.libraryRequests.id, requestId), eq(s.libraryRequests.schoolId, ctx.school.id))).limit(1))[0];
    if (!request) return fail("Request not found.");
    const newStatus = action === "reject" ? "Rejected" : action === "ready" ? "Ready for pickup" : "Approved";
    await db.update(s.libraryRequests).set({ status: newStatus }).where(eq(s.libraryRequests.id, requestId));
    if (newStatus === "Ready for pickup") {
      // TODO: Send notification to student
    }
    revalidatePath(`/s/${ctx.school.slug}/librarian/requests`);
    return succeed(`Request ${newStatus.toLowerCase()}.`);
  } catch (err) {
    return formError(err);
  }
}

export async function recordFineAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const ctx = await libraryCtx(String(fd.get("slug") ?? ""));
    if (!ctx.can("library:settings")) throw new Error("You do not have permission to record fines.");
    const loanId = String(fd.get("loanId") ?? "");
    const amount = Number(fd.get("amount") ?? 0);
    const reason = String(fd.get("reason") ?? "Overdue").trim() || "Overdue";
    if (!loanId || !Number.isFinite(amount) || amount <= 0) return fail("Valid loan ID and amount required.");
    const db = await getDb();
    const loan = (await db.select().from(s.libraryLoans).where(and(eq(s.libraryLoans.id, loanId), eq(s.libraryLoans.schoolId, ctx.school.id))).limit(1))[0];
    if (!loan) return fail("Loan not found.");
    // Check if fine already exists for this loan
    const existing = (await db.select().from(s.libraryFines).where(and(eq(s.libraryFines.loanId, loanId), eq(s.libraryFines.schoolId, ctx.school.id))).limit(1))[0];
    if (existing) {
      await db.update(s.libraryFines).set({ amount, reason, status: "unpaid", paidAt: null }).where(eq(s.libraryFines.id, existing.id));
    } else {
      await db.insert(s.libraryFines).values({ id: crypto.randomUUID(), schoolId: ctx.school.id, loanId, studentId: loan.studentId, amount, reason, status: "unpaid" });
    }
    revalidatePath(`/s/${ctx.school.slug}/librarian/overdue`);
    return succeed(`Fine of ${ctx.school.currency ?? "NGN"} ${amount} recorded for loan ${loanId}.`);
  } catch (err) {
    return formError(err);
  }
}

/* -------------------------------- Inventory -------------------------------- */

export async function addInventoryAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const ctx = await admin(String(fd.get("slug") ?? ""));
    assertPermission(ctx, "operations:manage");
    const parsed = parseWith(inventorySchema, {
      name: fd.get("name"),
      category: fd.get("category") ?? "",
      quantity: fd.get("quantity") || 1,
      unitCost: fd.get("unitCost") || 0,
      location: fd.get("location") ?? "",
      condition: fd.get("condition") ?? "",
    });
    if (!parsed.ok) return parsed.state;
    const db = await getDb();
    await db.insert(s.inventoryItems).values({
      id: crypto.randomUUID(),
      schoolId: ctx.school.id,
      name: parsed.data.name,
      category: parsed.data.category ?? "General",
      quantity: parsed.data.quantity ?? 1,
      unitCost: parsed.data.unitCost ?? 0,
      location: parsed.data.location ?? "",
      condition: parsed.data.condition || "good",
    });
    revalidatePath(`/s/${ctx.school.slug}/admin/operations`);
    return succeed("Inventory item added.");
  } catch (err) {
    return formError(err);
  }
}

export async function addRouteAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const ctx = await admin(String(fd.get("slug") ?? ""));
    assertPermission(ctx, "operations:manage");
    const parsed = parseWith(routeSchema, {
      name: fd.get("name"),
      vehicle: fd.get("vehicle") ?? "",
      driverName: fd.get("driverName") ?? "",
      driverPhone: fd.get("driverPhone") ?? "",
      capacity: fd.get("capacity") || 15,
      stops: fd.get("stops") ?? "",
      fee: fd.get("fee") || 0,
    });
    if (!parsed.ok) return parsed.state;
    const db = await getDb();
    await db.insert(s.transportRoutes).values({
      id: crypto.randomUUID(),
      schoolId: ctx.school.id,
      name: parsed.data.name,
      vehicle: parsed.data.vehicle ?? "",
      driverName: parsed.data.driverName ?? "",
      driverPhone: parsed.data.driverPhone ?? "",
      capacity: parsed.data.capacity ?? 15,
      stopsJson: (parsed.data.stops ?? "").split(/[,\n]+/).map((x) => x.trim()).filter(Boolean),
      fee: parsed.data.fee ?? 0,
      isActive: true,
    });
    revalidatePath(`/s/${ctx.school.slug}/admin/operations`);
    return succeed("Transport route added.");
  } catch (err) {
    return formError(err);
  }
}

export async function addHostelAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const ctx = await admin(String(fd.get("slug") ?? ""));
    assertPermission(ctx, "operations:manage");
    const parsed = parseWith(hostelSchema, { name: fd.get("name"), gender: fd.get("gender"), capacity: fd.get("capacity") || 20 });
    if (!parsed.ok) return parsed.state;
    const db = await getDb();
    await db.insert(s.hostels).values({ id: crypto.randomUUID(), schoolId: ctx.school.id, name: parsed.data.name, gender: parsed.data.gender, capacity: parsed.data.capacity ?? 20 });
    revalidatePath(`/s/${ctx.school.slug}/admin/operations`);
    return succeed("Hostel added.");
  } catch (err) {
    return formError(err);
  }
}

export async function allocateHostelAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const ctx = await admin(String(fd.get("slug") ?? ""));
    assertPermission(ctx, "operations:manage");
    const hostelId = String(fd.get("hostelId") ?? "");
    const studentId = String(fd.get("studentId") ?? "");
    const bed = String(fd.get("bed") ?? "").trim();
    if (!hostelId || !studentId) return fail("Choose a hostel and a student.");
    const db = await getDb();
    const [hostel, student] = await Promise.all([
      db.select().from(s.hostels).where(and(eq(s.hostels.id, hostelId), eq(s.hostels.schoolId, ctx.school.id))).limit(1).then((r) => r[0]),
      db.select().from(s.students).where(and(eq(s.students.id, studentId), eq(s.students.schoolId, ctx.school.id))).limit(1).then((r) => r[0]),
    ]);
    if (!hostel || !student) return fail("Hostel or student not found.");
    if (hostel.gender !== "mixed" && hostel.gender !== student.gender) return fail(`${hostel.name} is a ${hostel.gender} hostel and cannot take ${student.firstName} (${student.gender}).`);
    const active = await db.select({ n: sql<number>`count(*)` }).from(s.hostelAllocations).where(and(eq(s.hostelAllocations.hostelId, hostel.id), eq(s.hostelAllocations.schoolId, ctx.school.id)));
    if (Number(active[0]?.n ?? 0) >= hostel.capacity) return fail(`${hostel.name} is full (${hostel.capacity} beds).`);
    const existing = (await db.select().from(s.hostelAllocations).where(and(eq(s.hostelAllocations.studentId, student.id), eq(s.hostelAllocations.schoolId, ctx.school.id))).limit(1))[0];
    if (existing) {
      await db.update(s.hostelAllocations).set({ hostelId: hostel.id, room: bed || existing.room }).where(eq(s.hostelAllocations.id, existing.id));
    } else {
      await db.insert(s.hostelAllocations).values({ id: crypto.randomUUID(), schoolId: ctx.school.id, hostelId: hostel.id, studentId: student.id, room: bed || "Room 1", bed: bed || "Bed 1", allocatedAt: new Date() });
    }
    revalidatePath(`/s/${ctx.school.slug}/admin/operations`);
    return succeed(`${student.firstName} ${student.lastName} allocated to ${hostel.name}.`);
  } catch (err) {
    return formError(err);
  }
}

/* ----------------------------- Health / Discipline ----------------------------- */

export async function addClinicVisitAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const ctx = await admin(String(fd.get("slug") ?? ""));
    assertPermission(ctx, "health:manage");
    const parsed = parseWith(clinicSchema, {
      studentId: fd.get("studentId"),
      visitDate: fd.get("visitDate"),
      complaint: fd.get("complaint"),
      diagnosis: fd.get("diagnosis") ?? "",
      treatment: fd.get("treatment") ?? "",
      temperature: fd.get("temperature") ?? "",
      attendedBy: fd.get("attendedBy") ?? "",
      followUp: fd.get("followUp") ?? "",
    });
    if (!parsed.ok) return parsed.state;
    const db = await getDb();
    const student = (await db.select({ id: s.students.id }).from(s.students).where(and(eq(s.students.id, parsed.data.studentId), eq(s.students.schoolId, ctx.school.id))).limit(1))[0];
    if (!student) return fail("Student not found.");
    await db.insert(s.clinicVisits).values({ id: crypto.randomUUID(), schoolId: ctx.school.id, studentId: student.id, visitDate: parsed.data.visitDate, complaint: parsed.data.complaint, diagnosis: parsed.data.diagnosis ?? "", treatment: parsed.data.treatment ?? "", temperature: parsed.data.temperature ?? "", attendedBy: parsed.data.attendedBy ?? "", followUp: parsed.data.followUp ?? "" });
    await audit({ schoolId: ctx.school.id, actorUserId: ctx.user!.id, actorRole: ctx.activeRole ?? "", action: "clinic.visit_recorded", resourceType: "student", resourceId: student.id });
    revalidatePath(`/s/${ctx.school.slug}/admin/health`);
    return succeed("Clinic visit recorded.");
  } catch (err) {
    return formError(err);
  }
}

export async function addDisciplineAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const ctx = await admin(String(fd.get("slug") ?? ""));
    assertPermission(ctx, "discipline:manage");
    const parsed = parseWith(disciplineSchema, {
      studentId: fd.get("studentId"),
      incidentDate: fd.get("incidentDate"),
      category: fd.get("category") ?? "",
      description: fd.get("description"),
      actionTaken: fd.get("actionTaken") ?? "",
      severity: fd.get("severity") || "low",
      reportedBy: fd.get("reportedBy") ?? "",
    });
    if (!parsed.ok) return parsed.state;
    const db = await getDb();
    const student = (await db.select({ id: s.students.id }).from(s.students).where(and(eq(s.students.id, parsed.data.studentId), eq(s.students.schoolId, ctx.school.id))).limit(1))[0];
    if (!student) return fail("Student not found.");
    await db.insert(s.disciplineRecords).values({ id: crypto.randomUUID(), schoolId: ctx.school.id, studentId: student.id, incidentDate: parsed.data.incidentDate, category: parsed.data.category ?? "Conduct", description: parsed.data.description, actionTaken: parsed.data.actionTaken ?? "", severity: parsed.data.severity ?? "low", reportedBy: parsed.data.reportedBy ?? ctx.user!.name });
    await audit({ schoolId: ctx.school.id, actorUserId: ctx.user!.id, actorRole: ctx.activeRole ?? "", action: "discipline.recorded", resourceType: "student", resourceId: student.id });
    revalidatePath(`/s/${ctx.school.slug}/admin/health`);
    return succeed("Discipline record saved.");
  } catch (err) {
    return formError(err);
  }
}

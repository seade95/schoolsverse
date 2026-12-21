import { and, asc, desc, eq } from "drizzle-orm";
import { Bus, Building2, BedDouble, PackagePlus, Plus } from "lucide-react";
import { getDb } from "@/db";
import * as s from "@/db/schema";
import { requirePortal } from "@/lib/tenant";
import { addHostelAction, addInventoryAction, addRouteAction, allocateHostelAction } from "@/actions/operations";
import { PageHeader } from "@/components/ui/misc";
import { Field, Input, Select, Textarea } from "@/components/ui/fields";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { Collapsible, EmptyRow, Panel, Pill, Table, TableWrap, Td, Th, Tr } from "@/components/portal/ui";
import { formatDate, formatMoney } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function AdminOperationsPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const ctx = await requirePortal(slug, "admin");
  const db = await getDb();
  const schoolId = ctx.school.id;
  const currency = ctx.school.currency || "NGN";
  const canManage = ctx.can("operations:manage");

  const [inventory, routes, hostels, allocations, students] = await Promise.all([
    db.select().from(s.inventoryItems).where(eq(s.inventoryItems.schoolId, schoolId)).orderBy(asc(s.inventoryItems.name)),
    db.select().from(s.transportRoutes).where(eq(s.transportRoutes.schoolId, schoolId)).orderBy(asc(s.transportRoutes.name)),
    db.select().from(s.hostels).where(eq(s.hostels.schoolId, schoolId)).orderBy(asc(s.hostels.name)),
    db
      .select({ a: s.hostelAllocations, hostelName: s.hostels.name, firstName: s.students.firstName, lastName: s.students.lastName, gender: s.students.gender, admissionNumber: s.students.admissionNumber })
      .from(s.hostelAllocations)
      .innerJoin(s.hostels, eq(s.hostels.id, s.hostelAllocations.hostelId))
      .innerJoin(s.students, eq(s.students.id, s.hostelAllocations.studentId))
      .where(eq(s.hostelAllocations.schoolId, schoolId))
      .orderBy(desc(s.hostelAllocations.allocatedAt))
      .limit(200),
    db.select({ id: s.students.id, firstName: s.students.firstName, lastName: s.students.lastName, gender: s.students.gender, admissionNumber: s.students.admissionNumber }).from(s.students).where(and(eq(s.students.schoolId, schoolId), eq(s.students.status, "active"))).orderBy(asc(s.students.lastName)).limit(1000),
  ]);

  const inventoryValue = inventory.reduce((a, i) => a + i.quantity * i.unitCost, 0);

  return (
    <div className="space-y-6">
      <PageHeader title="Operations" description={`Inventory worth ${formatMoney(inventoryValue, currency)} · ${routes.length} transport route${routes.length === 1 ? "" : "s"} · ${hostels.length} hostel${hostels.length === 1 ? "" : "s"} · ${allocations.length} boarder${allocations.length === 1 ? "" : "s"}`} />

      {canManage ? (
        <div className="grid gap-4 xl:grid-cols-2">
          <Collapsible summary={<span className="inline-flex items-center gap-2"><PackagePlus className="h-4 w-4" /> Add inventory item</span>}>
            <ActionForm action={addInventoryAction} resetOnSuccess>
              <input type="hidden" name="slug" value={slug} />
              <div className="grid gap-4 sm:grid-cols-3">
                <Field label="Item name" required><Input name="name" required placeholder="Laboratory microscope" /></Field>
                <Field label="Category"><Input name="category" placeholder="Laboratory" /></Field>
                <Field label="Quantity" required><Input type="number" name="quantity" min={0} defaultValue={1} required /></Field>
                <Field label="Unit cost (₦)"><Input type="number" name="unitCost" min={0} defaultValue={0} /></Field>
                <Field label="Location"><Input name="location" placeholder="Science block" /></Field>
                <Field label="Condition">
                  <Select name="condition" defaultValue="good">
                    <option value="new">New</option>
                    <option value="good">Good</option>
                    <option value="fair">Fair</option>
                    <option value="needs_repair">Needs repair</option>
                  </Select>
                </Field>
              </div>
              <SubmitButton variant="brand">Add to inventory</SubmitButton>
            </ActionForm>
          </Collapsible>

          <Collapsible summary={<span className="inline-flex items-center gap-2"><Bus className="h-4 w-4" /> Add transport route</span>}>
            <ActionForm action={addRouteAction} resetOnSuccess>
              <input type="hidden" name="slug" value={slug} />
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Route name" required><Input name="name" required placeholder="Route A — Lekki Phase 1" /></Field>
                <Field label="Vehicle"><Input name="vehicle" placeholder="14-seater bus, LSD-234-AB" /></Field>
                <Field label="Driver name"><Input name="driverName" placeholder="Mr. Bello" /></Field>
                <Field label="Driver phone"><Input name="driverPhone" placeholder="0803…" /></Field>
                <Field label="Capacity"><Input type="number" name="capacity" min={1} defaultValue={15} /></Field>
                <Field label="Term fee (₦)"><Input type="number" name="fee" min={0} defaultValue={0} /></Field>
              </div>
              <Field label="Stops" hint="Separate stops with commas or new lines."><Textarea name="stops" rows={2} placeholder="Admiralty Way, Ikate, Chevron" /></Field>
              <SubmitButton variant="brand">Add route</SubmitButton>
            </ActionForm>
          </Collapsible>

          <Collapsible summary={<span className="inline-flex items-center gap-2"><Building2 className="h-4 w-4" /> Add hostel</span>}>
            <ActionForm action={addHostelAction} resetOnSuccess>
              <input type="hidden" name="slug" value={slug} />
              <div className="grid gap-4 sm:grid-cols-3">
                <Field label="Hostel name" required><Input name="name" required placeholder="Kings Hostel" /></Field>
                <Field label="Gender" required>
                  <Select name="gender" required defaultValue="">
                    <option value="" disabled>Select…</option>
                    <option value="male">Boys (male)</option>
                    <option value="female">Girls (female)</option>
                    <option value="mixed">Mixed</option>
                  </Select>
                </Field>
                <Field label="Capacity (beds)" required><Input type="number" name="capacity" min={1} defaultValue={20} required /></Field>
              </div>
              <SubmitButton variant="brand">Add hostel</SubmitButton>
            </ActionForm>
          </Collapsible>

          <Collapsible summary={<span className="inline-flex items-center gap-2"><BedDouble className="h-4 w-4" /> Allocate a student to a hostel</span>}>
            <ActionForm action={allocateHostelAction} resetOnSuccess>
              <input type="hidden" name="slug" value={slug} />
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Hostel" required>
                  <Select name="hostelId" required defaultValue="">
                    <option value="" disabled>Select…</option>
                    {hostels.map((h) => (
                      <option key={h.id} value={h.id}>{h.name} ({h.gender}, {h.capacity} beds)</option>
                    ))}
                  </Select>
                </Field>
                <Field label="Student" required>
                  <Select name="studentId" required defaultValue="">
                    <option value="" disabled>Select…</option>
                    {students.map((st) => (
                      <option key={st.id} value={st.id}>{st.lastName} {st.firstName} ({st.gender === "female" ? "F" : "M"}) — {st.admissionNumber}</option>
                    ))}
                  </Select>
                </Field>
                <Field label="Room / bed label" className="sm:col-span-2"><Input name="bed" placeholder="Room 4 · Bed B" /></Field>
              </div>
              <SubmitButton variant="brand">Allocate bed</SubmitButton>
            </ActionForm>
          </Collapsible>
        </div>
      ) : null}

      <div className="grid gap-6 xl:grid-cols-2">
        <Panel title={`Inventory (${inventory.length})`}>
          <TableWrap>
            <Table>
              <thead><tr><Th>Item</Th><Th>Category</Th><Th>Qty</Th><Th>Unit cost</Th><Th>Location</Th><Th>Condition</Th></tr></thead>
              <tbody>
                {inventory.length === 0 ? (
                  <EmptyRow colSpan={6}>No inventory items recorded.</EmptyRow>
                ) : (
                  inventory.map((i) => (
                    <Tr key={i.id}>
                      <Td className="font-semibold">{i.name}</Td>
                      <Td>{i.category}</Td>
                      <Td className={i.quantity <= 2 ? "font-bold text-rose-600" : ""}>{i.quantity}</Td>
                      <Td>{formatMoney(i.unitCost, currency)}</Td>
                      <Td>{i.location || "—"}</Td>
                      <Td className="capitalize">{i.condition.replace(/_/g, " ")}</Td>
                    </Tr>
                  ))
                )}
              </tbody>
            </Table>
          </TableWrap>
        </Panel>

        <Panel title={`Transport routes (${routes.length})`}>
          <TableWrap>
            <Table>
              <thead><tr><Th>Route</Th><Th>Vehicle / driver</Th><Th>Stops</Th><Th>Capacity</Th><Th>Fee</Th></tr></thead>
              <tbody>
                {routes.length === 0 ? (
                  <EmptyRow colSpan={5}>No school transport routes yet.</EmptyRow>
                ) : (
                  routes.map((r) => (
                    <Tr key={r.id}>
                      <Td className="font-semibold">{r.name}</Td>
                      <Td>
                        <p>{r.vehicle || "—"}</p>
                        <p className="text-xs text-muted-foreground">{r.driverName} {r.driverPhone ? `· ${r.driverPhone}` : ""}</p>
                      </Td>
                      <Td className="max-w-[220px] text-xs text-muted-foreground">{(r.stopsJson ?? []).join(", ") || "—"}</Td>
                      <Td>{r.capacity}</Td>
                      <Td>{formatMoney(r.fee, currency)}</Td>
                    </Tr>
                  ))
                )}
              </tbody>
            </Table>
          </TableWrap>
        </Panel>
      </div>

      <Panel title={`Boarding houses (${hostels.length})`} description={`${allocations.length} allocated bed${allocations.length === 1 ? "" : "s"}`}>
        <div className="grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-4">
          {hostels.map((h) => {
            const used = allocations.filter((a) => a.a.hostelId === h.id).length;
            return (
              <div key={h.id} className="rounded-2xl border p-4">
                <p className="font-bold">{h.name}</p>
                <p className="text-xs capitalize text-muted-foreground">{h.gender} hostel</p>
                <p className="mt-2 text-sm font-semibold">{used} / {h.capacity} beds</p>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted">
                  <div className="h-full rounded-full bg-[hsl(var(--brand))]" style={{ width: `${Math.min(100, h.capacity ? (used / h.capacity) * 100 : 0)}%` }} />
                </div>
              </div>
            );
          })}
          {hostels.length === 0 ? <p className="text-sm text-muted-foreground sm:col-span-2 lg:col-span-4">No hostels configured. Add a boarding house above if your school runs a boarding facility.</p> : null}
        </div>
        {allocations.length ? (
          <TableWrap>
            <Table>
              <thead><tr><Th>Student</Th><Th>Hostel</Th><Th>Room</Th><Th>Bed</Th><Th>Allocated</Th></tr></thead>
              <tbody>
                {allocations.map(({ a, hostelName, firstName, lastName, admissionNumber }) => (
                  <Tr key={a.id}>
                    <Td>
                      <p className="font-semibold">{lastName} {firstName}</p>
                      <p className="font-mono text-[11px] text-muted-foreground">{admissionNumber}</p>
                    </Td>
                    <Td>{hostelName}</Td>
                    <Td>{a.room}</Td>
                    <Td>{a.bed}</Td>
                    <Td className="text-xs text-muted-foreground">{formatDate(a.allocatedAt)}</Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
          </TableWrap>
        ) : null}
      </Panel>
    </div>
  );
}

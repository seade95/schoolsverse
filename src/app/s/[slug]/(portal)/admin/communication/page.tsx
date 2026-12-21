import { desc, eq } from "drizzle-orm";
import { CalendarPlus, Mail, Megaphone, Plus } from "lucide-react";
import { getDb } from "@/db";
import * as s from "@/db/schema";
import { requirePortal } from "@/lib/tenant";
import { ROLE_LABELS, type Role } from "@/lib/rbac";
import { listArms } from "@/lib/school-queries";
import { createAnnouncementAction, deleteAnnouncementAction, deleteEventAction, markContactHandledAction, saveEventAction } from "@/actions/content";
import { PageHeader } from "@/components/ui/misc";
import { Checkbox, Field, Input, Select, Textarea } from "@/components/ui/fields";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { Collapsible, EmptyRow, Panel, Pill, Table, TableWrap, Td, Th, Tr } from "@/components/portal/ui";
import { InlineAction } from "@/components/portal/form-bits";
import { formatDateTime } from "@/lib/utils";

export const dynamic = "force-dynamic";

const AUDIENCE_ROLES: Role[] = ["parent", "student", "teacher", "principal", "vice_principal", "bursar", "registrar", "librarian", "school_admin"];

export default async function AdminCommunicationPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const ctx = await requirePortal(slug, "admin");
  const db = await getDb();
  const schoolId = ctx.school.id;
  const canManage = ctx.can("communication:manage");

  const [announcements, events, contacts, arms] = await Promise.all([
    db.select().from(s.announcements).where(eq(s.announcements.schoolId, schoolId)).orderBy(desc(s.announcements.pinned), desc(s.announcements.publishedAt)).limit(100),
    db.select().from(s.events).where(eq(s.events.schoolId, schoolId)).orderBy(desc(s.events.startsAt)).limit(100),
    db.select().from(s.contactMessages).where(eq(s.contactMessages.schoolId, schoolId)).orderBy(desc(s.contactMessages.createdAt)).limit(100),
    listArms(db, schoolId),
  ]);
  const armName = new Map(arms.map((a) => [a.id, a.label]));
  const unhandled = contacts.filter((c) => !c.handledAt).length;
  const now = new Date();

  return (
    <div className="space-y-6">
      <PageHeader title="Communication" description={`Announcements, events and website enquiries · ${unhandled} unhandled enquir${unhandled === 1 ? "y" : "ies"}`} />

      {canManage ? (
        <div className="grid gap-4 xl:grid-cols-2">
          <Collapsible summary={<span className="inline-flex items-center gap-2"><Megaphone className="h-4 w-4" /> Publish an announcement</span>}>
            <ActionForm action={createAnnouncementAction} resetOnSuccess>
              <input type="hidden" name="slug" value={slug} />
              <Field label="Title" required><Input name="title" required placeholder="Mid-term break" /></Field>
              <Field label="Message" required><Textarea name="body" rows={4} required placeholder="School closes on Friday…" /></Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Target class arm" hint="Leave empty to reach everyone selected below.">
                  <Select name="armId" defaultValue="">
                    <option value="">Whole school</option>
                    {arms.map((a) => (
                      <option key={a.id} value={a.id}>{a.label}</option>
                    ))}
                  </Select>
                </Field>
                <label className="flex items-end gap-2 pb-3 text-sm"><Checkbox name="pinned" /> Pin to top</label>
              </div>
              <fieldset>
                <legend className="mb-2 text-sm font-medium">Audience roles (when no class arm is chosen)</legend>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {AUDIENCE_ROLES.map((r) => (
                    <label key={r} className="flex items-center gap-2 text-xs">
                      <Checkbox name="audienceRoles" value={r} defaultChecked={r === "parent" || r === "teacher" || r === "student"} /> {ROLE_LABELS[r]}
                    </label>
                  ))}
                </div>
              </fieldset>
              <SubmitButton variant="brand">Publish & notify</SubmitButton>
            </ActionForm>
          </Collapsible>

          <Collapsible summary={<span className="inline-flex items-center gap-2"><CalendarPlus className="h-4 w-4" /> Add a school event</span>}>
            <ActionForm action={saveEventAction} resetOnSuccess>
              <input type="hidden" name="slug" value={slug} />
              <Field label="Event title" required><Input name="title" required placeholder="Annual Speech & Prize Giving Day" /></Field>
              <Field label="Description"><Textarea name="description" rows={3} /></Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Starts" required><Input type="datetime-local" name="startsAt" required /></Field>
                <Field label="Ends"><Input type="datetime-local" name="endsAt" /></Field>
                <Field label="Location"><Input name="location" placeholder="School hall" /></Field>
                <Field label="Cover image URL"><Input name="coverImage" placeholder="/images/… or https://…" /></Field>
                <Field label="Audience">
                  <Select name="audience" defaultValue="all">
                    <option value="all">Everyone</option>
                    <option value="parents">Parents</option>
                    <option value="students">Students</option>
                    <option value="staff">Staff</option>
                  </Select>
                </Field>
              </div>
              <SubmitButton variant="brand">Add event</SubmitButton>
            </ActionForm>
          </Collapsible>
        </div>
      ) : null}

      <Panel title={`Announcements (${announcements.length})`}>
        {announcements.length === 0 ? (
          <p className="px-5 py-10 text-center text-sm text-muted-foreground">No announcements yet. Publish one above — recipients get an instant in-app notification.</p>
        ) : (
          <ul className="divide-y">
            {announcements.map((a) => (
              <li key={a.id} className="flex flex-col gap-2 px-5 py-4 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    {a.pinned ? <Pill tone="amber">Pinned</Pill> : null}
                    <p className="text-sm font-bold">{a.title}</p>
                    <span className="text-[11px] text-muted-foreground">{formatDateTime(a.publishedAt)}</span>
                  </div>
                  <p className="mt-1 whitespace-pre-line text-sm text-muted-foreground">{a.body}</p>
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    Audience: {a.armId ? armName.get(a.armId) ?? "Class arm" : a.audienceRolesJson.length ? a.audienceRolesJson.map((r) => ROLE_LABELS[r as Role] ?? r).join(", ") : "Everyone"}
                  </p>
                </div>
                {canManage ? <InlineAction action={deleteAnnouncementAction} fields={{ slug, id: a.id }} label="Delete" variant="ghost" /> : null}
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <Panel title={`Events (${events.length})`}>
        <TableWrap>
          <Table>
            <thead><tr><Th>Event</Th><Th>Starts</Th><Th>Location</Th><Th>Audience</Th>{canManage ? <Th /> : null}</tr></thead>
            <tbody>
              {events.length === 0 ? (
                <EmptyRow colSpan={canManage ? 5 : 4}>No events on the calendar.</EmptyRow>
              ) : (
                events.map((e) => (
                  <Tr key={e.id}>
                    <Td>
                      <p className="font-semibold">{e.title}</p>
                      <p className="max-w-md truncate text-xs text-muted-foreground">{e.description}</p>
                    </Td>
                    <Td className="whitespace-nowrap text-xs">
                      {formatDateTime(e.startsAt)}
                      {e.startsAt < now ? <Pill tone="slate" className="ml-2">Past</Pill> : <Pill tone="blue" className="ml-2">Upcoming</Pill>}
                    </Td>
                    <Td>{e.location || "—"}</Td>
                    <Td className="capitalize">{e.audience}</Td>
                    {canManage ? (
                      <Td className="text-right">
                        <InlineAction action={deleteEventAction} fields={{ slug, id: e.id }} label="Delete" variant="ghost" />
                      </Td>
                    ) : null}
                  </Tr>
                ))
              )}
            </tbody>
          </Table>
        </TableWrap>
      </Panel>

      <Panel title={`Website enquiries (${contacts.length})`} description={`${unhandled} awaiting response`}>
        {contacts.length === 0 ? (
          <p className="px-5 py-10 text-center text-sm text-muted-foreground">No enquiries from the contact form yet.</p>
        ) : (
          <ul className="divide-y">
            {contacts.map((c) => (
              <li key={c.id} className="flex flex-col gap-2 px-5 py-4 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-bold">{c.subject || "Enquiry"}</p>
                    {c.handledAt ? <Pill tone="green">Handled</Pill> : <Pill tone="amber">New</Pill>}
                    <span className="text-[11px] text-muted-foreground">{formatDateTime(c.createdAt)}</span>
                  </div>
                  <p className="mt-1 whitespace-pre-line text-sm text-muted-foreground">{c.message}</p>
                  <p className="mt-1 inline-flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                    <Mail className="h-3.5 w-3.5" /> {c.name} · <a className="underline" href={`mailto:${c.email}`}>{c.email}</a> {c.phone ? `· ${c.phone}` : ""}
                  </p>
                </div>
                {!c.handledAt && ctx.can("communication:read") ? (
                  <InlineAction action={markContactHandledAction} fields={{ slug, id: c.id }} label="Mark handled" variant="outline" />
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}

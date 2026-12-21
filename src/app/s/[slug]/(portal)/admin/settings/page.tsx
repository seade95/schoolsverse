import { and, asc, desc, eq } from "drizzle-orm";
import { CalendarRange, Palette, Settings2, School, ToggleRight } from "lucide-react";
import { getDb } from "@/db";
import * as s from "@/db/schema";
import { requirePortal } from "@/lib/tenant";
import { LEVELS, MODULES } from "@/lib/levels";
import { saveSessionAction, setCurrentTermAction, updateBrandingAction, updateMemberRolesAction, updateModulesAction, updateSchoolSettingsAction } from "@/actions/settings";
import { PageHeader } from "@/components/ui/misc";
import { Field, Input, Select } from "@/components/ui/fields";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { Collapsible, EmptyRow, Panel, Pill, Table, TableWrap, Td, Th, Tr, pretty } from "@/components/portal/ui";
import { InlineAction } from "@/components/portal/form-bits";
import { formatDate } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function AdminSettingsPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const ctx = await requirePortal(slug, "admin");
  const db = await getDb();
  const school = ctx.school;
  const canUpdate = ctx.can("school:update");
  const canModules = ctx.can("settings:manage");
  const canAcademics = ctx.can("academics:manage");

  const [sessions, termsList, history] = await Promise.all([
    db.select().from(s.academicSessions).where(eq(s.academicSessions.schoolId, school.id)).orderBy(desc(s.academicSessions.startDate)),
    db.select().from(s.terms).where(eq(s.terms.schoolId, school.id)).orderBy(desc(s.terms.startDate)),
    db.select().from(s.slugHistory).where(eq(s.slugHistory.schoolId, school.id)).orderBy(desc(s.slugHistory.createdAt)),
  ]);
  const sessionName = new Map(sessions.map((x) => [x.id, x.name]));
  const modules = (school.modulesJson ?? {}) as Record<string, boolean>;
  const enabledLevels = ctx.levels;
  void updateMemberRolesAction;

  return (
    <div className="space-y-6">
      <PageHeader title="School settings" description="School profile, web address, branding, enabled modules and academic calendar." />

      <div className="grid gap-6 xl:grid-cols-2">
        {canUpdate ? (
          <Collapsible summary={<span className="inline-flex items-center gap-2"><School className="h-4 w-4" /> School details & web address</span>} open>
            <ActionForm action={updateSchoolSettingsAction}>
              <input type="hidden" name="slug" value={slug} />
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="School name" required className="sm:col-span-2"><Input name="name" defaultValue={school.name} required /></Field>
                <Field label="Motto"><Input name="motto" defaultValue={school.motto} /></Field>
                <Field label="Phone"><Input name="phone" defaultValue={school.phone} placeholder="0803…" /></Field>
                <Field label="Email"><Input type="email" name="email" defaultValue={school.email} /></Field>
                <Field label="City"><Input name="city" defaultValue={school.city} /></Field>
                <Field label="State"><Input name="state" defaultValue={school.state} /></Field>
                <Field label="Address" className="sm:col-span-2"><Input name="address" defaultValue={school.address} /></Field>
              </div>
              <Field label="Portal web address" hint="Changing the address keeps a permanent redirect from the old one.">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs text-muted-foreground">/s/</span>
                  <Input name="slug" defaultValue={school.slug} pattern="[a-z0-9-]+" />
                </div>
              </Field>
              <SubmitButton variant="brand">Save school details</SubmitButton>
            </ActionForm>
          </Collapsible>
        ) : null}

        {canUpdate ? (
          <Collapsible summary={<span className="inline-flex items-center gap-2"><Palette className="h-4 w-4" /> Branding & colours</span>}>
            <ActionForm action={updateBrandingAction}>
              <input type="hidden" name="slug" value={slug} />
              <div className="grid gap-4 sm:grid-cols-3">
                <Field label="Primary colour" required>
                  <div className="flex items-center gap-2">
                    <input type="color" name="primaryColor" defaultValue={school.primaryColor} className="h-10 w-12 cursor-pointer rounded-lg border bg-background p-1" />
                    <Input defaultValue={school.primaryColor} readOnly className="font-mono text-xs" aria-label="Primary colour hex" />
                  </div>
                </Field>
                <Field label="Secondary colour" required>
                  <div className="flex items-center gap-2">
                    <input type="color" name="secondaryColor" defaultValue={school.secondaryColor} className="h-10 w-12 cursor-pointer rounded-lg border bg-background p-1" />
                    <Input defaultValue={school.secondaryColor} readOnly className="font-mono text-xs" aria-label="Secondary colour hex" />
                  </div>
                </Field>
                <Field label="Accent colour" required>
                  <div className="flex items-center gap-2">
                    <input type="color" name="accentColor" defaultValue={school.accentColor} className="h-10 w-12 cursor-pointer rounded-lg border bg-background p-1" />
                    <Input defaultValue={school.accentColor} readOnly className="font-mono text-xs" aria-label="Accent colour hex" />
                  </div>
                </Field>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Tagline / motto"><Input name="tagline" defaultValue={school.motto} /></Field>
                <Field label="Logo URL" hint="Use a path like /images/logo.png or an https URL."><Input name="logoUrl" defaultValue={school.logoUrl ?? ""} /></Field>
                <Field label="Favicon URL"><Input name="faviconUrl" defaultValue={school.faviconUrl ?? ""} /></Field>
              </div>
              <SubmitButton variant="brand">Save branding</SubmitButton>
            </ActionForm>
          </Collapsible>
        ) : null}
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        {canModules ? (
          <Collapsible summary={<span className="inline-flex items-center gap-2"><ToggleRight className="h-4 w-4" /> Enabled modules</span>} open>
            <ActionForm action={updateModulesAction}>
              <input type="hidden" name="slug" value={slug} />
              <div className="grid gap-2 sm:grid-cols-2">
                {MODULES.map((m) => (
                  <label key={m.key} className="flex items-start gap-3 rounded-xl border p-3">
                    <input type="checkbox" name={`module_${m.key}`} defaultChecked={modules[m.key] ?? m.defaultEnabled} className="mt-0.5 h-4 w-4 accent-[hsl(var(--brand))]" />
                    <span>
                      <span className="block text-sm font-semibold">{m.label}</span>
                      <span className="block text-xs text-muted-foreground">{m.description}</span>
                    </span>
                  </label>
                ))}
              </div>
              <SubmitButton variant="brand">Save modules</SubmitButton>
            </ActionForm>
          </Collapsible>
        ) : null}

        <div className="space-y-4">
          <Panel title="Levels offered" description="Levels drive classes, grading, report cards and fees.">
            <div className="flex flex-wrap gap-2 p-5">
              {enabledLevels.map((l) => (
                <Pill key={l} tone="brand">{LEVELS[l].label}</Pill>
              ))}
            </div>
          </Panel>
          <Panel title="Grading weights" description="Used when computing CA and exam totals.">
            <div className="grid grid-cols-3 gap-3 p-5 text-center">
              {(["ca1", "ca2", "exam"] as const).map((k) => (
                <div key={k} className="rounded-xl border p-3">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{k === "exam" ? "Exam" : k.toUpperCase()}</p>
                  <p className="mt-1 text-lg font-extrabold">{Number(school.weightsJson?.[k] ?? 0)}%</p>
                </div>
              ))}
            </div>
          </Panel>
          <Panel title="Former web addresses" description="Old addresses permanently redirect here with a 301.">
            {history.length === 0 ? (
              <p className="px-5 py-6 text-center text-sm text-muted-foreground">No previous web addresses.</p>
            ) : (
              <ul className="divide-y text-sm">
                {history.map((h) => (
                  <li key={h.id} className="flex items-center justify-between px-5 py-2.5">
                    <span className="font-mono text-xs">/s/{h.oldSlug}</span>
                    <span className="text-xs text-muted-foreground">{formatDate(h.createdAt)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      </div>

      <Panel
        title="Academic sessions & terms"
        description={`Current term: ${termsList.find((t) => t.isCurrent) ? `${sessionName.get(termsList.find((t) => t.isCurrent)!.sessionId) ?? ""} — ${termsList.find((t) => t.isCurrent)!.name}` : "not set"}`}
        actions={<Pill tone={termsList.some((t) => t.isCurrent) ? "green" : "amber"}>{termsList.some((t) => t.isCurrent) ? "Active" : "Set a current term"}</Pill>}
      >
        {canAcademics ? (
          <div className="border-b p-5">
            <Collapsible summary={<span className="inline-flex items-center gap-2"><CalendarRange className="h-4 w-4" /> Create an academic session</span>} tone="plain">
              <ActionForm action={saveSessionAction} resetOnSuccess>
                <input type="hidden" name="slug" value={slug} />
                <div className="grid gap-4 sm:grid-cols-3">
                  <Field label="Session name" required hint="Format YYYY/YYYY"><Input name="name" placeholder="2026/2027" pattern="\d{4}/\d{4}" required /></Field>
                  <Field label="Start date" required><Input type="date" name="startDate" required /></Field>
                  <Field label="End date" required><Input type="date" name="endDate" required /></Field>
                </div>
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" name="isCurrent" className="h-4 w-4 accent-[hsl(var(--brand))]" /> Make this the current session (terms auto-split)
                </label>
                <SubmitButton variant="brand">Create session & 3 terms</SubmitButton>
              </ActionForm>
            </Collapsible>
          </div>
        ) : null}
        <TableWrap>
          <Table>
            <thead>
              <tr><Th>Session</Th><Th>Term</Th><Th>Start</Th><Th>End</Th><Th>Status</Th>{canAcademics ? <Th /> : null}</tr>
            </thead>
            <tbody>
              {termsList.length === 0 ? (
                <EmptyRow colSpan={canAcademics ? 6 : 5}>No academic sessions yet. Create one above so teachers can record attendance and results.</EmptyRow>
              ) : (
                termsList.map((t) => (
                  <Tr key={t.id}>
                    <Td className="font-semibold">{sessionName.get(t.sessionId) ?? "—"}</Td>
                    <Td>{t.name}</Td>
                    <Td className="text-xs">{formatDate(t.startDate)}</Td>
                    <Td className="text-xs">{formatDate(t.endDate)}</Td>
                    <Td>{t.isCurrent ? <Pill tone="green">Current term</Pill> : <Pill tone="slate">{pretty("inactive")}</Pill>}</Td>
                    {canAcademics ? (
                      <Td className="text-right">
                        {!t.isCurrent ? (
                          <InlineAction action={setCurrentTermAction} fields={{ slug, termId: t.id }} label="Set as current" variant="outline" size="sm" />
                        ) : null}
                      </Td>
                    ) : null}
                  </Tr>
                ))
              )}
            </tbody>
          </Table>
        </TableWrap>
      </Panel>

      <div className="flex items-start gap-2 rounded-2xl border bg-muted/30 p-4 text-xs text-muted-foreground">
        <Settings2 className="mt-0.5 h-4 w-4 shrink-0" />
        <p>
          Need help with your account, billing or data? Visit the <a className="font-semibold text-foreground underline" href={`/s/${slug}/admin/billing`}>Subscription & billing</a> page to contact support.
          {ctx.roles.includes("school_admin") ? " Staff portal roles are managed under Users & roles." : ""}
        </p>
      </div>
    </div>
  );
}

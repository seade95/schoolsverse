import Link from "next/link";
import { and, asc, desc, eq } from "drizzle-orm";
import { FileText, Globe2, ImagePlus, MessageSquareQuote, Pencil, Plus, HelpCircle } from "lucide-react";
import { getDb } from "@/db";
import * as s from "@/db/schema";
import { requirePortal } from "@/lib/tenant";
import { addFaqAction, addGalleryAction, addTestimonialAction, deleteFaqAction, deleteGalleryAction, deleteNewsAction, deleteTestimonialAction, saveCmsAction, saveNewsAction } from "@/actions/content";
import { PageHeader } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, Input, Select, Textarea } from "@/components/ui/fields";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { Collapsible, EmptyRow, Panel, Pill, Table, TableWrap, Td, Th, Tr, statusTone } from "@/components/portal/ui";
import { InlineAction } from "@/components/portal/form-bits";
import { formatDate } from "@/lib/utils";

export const dynamic = "force-dynamic";

type Sec = { contentJson?: Record<string, unknown>; isPublished?: boolean } | undefined;

export default async function AdminCmsPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ edit?: string }>;
}) {
  const { slug } = await params;
  const sp = await searchParams;
  const ctx = await requirePortal(slug, "admin");
  const db = await getDb();
  const schoolId = ctx.school.id;

  const [cmsRows, news, gallery, testimonials, faqs] = await Promise.all([
    db.select().from(s.cmsContent).where(eq(s.cmsContent.schoolId, schoolId)),
    db.select().from(s.newsPosts).where(eq(s.newsPosts.schoolId, schoolId)).orderBy(desc(s.newsPosts.createdAt)),
    db.select().from(s.galleryItems).where(eq(s.galleryItems.schoolId, schoolId)).orderBy(asc(s.galleryItems.sortOrder)),
    db.select().from(s.testimonials).where(eq(s.testimonials.schoolId, schoolId)).orderBy(asc(s.testimonials.sortOrder)),
    db.select().from(s.faqs).where(eq(s.faqs.schoolId, schoolId)).orderBy(asc(s.faqs.sortOrder)),
  ]);
  const sec = (name: string): Sec => cmsRows.find((r) => r.section === name);
  const hero = sec("hero")?.contentJson ?? {};
  const about = sec("about")?.contentJson ?? {};
  const why = (sec("why")?.contentJson?.items as string[] | undefined) ?? [];
  const facilities = (sec("facilities")?.contentJson?.items as string[] | undefined) ?? [];
  const seo = sec("seo")?.contentJson ?? {};
  const isPublished = cmsRows.length ? cmsRows.every((r) => r.isPublished) : true;
  const editing = news.find((n) => n.id === sp.edit) ?? null;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Website CMS"
        description="Edit your public school website: homepage sections, news stories, gallery, testimonials and FAQs."
        actions={
          <Button asChild variant="outline" size="sm">
            <Link href={`/s/${slug}`} target="_blank">
              <Globe2 /> View live site
            </Link>
          </Button>
        }
      />

      <Collapsible summary={<span className="inline-flex items-center gap-2"><FileText className="h-4 w-4" /> Homepage content & SEO</span>}>
        <ActionForm action={saveCmsAction}>
          <input type="hidden" name="slug" value={slug} />
          <div className="space-y-3">
            <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Hero</p>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Hero headline"><Input name="heroTitle" defaultValue={String(hero.title ?? "")} placeholder="Nurturing tomorrow's leaders" /></Field>
              <Field label="Hero subtitle"><Input name="heroSubtitle" defaultValue={String(hero.subtitle ?? "")} placeholder="A world-class education rooted in values." /></Field>
            </div>
          </div>
          <div className="space-y-3">
            <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">About section</p>
            <Field label="About heading"><Input name="aboutTitle" defaultValue={String(about.title ?? "")} /></Field>
            <Field label="About body"><Textarea name="aboutBody" rows={4} defaultValue={String(about.body ?? "")} /></Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Why choose us" hint="One point per line."><Textarea name="whyChooseUs" rows={4} defaultValue={why.join("\n")} /></Field>
            <Field label="Facilities" hint="One facility per line."><Textarea name="facilities" rows={4} defaultValue={facilities.join("\n")} /></Field>
            <Field label="SEO title"><Input name="seoTitle" defaultValue={String(seo.title ?? "")} /></Field>
            <Field label="SEO description"><Textarea name="seoDescription" rows={2} defaultValue={String(seo.description ?? "")} /></Field>
          </div>
          <label className="flex items-center gap-2 text-sm"><Checkbox name="isPublished" defaultChecked={isPublished} /> Publish website content</label>
          <SubmitButton variant="brand">Save website content</SubmitButton>
        </ActionForm>
      </Collapsible>

      <Panel title={`News & stories (${news.length})`} description="Published stories appear on your website news page and homepage.">
        <div className="border-b p-5" id="news-form">
          <Collapsible summary={<span className="inline-flex items-center gap-2"><Plus className="h-4 w-4" /> {editing ? `Edit story: ${editing.title}` : "Write a news story"}</span>} open={Boolean(editing)} tone="plain">
            <ActionForm action={saveNewsAction} key={editing?.id ?? "new"} resetOnSuccess={!editing}>
              <input type="hidden" name="slug" value={slug} />
              <input type="hidden" name="id" value={editing?.id ?? ""} />
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Title" required><Input name="title" required defaultValue={editing?.title ?? ""} /></Field>
                <Field label="URL slug" hint="Leave empty to generate from the title."><Input name="slug" defaultValue={editing?.slug ?? ""} placeholder="inter-house-sports-festival" /></Field>
                <Field label="Excerpt" className="sm:col-span-2"><Textarea name="excerpt" rows={2} defaultValue={editing?.excerpt ?? ""} /></Field>
                <Field label="Body" required className="sm:col-span-2"><Textarea name="body" rows={7} required defaultValue={editing?.body ?? ""} /></Field>
                <Field label="Cover image URL"><Input name="coverImage" defaultValue={editing?.coverImage ?? ""} placeholder="/images/..." /></Field>
                <Field label="Status">
                  <Select name="status" defaultValue={editing?.status ?? "draft"}>
                    <option value="draft">Draft</option>
                    <option value="published">Published</option>
                  </Select>
                </Field>
                <Field label="SEO title"><Input name="seoTitle" defaultValue={editing?.seoTitle ?? ""} /></Field>
                <Field label="SEO description"><Input name="seoDescription" defaultValue={editing?.seoDescription ?? ""} /></Field>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <SubmitButton variant="brand">{editing ? "Update story" : "Save story"}</SubmitButton>
                {editing ? (
                  <Button asChild variant="ghost">
                    <Link href={`/s/${slug}/admin/cms`}>Cancel edit</Link>
                  </Button>
                ) : null}
              </div>
            </ActionForm>
          </Collapsible>
        </div>
        <TableWrap>
          <Table>
            <thead><tr><Th>Title</Th><Th>Slug</Th><Th>Status</Th><Th>Created</Th><Th /></tr></thead>
            <tbody>
              {news.length === 0 ? (
                <EmptyRow colSpan={5}>No news stories yet.</EmptyRow>
              ) : (
                news.map((n) => (
                  <Tr key={n.id}>
                    <Td className="font-semibold">{n.title}</Td>
                    <Td className="font-mono text-xs">/{n.slug}</Td>
                    <Td><Pill tone={statusTone(n.status)}>{n.status}</Pill></Td>
                    <Td className="text-xs text-muted-foreground">{formatDate(n.createdAt)}</Td>
                    <Td className="text-right">
                      <div className="inline-flex items-center gap-1">
                        <Button asChild variant="ghost" size="sm">
                          <Link href={`/s/${slug}/admin/cms?edit=${n.id}#news-form`}><Pencil /> Edit</Link>
                        </Button>
                        <InlineAction action={deleteNewsAction} fields={{ slug, id: n.id }} label="Delete" variant="ghost" />
                      </div>
                    </Td>
                  </Tr>
                ))
              )}
            </tbody>
          </Table>
        </TableWrap>
      </Panel>

      <div className="grid gap-6 xl:grid-cols-3">
        <Panel title={`Gallery (${gallery.length})`}>
          <div className="border-b p-4">
            <Collapsible summary={<span className="inline-flex items-center gap-2"><ImagePlus className="h-4 w-4" /> Add photo</span>} tone="plain">
              <ActionForm action={addGalleryAction} resetOnSuccess>
                <input type="hidden" name="slug" value={slug} />
                <Field label="Caption" required><Input name="title" required placeholder="Inter-house sports day" /></Field>
                <Field label="Image URL" required><Input name="imageUrl" required placeholder="/images/campus-2.jpg" /></Field>
                <Field label="Category"><Input name="category" placeholder="Sports" /></Field>
                <SubmitButton size="sm" variant="brand">Add to gallery</SubmitButton>
              </ActionForm>
            </Collapsible>
          </div>
          <ul className="divide-y">
            {gallery.length === 0 ? <li className="px-5 py-8 text-center text-sm text-muted-foreground">No gallery items yet.</li> : gallery.map((g) => (
              <li key={g.id} className="flex items-center justify-between gap-2 px-4 py-2.5">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">{g.title}</p>
                  <p className="truncate text-[11px] text-muted-foreground">{g.category} · {g.imageUrl}</p>
                </div>
                <InlineAction action={deleteGalleryAction} fields={{ slug, id: g.id }} label="Remove" variant="ghost" size="sm" />
              </li>
            ))}
          </ul>
        </Panel>

        <Panel title={`Testimonials (${testimonials.length})`}>
          <div className="border-b p-4">
            <Collapsible summary={<span className="inline-flex items-center gap-2"><MessageSquareQuote className="h-4 w-4" /> Add testimonial</span>} tone="plain">
              <ActionForm action={addTestimonialAction} resetOnSuccess>
                <input type="hidden" name="slug" value={slug} />
                <Field label="Author" required><Input name="author" required placeholder="Mrs. Adebayo" /></Field>
                <Field label="Role"><Input name="role" placeholder="Parent, JSS 2" /></Field>
                <Field label="Quote" required><Textarea name="quote" rows={3} required /></Field>
                <Field label="Photo URL (optional)"><Input name="imageUrl" placeholder="/images/..." /></Field>
                <SubmitButton size="sm" variant="brand">Add testimonial</SubmitButton>
              </ActionForm>
            </Collapsible>
          </div>
          <ul className="divide-y">
            {testimonials.length === 0 ? <li className="px-5 py-8 text-center text-sm text-muted-foreground">No testimonials yet.</li> : testimonials.map((t) => (
              <li key={t.id} className="flex items-start justify-between gap-2 px-4 py-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold">{t.author} <span className="font-normal text-muted-foreground">· {t.role}</span></p>
                  <p className="mt-0.5 text-xs text-muted-foreground">“{t.quote}”</p>
                </div>
                <InlineAction action={deleteTestimonialAction} fields={{ slug, id: t.id }} label="Remove" variant="ghost" size="sm" />
              </li>
            ))}
          </ul>
        </Panel>

        <Panel title={`FAQs (${faqs.length})`}>
          <div className="border-b p-4">
            <Collapsible summary={<span className="inline-flex items-center gap-2"><HelpCircle className="h-4 w-4" /> Add FAQ</span>} tone="plain">
              <ActionForm action={addFaqAction} resetOnSuccess>
                <input type="hidden" name="slug" value={slug} />
                <Field label="Question" required><Input name="question" required /></Field>
                <Field label="Answer" required><Textarea name="answer" rows={3} required /></Field>
                <SubmitButton size="sm" variant="brand">Add FAQ</SubmitButton>
              </ActionForm>
            </Collapsible>
          </div>
          <ul className="divide-y">
            {faqs.length === 0 ? <li className="px-5 py-8 text-center text-sm text-muted-foreground">No FAQs yet.</li> : faqs.map((f) => (
              <li key={f.id} className="flex items-start justify-between gap-2 px-4 py-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold">{f.question}</p>
                  <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">{f.answer}</p>
                </div>
                <InlineAction action={deleteFaqAction} fields={{ slug, id: f.id }} label="Remove" variant="ghost" size="sm" />
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </div>
  );
}

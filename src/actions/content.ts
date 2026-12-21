"use server";

import { and, eq, inArray, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { getDb } from "@/db";
import * as s from "@/db/schema";
import { fail, formError, parseWith, succeed, type ActionState } from "@/lib/form";
import { assertPermission, getTenantContext, type TenantContext } from "@/lib/tenant";
import { canAccessPortal, isRole } from "@/lib/rbac";
import { announcementSchema, cmsSchema, contactSchema, eventSchema, faqSchema, gallerySchema, messageSchema, newsSchema, testimonialSchema } from "@/lib/validation";
import { audit } from "@/lib/audit";
import { notify } from "@/lib/messaging";
import { slugify } from "@/lib/utils";

async function admin(slug: string): Promise<TenantContext> {
  const ctx = await getTenantContext(slug);
  if (!ctx) throw new Error("School not found.");
  if (!ctx.user || !canAccessPortal(ctx.roles, "admin")) throw new Error("You do not have access to the admin portal.");
  return ctx;
}

/* ------------------------------ Announcements ------------------------------ */

export async function createAnnouncementAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const ctx = await admin(String(fd.get("slug") ?? ""));
    assertPermission(ctx, "communication:manage");
    const roles = fd.getAll("audienceRoles").map(String).filter((r) => isRole(r));
    const parsed = parseWith(announcementSchema, {
      title: fd.get("title"),
      body: fd.get("body"),
      audienceRoles: roles,
      armId: fd.get("armId") ?? "",
      pinned: fd.get("pinned") === "on",
    });
    if (!parsed.ok) return parsed.state;
    const d = parsed.data;
    const db = await getDb();
    const id = crypto.randomUUID();
    await db.insert(s.announcements).values({
      id,
      schoolId: ctx.school.id,
      title: d.title,
      body: d.body,
      audienceRolesJson: d.audienceRoles ?? [],
      armId: d.armId || null,
      authorId: ctx.user!.id,
      pinned: d.pinned ?? false,
      publishedAt: new Date(),
    });
    let notified = 0;
    let targets: { userId: string }[] = [];
    if (d.armId) {
      const sts = await db.select({ id: s.students.id, userId: s.students.userId }).from(s.students).where(and(eq(s.students.schoolId, ctx.school.id), eq(s.students.armId, d.armId), eq(s.students.status, "active")));
      for (const st of sts) if (st.userId) targets.push({ userId: st.userId });
      if (sts.length) {
        const sg = await db.select().from(s.studentGuardians).where(inArray(s.studentGuardians.studentId, sts.map((x) => x.id)));
        if (sg.length) {
          const gs = await db.select({ userId: s.guardians.userId }).from(s.guardians).where(inArray(s.guardians.id, sg.map((x) => x.guardianId)));
          for (const g of gs) if (g.userId) targets.push({ userId: g.userId });
        }
      }
    } else {
      const mem = await db.select({ userId: s.memberships.userId, rolesJson: s.memberships.rolesJson }).from(s.memberships).where(and(eq(s.memberships.schoolId, ctx.school.id), eq(s.memberships.isActive, true)));
      const wanted = d.audienceRoles ?? [];
      targets = mem.filter((m) => !wanted.length || m.rolesJson.some((r) => wanted.includes(r as never))).map((m) => ({ userId: m.userId }));
    }
    const unique = Array.from(new Set(targets.map((t) => t.userId)));
    for (const userId of unique) {
      await notify(db, { schoolId: ctx.school.id, userId, title: d.title, body: d.body.slice(0, 240), type: "announcement", link: `/s/${ctx.school.slug}/portal` });
      notified++;
    }
    await audit({ schoolId: ctx.school.id, actorUserId: ctx.user!.id, actorRole: ctx.activeRole ?? "", action: "announcement.published", resourceType: "announcement", resourceId: id, metadata: { notified } });
    revalidatePath(`/s/${ctx.school.slug}/admin/communication`);
    revalidatePath(`/s/${ctx.school.slug}`);
    return succeed(`Announcement published to ${notified} portal user${notified === 1 ? "" : "s"}.`);
  } catch (err) {
    return formError(err);
  }
}

export async function deleteAnnouncementAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const ctx = await admin(String(fd.get("slug") ?? ""));
    assertPermission(ctx, "communication:manage");
    const db = await getDb();
    await db.delete(s.announcements).where(and(eq(s.announcements.id, String(fd.get("id") ?? "")), eq(s.announcements.schoolId, ctx.school.id)));
    revalidatePath(`/s/${ctx.school.slug}/admin/communication`);
    return succeed("Announcement deleted.");
  } catch (err) {
    return formError(err);
  }
}

/* --------------------------------- Messages --------------------------------- */

export async function sendMessageAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const slug = String(fd.get("slug") ?? "");
    const ctx = await getTenantContext(slug);
    if (!ctx?.user) return fail("Please sign in again.");
    if (!ctx.can("communication:send")) return fail("You do not have permission to send messages.");
    const parsed = parseWith(messageSchema, {
      subject: fd.get("subject") ?? "",
      body: fd.get("body"),
      recipientUserId: fd.get("recipientUserId") ?? "",
      threadId: fd.get("threadId") ?? "",
    });
    if (!parsed.ok) return parsed.state;
    const d = parsed.data;
    const db = await getDb();
    const me = ctx.user.id;
    const now = new Date();
    let threadId = d.threadId || "";
    let recipients: string[] = [];

    if (threadId) {
      const thread = (await db.select().from(s.messageThreads).where(and(eq(s.messageThreads.id, threadId), eq(s.messageThreads.schoolId, ctx.school.id))).limit(1))[0];
      if (!thread) return fail("Conversation not found.");
      const parts = (thread.participantIdsJson ?? []) as string[];
      if (!parts.includes(me) && !ctx.can("communication:manage")) return fail("You are not part of this conversation.");
      recipients = parts.filter((p) => p !== me);
    } else {
      const recipient = d.recipientUserId;
      if (!recipient) return fail("Choose a recipient.", { recipientUserId: "Choose a recipient." });
      if (recipient === me) return fail("You cannot message yourself.");
      const mem = (await db.select().from(s.memberships).where(and(eq(s.memberships.schoolId, ctx.school.id), eq(s.memberships.userId, recipient), eq(s.memberships.isActive, true))).limit(1))[0];
      if (!mem) return fail("Recipient is not a member of this school.");
      const existing = await db.select().from(s.messageThreads).where(and(eq(s.messageThreads.schoolId, ctx.school.id), eq(s.messageThreads.createdBy, me))).limit(50);
      const found = existing.find((t) => {
        const parts = (t.participantIdsJson ?? []) as string[];
        return parts.length === 2 && parts.includes(recipient) && parts.includes(me);
      });
      if (found) {
        threadId = found.id;
      } else {
        threadId = crypto.randomUUID();
        await db.insert(s.messageThreads).values({
          id: threadId,
          schoolId: ctx.school.id,
          subject: d.subject || "New conversation",
          studentId: String(fd.get("studentId") ?? "") || null,
          createdBy: me,
          participantIdsJson: [me, recipient],
          lastMessageAt: now,
        });
      }
      recipients = [recipient];
    }
    await db.insert(s.messages).values({ id: crypto.randomUUID(), schoolId: ctx.school.id, threadId, senderUserId: me, body: d.body });
    await db.update(s.messageThreads).set({ lastMessageAt: now }).where(eq(s.messageThreads.id, threadId));
    const senderName = ctx.user.name;
    for (const r of recipients) {
      await notify(db, { schoolId: ctx.school.id, userId: r, title: `New message from ${senderName}`, body: d.body.slice(0, 200), type: "message", link: `/s/${slug}/portal` });
    }
    for (const p of ["admin", "teacher", "student", "parent"]) {
      if (canAccessPortal(ctx.roles, p as never)) revalidatePath(`/s/${slug}/${p}/messages`);
    }
    return succeed("Message sent.");
  } catch (err) {
    return formError(err);
  }
}

/* ---------------------------------- Events ---------------------------------- */

export async function saveEventAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const ctx = await admin(String(fd.get("slug") ?? ""));
    assertPermission(ctx, "communication:manage");
    const parsed = parseWith(eventSchema, {
      title: fd.get("title"),
      description: fd.get("description") ?? "",
      startsAt: fd.get("startsAt"),
      endsAt: fd.get("endsAt") ?? "",
      location: fd.get("location") ?? "",
      coverImage: fd.get("coverImage") ?? "",
      audience: fd.get("audience") || "all",
    });
    if (!parsed.ok) return parsed.state;
    const d = parsed.data;
    const starts = new Date(d.startsAt);
    if (Number.isNaN(starts.getTime())) return fail("Enter a valid start date and time.", { startsAt: "Invalid date." });
    const ends = d.endsAt ? new Date(d.endsAt) : new Date(starts.getTime() + 2 * 3600 * 1000);
    if (Number.isNaN(ends.getTime()) || ends < starts) return fail("End time must be after the start time.", { endsAt: "End must be after start." });
    const db = await getDb();
    await db.insert(s.events).values({
      id: crypto.randomUUID(),
      schoolId: ctx.school.id,
      title: d.title,
      description: d.description ?? "",
      startsAt: starts,
      endsAt: ends,
      location: d.location ?? "",
      coverImage: d.coverImage || null,
      audience: d.audience ?? "all",
      createdBy: ctx.user!.id,
    });
    await audit({ schoolId: ctx.school.id, actorUserId: ctx.user!.id, actorRole: ctx.activeRole ?? "", action: "event.created", resourceType: "event" });
    revalidatePath(`/s/${ctx.school.slug}/admin/communication`);
    revalidatePath(`/s/${ctx.school.slug}/events`);
    return succeed("Event added to the school calendar.");
  } catch (err) {
    return formError(err);
  }
}

export async function deleteEventAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const ctx = await admin(String(fd.get("slug") ?? ""));
    assertPermission(ctx, "communication:manage");
    const db = await getDb();
    await db.delete(s.events).where(and(eq(s.events.id, String(fd.get("id") ?? "")), eq(s.events.schoolId, ctx.school.id)));
    revalidatePath(`/s/${ctx.school.slug}/admin/communication`);
    revalidatePath(`/s/${ctx.school.slug}/events`);
    return succeed("Event removed.");
  } catch (err) {
    return formError(err);
  }
}

export async function markContactHandledAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const ctx = await admin(String(fd.get("slug") ?? ""));
    assertPermission(ctx, "communication:read");
    const db = await getDb();
    await db.update(s.contactMessages).set({ handledAt: new Date() }).where(and(eq(s.contactMessages.id, String(fd.get("id") ?? "")), eq(s.contactMessages.schoolId, ctx.school.id)));
    revalidatePath(`/s/${ctx.school.slug}/admin/communication`);
    return succeed("Marked as handled.");
  } catch (err) {
    return formError(err);
  }
}

/* ----------------------------------- CMS ----------------------------------- */

export async function saveCmsAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const ctx = await admin(String(fd.get("slug") ?? ""));
    assertPermission(ctx, "cms:manage");
    const parsed = parseWith(cmsSchema, {
      heroTitle: fd.get("heroTitle") ?? "",
      heroSubtitle: fd.get("heroSubtitle") ?? "",
      aboutTitle: fd.get("aboutTitle") ?? "",
      aboutBody: fd.get("aboutBody") ?? "",
      whyChooseUs: fd.get("whyChooseUs") ?? "",
      facilities: fd.get("facilities") ?? "",
      seoTitle: fd.get("seoTitle") ?? "",
      seoDescription: fd.get("seoDescription") ?? "",
      isPublished: fd.get("isPublished") === "on" || fd.get("isPublished") === "true",
    });
    if (!parsed.ok) return parsed.state;
    const d = parsed.data;
    const db = await getDb();
    const sections: { section: string; content: Record<string, unknown> }[] = [
      { section: "hero", content: { title: d.heroTitle, subtitle: d.heroSubtitle, ctaLabel: "Apply for admission", ctaHref: "/apply" } },
      { section: "about", content: { title: d.aboutTitle, body: d.aboutBody } },
      { section: "why", content: { items: (d.whyChooseUs ?? "").split(/\n+/).map((x) => x.replace(/^[-•*]\s*/, "").trim()).filter(Boolean) } },
      { section: "facilities", content: { items: (d.facilities ?? "").split(/\n+/).map((x) => x.replace(/^[-•*]\s*/, "").trim()).filter(Boolean) } },
      { section: "seo", content: { title: d.seoTitle, description: d.seoDescription } },
    ];
    const now = new Date();
    for (const sec of sections) {
      const existing = (await db.select().from(s.cmsContent).where(and(eq(s.cmsContent.schoolId, ctx.school.id), eq(s.cmsContent.section, sec.section))).limit(1))[0];
      if (existing) {
        await db.update(s.cmsContent).set({ contentJson: sec.content, isPublished: d.isPublished ?? true, updatedAt: now }).where(eq(s.cmsContent.id, existing.id));
      } else {
        await db.insert(s.cmsContent).values({ id: crypto.randomUUID(), schoolId: ctx.school.id, section: sec.section, contentJson: sec.content, isPublished: d.isPublished ?? true });
      }
    }
    await audit({ schoolId: ctx.school.id, actorUserId: ctx.user!.id, actorRole: ctx.activeRole ?? "", action: "cms.updated" });
    revalidatePath(`/s/${ctx.school.slug}`);
    revalidatePath(`/s/${ctx.school.slug}/about`);
    revalidatePath(`/s/${ctx.school.slug}/admin/cms`);
    return succeed(d.isPublished ? "Website content published." : "Website content saved as draft.");
  } catch (err) {
    return formError(err);
  }
}

export async function saveNewsAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const ctx = await admin(String(fd.get("slug") ?? ""));
    assertPermission(ctx, "cms:manage");
    const id = String(fd.get("id") ?? "");
    const rawSlug = String(fd.get("slug") ?? "").trim() || slugify(String(fd.get("title") ?? ""));
    const parsed = parseWith(newsSchema, {
      title: fd.get("title"),
      slug: rawSlug,
      excerpt: fd.get("excerpt") ?? "",
      body: fd.get("body"),
      coverImage: fd.get("coverImage") ?? "",
      status: fd.get("status") || "draft",
      seoTitle: fd.get("seoTitle") ?? "",
      seoDescription: fd.get("seoDescription") ?? "",
    });
    if (!parsed.ok) return parsed.state;
    const d = parsed.data;
    const db = await getDb();
    const dup = await db.select({ id: s.newsPosts.id }).from(s.newsPosts).where(and(eq(s.newsPosts.schoolId, ctx.school.id), eq(s.newsPosts.slug, d.slug))).limit(1);
    if (dup[0] && dup[0].id !== id) return fail("That URL slug is already used by another story.", { slug: "Slug already in use." });
    if (id) {
      const existing = (await db.select().from(s.newsPosts).where(and(eq(s.newsPosts.id, id), eq(s.newsPosts.schoolId, ctx.school.id))).limit(1))[0];
      if (!existing) return fail("Story not found.");
      await db
        .update(s.newsPosts)
        .set({
          title: d.title,
          slug: d.slug,
          excerpt: d.excerpt ?? "",
          body: d.body,
          coverImage: d.coverImage || null,
          status: d.status ?? "draft",
          seoTitle: d.seoTitle ?? "",
          seoDescription: d.seoDescription ?? "",
          publishedAt: d.status === "published" ? existing.publishedAt ?? new Date() : existing.publishedAt,
          updatedAt: new Date(),
        })
        .where(eq(s.newsPosts.id, id));
    } else {
      await db.insert(s.newsPosts).values({
        id: crypto.randomUUID(),
        schoolId: ctx.school.id,
        title: d.title,
        slug: d.slug,
        excerpt: d.excerpt ?? "",
        body: d.body,
        coverImage: d.coverImage || null,
        status: d.status ?? "draft",
        publishedAt: d.status === "published" ? new Date() : null,
        authorId: ctx.user!.id,
        seoTitle: d.seoTitle ?? "",
        seoDescription: d.seoDescription ?? "",
      });
    }
    await audit({ schoolId: ctx.school.id, actorUserId: ctx.user!.id, actorRole: ctx.activeRole ?? "", action: id ? "news.updated" : "news.created", resourceType: "news" });
    revalidatePath(`/s/${ctx.school.slug}/admin/cms`);
    revalidatePath(`/s/${ctx.school.slug}/news`);
    revalidatePath(`/s/${ctx.school.slug}`);
    return succeed(d.status === "published" ? "Story published." : "Story saved as draft.");
  } catch (err) {
    return formError(err);
  }
}

export async function deleteNewsAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const ctx = await admin(String(fd.get("slug") ?? ""));
    assertPermission(ctx, "cms:manage");
    const db = await getDb();
    await db.delete(s.newsPosts).where(and(eq(s.newsPosts.id, String(fd.get("id") ?? "")), eq(s.newsPosts.schoolId, ctx.school.id)));
    revalidatePath(`/s/${ctx.school.slug}/admin/cms`);
    revalidatePath(`/s/${ctx.school.slug}/news`);
    return succeed("Story deleted.");
  } catch (err) {
    return formError(err);
  }
}

export async function addGalleryAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const ctx = await admin(String(fd.get("slug") ?? ""));
    assertPermission(ctx, "cms:manage");
    const parsed = parseWith(gallerySchema, { title: fd.get("title"), imageUrl: fd.get("imageUrl"), category: fd.get("category") ?? "" });
    if (!parsed.ok) return parsed.state;
    const db = await getDb();
    const count = (await db.select({ id: s.galleryItems.id }).from(s.galleryItems).where(eq(s.galleryItems.schoolId, ctx.school.id))).length;
    await db.insert(s.galleryItems).values({ id: crypto.randomUUID(), schoolId: ctx.school.id, title: parsed.data.title, imageUrl: parsed.data.imageUrl, category: parsed.data.category ?? "Campus", sortOrder: count });
    revalidatePath(`/s/${ctx.school.slug}/admin/cms`);
    revalidatePath(`/s/${ctx.school.slug}/gallery`);
    return succeed("Photo added to gallery.");
  } catch (err) {
    return formError(err);
  }
}

export async function deleteGalleryAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const ctx = await admin(String(fd.get("slug") ?? ""));
    assertPermission(ctx, "cms:manage");
    const db = await getDb();
    await db.delete(s.galleryItems).where(and(eq(s.galleryItems.id, String(fd.get("id") ?? "")), eq(s.galleryItems.schoolId, ctx.school.id)));
    revalidatePath(`/s/${ctx.school.slug}/admin/cms`);
    revalidatePath(`/s/${ctx.school.slug}/gallery`);
    return succeed("Photo removed.");
  } catch (err) {
    return formError(err);
  }
}

export async function addTestimonialAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const ctx = await admin(String(fd.get("slug") ?? ""));
    assertPermission(ctx, "cms:manage");
    const parsed = parseWith(testimonialSchema, { author: fd.get("author"), role: fd.get("role") ?? "", quote: fd.get("quote"), imageUrl: fd.get("imageUrl") ?? "" });
    if (!parsed.ok) return parsed.state;
    const db = await getDb();
    const count = (await db.select({ id: s.testimonials.id }).from(s.testimonials).where(eq(s.testimonials.schoolId, ctx.school.id))).length;
    await db.insert(s.testimonials).values({ id: crypto.randomUUID(), schoolId: ctx.school.id, author: parsed.data.author, role: parsed.data.role ?? "Parent", quote: parsed.data.quote, imageUrl: parsed.data.imageUrl || null, sortOrder: count });
    revalidatePath(`/s/${ctx.school.slug}/admin/cms`);
    revalidatePath(`/s/${ctx.school.slug}`);
    return succeed("Testimonial added.");
  } catch (err) {
    return formError(err);
  }
}

export async function deleteTestimonialAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const ctx = await admin(String(fd.get("slug") ?? ""));
    assertPermission(ctx, "cms:manage");
    const db = await getDb();
    await db.delete(s.testimonials).where(and(eq(s.testimonials.id, String(fd.get("id") ?? "")), eq(s.testimonials.schoolId, ctx.school.id)));
    revalidatePath(`/s/${ctx.school.slug}/admin/cms`);
    return succeed("Testimonial removed.");
  } catch (err) {
    return formError(err);
  }
}

export async function addFaqAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const ctx = await admin(String(fd.get("slug") ?? ""));
    assertPermission(ctx, "cms:manage");
    const parsed = parseWith(faqSchema, { question: fd.get("question"), answer: fd.get("answer") });
    if (!parsed.ok) return parsed.state;
    const db = await getDb();
    const count = (await db.select({ id: s.faqs.id }).from(s.faqs).where(eq(s.faqs.schoolId, ctx.school.id))).length;
    await db.insert(s.faqs).values({ id: crypto.randomUUID(), schoolId: ctx.school.id, question: parsed.data.question, answer: parsed.data.answer, sortOrder: count });
    revalidatePath(`/s/${ctx.school.slug}/admin/cms`);
    revalidatePath(`/s/${ctx.school.slug}`);
    return succeed("FAQ added.");
  } catch (err) {
    return formError(err);
  }
}

export async function deleteFaqAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  try {
    const ctx = await admin(String(fd.get("slug") ?? ""));
    assertPermission(ctx, "cms:manage");
    const db = await getDb();
    await db.delete(s.faqs).where(and(eq(s.faqs.id, String(fd.get("id") ?? "")), eq(s.faqs.schoolId, ctx.school.id)));
    revalidatePath(`/s/${ctx.school.slug}/admin/cms`);
    return succeed("FAQ removed.");
  } catch (err) {
    return formError(err);
  }
}

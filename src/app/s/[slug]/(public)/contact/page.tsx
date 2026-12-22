import type { Metadata } from "next";
import { Clock, Mail, MapPin, Phone } from "lucide-react";
import { requireTenant } from "@/lib/tenant";
import { PageHero } from "@/components/tenant/page-hero";
import { ContactForm } from "@/components/tenant/contact-form";

export const metadata: Metadata = { title: "Contact us" };
export const dynamic = "force-dynamic";

export default async function ContactPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const ctx = await requireTenant(slug);
  const { school } = ctx;
  const address = [school.address, school.city, school.state].filter(Boolean).join(", ");
  const mapQuery = encodeURIComponent(`${school.name}, ${address || "Nigeria"}`);
  const cards = [
    { icon: MapPin, title: "Visit our campus", lines: [address || "Address available on request"], href: `https://www.google.com/maps/search/?api=1&query=${mapQuery}`, linkLabel: "Open in Google Maps" },
    { icon: Phone, title: "Call the school office", lines: [school.phone || "Phone number coming soon"], href: school.phone ? `tel:${school.phone.replace(/\s+/g, "")}` : undefined, linkLabel: "Call now" },
    { icon: Mail, title: "Send an email", lines: [school.email || "Email coming soon"], href: school.email ? `mailto:${school.email}` : undefined, linkLabel: "Compose email" },
    { icon: Clock, title: "Office hours", lines: ["Monday – Friday: 7:30 am – 4:00 pm", "Saturday: 9:00 am – 1:00 pm (admissions only)"], href: undefined, linkLabel: "" },
  ];
  return (
    <main id="main">
      <PageHero base={`/s/${slug}`} schoolName={school.name} crumb="Contact" eyebrow="Get in touch" title="We would love to hear from you" subtitle="Questions about admissions, fees, transfers or anything else? Reach the school office or send us a message below." />
      <section className="py-14">
        <div className="sv-container grid gap-10 lg:grid-cols-[0.9fr_1.1fr]">
          <div className="space-y-4">
            {cards.map((c) => (
              <div key={c.title} className="flex gap-4 rounded-3xl border bg-card p-5 shadow-soft">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[rgb(var(--brand) / 0.1)] text-[rgb(var(--brand))]">
                  <c.icon className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <h2 className="text-sm font-extrabold">{c.title}</h2>
                  {c.lines.map((l) => (
                    <p key={l} className="mt-0.5 break-words text-sm text-muted-foreground">
                      {l}
                    </p>
                  ))}
                  {c.href ? (
                    <a href={c.href} target={c.href.startsWith("http") ? "_blank" : undefined} rel="noopener noreferrer" className="mt-1.5 inline-flex text-xs font-bold text-[rgb(var(--brand))] hover:underline">
                      {c.linkLabel} →
                    </a>
                  ) : null}
                </div>
              </div>
            ))}
            <div className="overflow-hidden rounded-3xl border bg-milk-deep/50 shadow-soft">
              <iframe
                title={`Map showing ${school.name}`}
                src={`https://www.google.com/maps?q=${mapQuery}&output=embed`}
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                className="h-64 w-full border-0"
              />
            </div>
          </div>
          <div className="rounded-[2rem] border bg-card p-6 shadow-soft sm:p-8">
            <h2 className="text-2xl font-extrabold tracking-tight">Send us a message</h2>
            <p className="mt-1 text-sm text-muted-foreground">We usually respond within one working day.</p>
            <div className="mt-6">
              <ContactForm slug={slug} />
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}

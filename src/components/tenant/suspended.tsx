import Link from "next/link";
import { Mail, Phone, ShieldAlert } from "lucide-react";
import { BRAND } from "@/config/brand";

export function SuspendedNotice({
  school,
}: {
  school: { name: string; motto?: string | null; reason?: string | null; email?: string | null; phone?: string | null };
}) {
  return (
    <main id="main" className="sv-mesh flex min-h-dvh items-center justify-center px-4 py-16">
      <div className="sv-card w-full max-w-xl overflow-hidden">
        <div className="h-2 w-full bg-[linear-gradient(90deg,rgb(var(--brand)),rgb(var(--brand-500)),rgb(var(--green-500)))]" aria-hidden />
        <div className="p-7 sm:p-10">
          <div className="flex items-center gap-3">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-destructive/10 text-destructive">
              <ShieldAlert className="h-6 w-6" />
            </span>
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Account notice</p>
              <h1 className="text-2xl font-extrabold tracking-tight">{school.name} is temporarily unavailable</h1>
            </div>
          </div>
          <p className="mt-5 text-sm leading-relaxed text-muted-foreground">
            This school&rsquo;s website and portals are temporarily suspended. If you are a parent, student or staff member, please contact your school office directly for
            updates. School fees and enrolment records are not affected.
          </p>
          {school.reason ? (
            <p className="mt-4 rounded-xl border border-warning/30 bg-warning/10 px-4 py-3 text-sm text-warning">
              <strong>Message from {BRAND.name}:</strong> {school.reason}
            </p>
          ) : null}
          <div className="mt-6 grid gap-2 text-sm sm:grid-cols-2">
            {school.phone ? (
              <a href={`tel:${school.phone.replace(/\s+/g, "")}`} className="inline-flex items-center gap-2 rounded-xl border px-3.5 py-2.5 font-medium hover:bg-lightgreen-50">
                <Phone className="h-4 w-4 text-[rgb(var(--brand))]" /> {school.phone}
              </a>
            ) : null}
            {school.email ? (
              <a href={`mailto:${school.email}`} className="inline-flex items-center gap-2 rounded-xl border px-3.5 py-2.5 font-medium hover:bg-lightgreen-50">
                <Mail className="h-4 w-4 text-[rgb(var(--brand))]" /> {school.email}
              </a>
            ) : null}
          </div>
          <div className="mt-8 border-t pt-5 text-sm text-muted-foreground">
            Are you the school administrator? Reach out to{" "}
            <a href={`mailto:${BRAND.supportEmail}`} className="font-semibold text-[rgb(var(--brand))] hover:underline">
              {BRAND.supportEmail}
            </a>{" "}
            to restore access.
          </div>
          <Link href="/" className="mt-5 inline-flex text-xs font-semibold text-muted-foreground hover:text-foreground">
            ← Back to {BRAND.name}
          </Link>
        </div>
      </div>
    </main>
  );
}

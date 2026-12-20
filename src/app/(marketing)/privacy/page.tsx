import type { Metadata } from "next";
import { LegalShell } from "../legal-shell";
import { BRAND } from "@/config/brand";

export const metadata: Metadata = { title: "Privacy Policy", description: `How ${BRAND.name} collects, uses and protects personal data for schools, staff, students and parents.` };

export default function PrivacyPage() {
  return (
    <LegalShell title="Privacy Policy" updated="20 December 2026">
      <p>
        {BRAND.legalName} (&ldquo;{BRAND.name}&rdquo;, &ldquo;we&rdquo;, &ldquo;us&rdquo;) provides a multi-tenant school management platform to schools in Nigeria
        and across Africa. This policy explains what personal data we process, why, and the choices available to schools, staff, parents and students.
      </p>
      <h2>1. Who is responsible for your data</h2>
      <p>
        Each school that uses {BRAND.name} is the <strong>data controller</strong> for the records it keeps about its staff, students, guardians and
        applicants. {BRAND.legalName} acts as a <strong>data processor</strong>, processing that data only on the school&rsquo;s instructions and to provide
        the service. We are the controller for account data of school owners and platform administrators.
      </p>
      <h2>2. Data we process</h2>
      <ul>
        <li><strong>Account data:</strong> name, email address, phone number, hashed password, role, login timestamps and security logs.</li>
        <li><strong>School records:</strong> student names, admission numbers, dates of birth, gender, class placement, guardians&rsquo; contact details, attendance, assessment scores, report remarks, fee invoices and payments.</li>
        <li><strong>Health and welfare records:</strong> clinic visits, allergies and discipline records, visible only to staff with the appropriate permissions.</li>
        <li><strong>Usage data:</strong> IP address, browser type and audit events used for security, abuse prevention and troubleshooting.</li>
      </ul>
      <h2>3. Children&rsquo;s data</h2>
      <p>
        Student records are created by schools, not by children. We process children&rsquo;s data only to operate the school&rsquo;s account, under the
        school&rsquo;s authority and with the consent of parents or guardians obtained by the school. Student portal accounts are provisioned by the school.
      </p>
      <h2>4. How we use data</h2>
      <ul>
        <li>Provide and secure the platform, authenticate users and enforce role-based access.</li>
        <li>Send transactional messages (verification, password reset, absence alerts, fee reminders, result notifications) initiated by the school.</li>
        <li>Generate report cards, receipts and other documents requested by the school.</li>
        <li>Maintain audit logs, prevent fraud and comply with legal obligations.</li>
      </ul>
      <h2>5. Sharing and sub-processors</h2>
      <p>We do not sell personal data. We share data only with service providers that help us run {BRAND.name}:</p>
      <ul>
        <li><strong>Cloudflare</strong> — hosting, database (D1), object storage (R2), queues and security.</li>
        <li><strong>Email and SMS providers</strong> (for example Resend, Termii or Africa&rsquo;s Talking) — to deliver messages the school sends.</li>
        <li><strong>Payment providers</strong> (Paystack, Flutterwave) — to process fee payments. Card data is handled by the payment provider, never stored by us.</li>
      </ul>
      <h2>6. Data isolation and security</h2>
      <p>
        Tenant isolation is enforced in our data-access layer: every record is tagged with a school identifier and every query is scoped to the signed-in
        user&rsquo;s school. We hash passwords with PBKDF2-SHA256, use HttpOnly session cookies, rate-limit authentication attempts and log administrative actions.
      </p>
      <h2>7. Retention</h2>
      <p>
        We retain school records for as long as the school&rsquo;s subscription is active. When a school closes its account, we delete or return its data
        within 90 days unless a longer period is required by law. Audit logs are retained for 12 months.
      </p>
      <h2>8. Your rights</h2>
      <p>
        Under the Nigeria Data Protection Act (NDPA) and similar laws, you may request access, correction, deletion or portability of your personal data.
        Parents, students and staff should first contact their school. School owners can also reach us at privacy@{BRAND.domain}.
      </p>
      <h2>9. International transfers</h2>
      <p>Our infrastructure is hosted on Cloudflare&rsquo;s global edge network. Where data is processed outside Nigeria, we rely on appropriate safeguards.</p>
      <h2>10. Changes and contact</h2>
      <p>
        We may update this policy and will post changes on this page. Questions can be sent to privacy@{BRAND.domain} or hello@{BRAND.domain}.
      </p>
    </LegalShell>
  );
}

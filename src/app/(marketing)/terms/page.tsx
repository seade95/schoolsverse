import type { Metadata } from "next";
import { LegalShell } from "../legal-shell";
import { BRAND } from "@/config/brand";

export const metadata: Metadata = { title: "Terms of Service", description: `The terms that govern use of the ${BRAND.name} school management platform.` };

export default function TermsPage() {
  return (
    <LegalShell title="Terms of Service" updated="20 December 2026">
      <p>
        These Terms of Service (&ldquo;Terms&rdquo;) govern your use of {BRAND.name}, a school management platform operated by {BRAND.legalName}
        (&ldquo;we&rdquo;, &ldquo;us&rdquo;). By creating a school account or using the service you agree to these Terms.
      </p>
      <h2>1. Accounts and eligibility</h2>
      <p>
        You must provide accurate information when creating an account and keep your login credentials confidential. School owners are responsible for all
        activity under their school account, including accounts they invite for staff, students and parents.
      </p>
      <h2>2. Free trial and subscriptions</h2>
      <p>
        New schools receive a 14-day free trial on the Free Trial plan. Paid plans (Basic, Pro and Enterprise) are billed monthly or annually in Nigerian
        Naira. Prices are shown on our pricing page. If a subscription becomes past due we may limit access until payment is received.
      </p>
      <h2>3. Acceptable use</h2>
      <ul>
        <li>Do not use {BRAND.name} for unlawful, fraudulent or harmful activity.</li>
        <li>Do not attempt to access another school&rsquo;s data, probe or bypass access controls, or disrupt the service.</li>
        <li>Only upload personal data of students, staff and guardians that the school is entitled to process.</li>
        <li>Do not upload malware or content that infringes third-party rights.</li>
      </ul>
      <h2>4. Customer data</h2>
      <p>
        The school retains ownership of all data it enters. We process that data as a processor as described in our Privacy Policy. Schools can export
        records (for example students, results and payments) to CSV at any time while their subscription is active.
      </p>
      <h2>5. Third-party services</h2>
      <p>
        Optional integrations (Paystack, Flutterwave, Termii, Africa&rsquo;s Talking, Resend) are governed by their own terms. You are responsible for any
        third-party fees you incur, such as SMS credits or payment processing fees.
      </p>
      <h2>6. Availability and support</h2>
      <p>
        We aim to keep {BRAND.name} available at all times and to provide the support tier described in your plan. Enterprise customers receive a 99.9%
        uptime target and priority support. Scheduled maintenance will be announced where practicable.
      </p>
      <h2>7. Intellectual property</h2>
      <p>We retain all rights in the platform, including our software, design and documentation. These Terms do not grant you any right to resell or copy the service.</p>
      <h2>8. Termination</h2>
      <p>
        You may stop using the service at any time. We may suspend accounts that violate these Terms or present a security risk. Data deletion on
        termination follows our Privacy Policy.
      </p>
      <h2>9. Limitation of liability</h2>
      <p>
        To the maximum extent permitted by law, {BRAND.legalName} is not liable for indirect or consequential losses, or for amounts exceeding the fees
        paid by the school in the 12 months before the claim.
      </p>
      <h2>10. Governing law</h2>
      <p>These Terms are governed by the laws of the Federal Republic of Nigeria. Questions can be sent to hello@{BRAND.domain}.</p>
    </LegalShell>
  );
}

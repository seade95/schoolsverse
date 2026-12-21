"use client";

import * as React from "react";
import { useTransition } from "react";
import { toast } from "sonner";
import { Check, Copy, KeyRound, Loader2, ShieldCheck, Smartphone, UserRound } from "lucide-react";
import { beginTotpSetupAction, changePasswordAction, disableTotpAction, enableTotpAction, updateProfileAction } from "@/actions/auth";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { Field, Input } from "@/components/ui/fields";
import { Panel } from "@/components/portal/ui";
import { Button } from "@/components/ui/button";

interface BeginResult {
  ok: boolean;
  message?: string;
  secret?: string;
  uri?: string;
}

export function SecurityForms({
  name,
  email,
  phone,
  totpEnabled,
  emailVerified,
}: {
  name: string;
  email: string;
  phone: string;
  totpEnabled: boolean;
  emailVerified: boolean;
}) {
  const [setup, setSetup] = React.useState<{ secret?: string; uri?: string } | null>(null);
  const [qrDataUrl, setQrDataUrl] = React.useState<string | null>(null);
  const [copied, setCopied] = React.useState(false);
  const [pending, startTransition] = useTransition();

  React.useEffect(() => {
    let cancelled = false;
    if (!setup?.uri) {
      setQrDataUrl(null);
      return;
    }
    (async () => {
      try {
        const mod = await import("qrcode");
        const QR = mod.default ?? mod;
        const url = await QR.toDataURL(setup.uri as string, { margin: 1, width: 200, errorCorrectionLevel: "M" });
        if (!cancelled) setQrDataUrl(url);
      } catch {
        if (!cancelled) setQrDataUrl(null);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [setup?.uri]);

  const begin = () => {
    startTransition(async () => {
      try {
        // Server action returns the secret + otpauth URI when successful.
        const res = (await beginTotpSetupAction()) as BeginResult;
        if (res.ok && res.secret) {
          setSetup({ secret: res.secret, uri: res.uri });
          toast.success(res.message ?? "Scan the QR code with your authenticator app.");
        } else {
          toast.error(res.message ?? "Could not start two-factor setup.");
        }
      } catch {
        toast.error("Could not start two-factor setup.");
      }
    });
  };

  const copySecret = async () => {
    if (!setup?.secret) return;
    try {
      await navigator.clipboard.writeText(setup.secret);
      setCopied(true);
      toast.success("Secret copied.");
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error("Copy failed — select and copy the secret manually.");
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Panel title={<span className="inline-flex items-center gap-2"><UserRound className="h-4 w-4 text-[hsl(var(--brand))]" /> Profile</span>} description="Your personal details as shown across the portals">
        <div className="p-5">
          <ActionForm action={updateProfileAction}>
            <Field label="Email address" hint={emailVerified ? "Verified" : "Not verified yet — check your inbox for a verification link."}>
              <Input value={email} readOnly disabled aria-readonly="true" />
            </Field>
            <Field label="Full name" required>
              <Input name="name" defaultValue={name} required minLength={2} maxLength={80} autoComplete="name" />
            </Field>
            <Field label="Phone number" hint="Optional — used for SMS alerts if your school enables them.">
              <Input name="phone" type="tel" defaultValue={phone} placeholder="+234 801 234 5678" autoComplete="tel" />
            </Field>
            <SubmitButton variant="brand">Save profile</SubmitButton>
          </ActionForm>
        </div>
      </Panel>

      <Panel title={<span className="inline-flex items-center gap-2"><KeyRound className="h-4 w-4 text-[hsl(var(--brand))]" /> Password</span>} description="Changing your password signs you out of other devices">
        <div className="p-5">
          <ActionForm action={changePasswordAction} resetOnSuccess successMessage="Password changed.">
            <Field label="Current password" required>
              <Input name="currentPassword" type="password" required autoComplete="current-password" />
            </Field>
            <Field label="New password" required hint="At least 8 characters with upper & lower case letters and a number or symbol.">
              <Input name="newPassword" type="password" required minLength={8} autoComplete="new-password" />
            </Field>
            <Field label="Confirm new password" required>
              <Input name="confirmPassword" type="password" required minLength={8} autoComplete="new-password" />
            </Field>
            <SubmitButton variant="brand">Change password</SubmitButton>
          </ActionForm>
        </div>
      </Panel>

      <Panel
        className="lg:col-span-2"
        title={<span className="inline-flex items-center gap-2"><Smartphone className="h-4 w-4 text-[hsl(var(--brand))]" /> Two-factor authentication (2FA)</span>}
        description={totpEnabled ? "2FA is active. You will be asked for a 6-digit code from your authenticator app when signing in." : "Add a time-based 6-digit code from Google Authenticator, Authy or 1Password to protect your account."}
        actions={totpEnabled ? <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2.5 py-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-300"><ShieldCheck className="h-3.5 w-3.5" /> Enabled</span> : <span className="rounded-full bg-amber-500/10 px-2.5 py-1 text-[11px] font-bold text-amber-700 dark:text-amber-300">Not enabled</span>}
      >
        <div className="p-5">
          {totpEnabled ? (
            <div className="grid gap-5 lg:grid-cols-2">
              <div className="space-y-2 text-sm text-muted-foreground">
                <p>Two-factor authentication is protecting your account. You can turn it off at any time — you will need your password to confirm.</p>
                <p className="text-xs">If you lose access to your authenticator app, ask your school administrator to reset 2FA for you.</p>
              </div>
              <ActionForm action={disableTotpAction} resetOnSuccess>
                <Field label="Confirm your password to turn off 2FA" required>
                  <Input name="password" type="password" required autoComplete="current-password" />
                </Field>
                <SubmitButton variant="destructive">Turn off 2FA</SubmitButton>
              </ActionForm>
            </div>
          ) : (
            <div className="space-y-5">
              {!setup ? (
                <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <p className="max-w-xl text-sm text-muted-foreground">Generate a personal secret key, scan it with your authenticator app, and confirm with the 6-digit code to switch 2FA on.</p>
                  <Button type="button" variant="brand" onClick={begin} disabled={pending}>
                    {pending ? <Loader2 className="animate-spin" /> : <ShieldCheck />} {pending ? "Preparing…" : "Set up 2FA"}
                  </Button>
                </div>
              ) : (
                <div className="grid gap-6 lg:grid-cols-[220px_1fr]">
                  <div className="flex flex-col items-center gap-2">
                    <div className="flex h-[212px] w-[212px] items-center justify-center rounded-2xl border bg-white p-1.5">
                      {qrDataUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={qrDataUrl} alt="QR code to add this account to your authenticator app" width={200} height={200} />
                      ) : (
                        <span className="px-3 text-center text-[11px] text-muted-foreground">QR code unavailable — add the secret manually below.</span>
                      )}
                    </div>
                    <p className="text-center text-[11px] text-muted-foreground">Scan with Google Authenticator, Authy or 1Password</p>
                  </div>
                  <div className="space-y-4">
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Secret key (manual entry)</p>
                      <div className="mt-1.5 flex items-center gap-2">
                        <code className="flex-1 break-all rounded-xl border bg-muted/40 px-3 py-2 font-mono text-sm font-semibold">{setup.secret}</code>
                        <Button type="button" variant="outline" size="sm" onClick={copySecret}>{copied ? <Check /> : <Copy />} {copied ? "Copied" : "Copy"}</Button>
                      </div>
                      <p className="mt-1.5 text-[11px] text-muted-foreground">Time-based, 6 digits, 30-second period. Keep this secret private.</p>
                    </div>
                    {setup.uri ? (
                      <details className="text-xs text-muted-foreground">
                        <summary className="cursor-pointer font-semibold text-[hsl(var(--brand))]">Show otpauth link for mobile apps</summary>
                        <code className="mt-1.5 block break-all rounded-xl border bg-muted/40 px-3 py-2 font-mono text-[11px]">{setup.uri}</code>
                      </details>
                    ) : null}
                    <ActionForm action={enableTotpAction} successMessage="Two-factor authentication enabled.">
                      <Field label="6-digit code from your authenticator app" required>
                        <Input name="code" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} minLength={6} required placeholder="123456" autoComplete="one-time-code" className="w-40 font-mono text-lg tracking-[0.3em]" />
                      </Field>
                      <div className="flex flex-wrap gap-2">
                        <SubmitButton variant="brand">Verify &amp; enable 2FA</SubmitButton>
                        <Button type="button" variant="ghost" onClick={() => setSetup(null)}>Cancel</Button>
                      </div>
                    </ActionForm>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </Panel>
    </div>
  );
}

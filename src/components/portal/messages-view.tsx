import Link from "next/link";
import { MessageSquarePlus, MessagesSquare, Send } from "lucide-react";
import { sendMessageAction } from "@/actions/content";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { Field, Input, Select, Textarea } from "@/components/ui/fields";
import { EmptyRow, Panel } from "@/components/portal/ui";
import { formatDateTime, formatTimeAgo, initials } from "@/lib/utils";
import { cn } from "@/lib/utils";
import type { ContactOption, InboxThread } from "@/lib/messages-server";

export function MessagesView({
  slug,
  portal,
  threads,
  contacts,
  selectedId,
}: {
  slug: string;
  portal: string;
  threads: InboxThread[];
  contacts: ContactOption[];
  selectedId?: string;
}) {
  const selected = threads.find((t) => t.id === selectedId) ?? threads[0] ?? null;
  const base = `/s/${slug}/${portal}/messages`;

  return (
    <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
      <div className="space-y-4">
        <Panel title={`Conversations (${threads.length})`}>
          {threads.length === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-muted-foreground">No conversations yet. Start one below.</p>
          ) : (
            <ul className="max-h-[420px] divide-y overflow-y-auto">
              {threads.map((t) => {
                const last = t.messages[t.messages.length - 1];
                const active = selected?.id === t.id;
                return (
                  <li key={t.id}>
                    <Link
                      href={`${base}?thread=${t.id}`}
                      className={cn("block px-4 py-3 transition-colors", active ? "bg-[rgb(var(--brand) / 0.08)]" : "hover:bg-milk-deep/50")}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-sm font-bold">{t.others.join(", ") || t.subject}</p>
                        <span className="shrink-0 text-[10px] text-muted-foreground">{formatTimeAgo(t.lastMessageAt)}</span>
                      </div>
                      <p className="truncate text-xs text-muted-foreground">{t.subject}</p>
                      {last ? <p className="mt-0.5 line-clamp-1 text-xs text-muted-foreground">{last.mine ? "You: " : ""}{last.body}</p> : null}
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>

        {contacts.length ? (
          <details className="group sv-card overflow-hidden" open={threads.length === 0}>
            <summary className="flex cursor-pointer list-none items-center gap-2 px-5 py-3.5 text-sm font-bold text-[rgb(var(--brand))]">
              <MessageSquarePlus className="h-4 w-4" /> New conversation
            </summary>
            <div className="border-t p-5">
              <ActionForm
                action={sendMessageAction}
                resetOnSuccess
                successMessage="Message sent."
              >
                <input type="hidden" name="slug" value={slug} />
                <Field label="To" required>
                  <Select name="recipientUserId" required defaultValue="">
                    <option value="" disabled>Select a person…</option>
                    {contacts.map((c) => (
                      <option key={c.id} value={c.id}>{c.name} — {c.roleLabel}</option>
                    ))}
                  </Select>
                </Field>
                <Field label="Subject"><Input name="subject" placeholder="e.g. About Tobi's mathematics progress" /></Field>
                <Field label="Message" required><Textarea name="body" rows={4} required placeholder="Write your message…" /></Field>
                <SubmitButton variant="brand" size="sm"><Send /> Send message</SubmitButton>
              </ActionForm>
            </div>
          </details>
        ) : null}
      </div>

      {selected ? (
        <Panel
          title={selected.others.length ? selected.others.join(", ") : selected.subject}
          description={`${selected.subject} · ${selected.messages.length} message${selected.messages.length === 1 ? "" : "s"}`}
        >
          <div className="max-h-[460px] space-y-4 overflow-y-auto p-5">
            {selected.messages.map((m) => (
              <div key={m.id} className={cn("flex gap-3", m.mine ? "flex-row-reverse" : "")}>
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[rgb(var(--brand) / 0.12)] text-[11px] font-bold text-[rgb(var(--brand))]">
                  {initials(m.senderName === "You" ? "You" : m.senderName)}
                </div>
                <div className={cn("max-w-[80%] rounded-2xl px-4 py-2.5 text-sm", m.mine ? "bg-[rgb(var(--brand))] text-[rgb(var(--brand-foreground))]" : "bg-muted")}>
                  <p className="whitespace-pre-line">{m.body}</p>
                  <p className={cn("mt-1 text-[10px]", m.mine ? "opacity-80" : "text-muted-foreground")}>{formatDateTime(m.createdAt)}</p>
                </div>
              </div>
            ))}
            {selected.messages.length === 0 ? <EmptyRow colSpan={1}>No messages yet.</EmptyRow> : null}
          </div>
          <div className="border-t p-4">
            <ActionForm action={sendMessageAction} resetOnSuccess className="space-y-3" successMessage="Reply sent.">
              <input type="hidden" name="slug" value={slug} />
              <input type="hidden" name="threadId" value={selected.id} />
              <Textarea name="body" rows={3} required placeholder="Write a reply…" aria-label="Reply message" />
              <div className="flex justify-end">
                <SubmitButton variant="brand" size="sm"><Send /> Send reply</SubmitButton>
              </div>
            </ActionForm>
          </div>
        </Panel>
      ) : (
        <Panel>
          <div className="flex flex-col items-center justify-center gap-2 px-5 py-20 text-center">
            <MessagesSquare className="h-8 w-8 text-muted-foreground" />
            <p className="text-sm font-semibold">No conversation selected</p>
            <p className="max-w-sm text-xs text-muted-foreground">Start a new conversation with a staff member or parent using the form on the left. Replies arrive here and in your notifications.</p>
          </div>
        </Panel>
      )}
    </div>
  );
}

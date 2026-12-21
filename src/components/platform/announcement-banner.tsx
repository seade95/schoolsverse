import * as React from "react";
import { BellRing, CheckCircle2, Info, TriangleAlert, X } from "lucide-react";
import type { SystemAnnouncement } from "@/lib/platform";
import { cn } from "@/lib/utils";

const TONES = {
  info: "border-sky-500/30 bg-sky-500/10 text-sky-900 dark:text-sky-100",
  warning: "border-amber-500/40 bg-amber-500/15 text-amber-950 dark:text-amber-100",
  success: "border-emerald-500/30 bg-emerald-500/10 text-emerald-900 dark:text-emerald-100",
} as const;

/** Platform-wide announcement banner rendered at the top of public and portal pages. */
export function AnnouncementBanner({ announcement, className }: { announcement: SystemAnnouncement | null; className?: string }) {
  const [dismissed, setDismissed] = React.useState(false);
  if (!announcement || dismissed) return null;
  const Icon = announcement.tone === "warning" ? TriangleAlert : announcement.tone === "success" ? CheckCircle2 : Info;
  return (
    <div role="status" className={cn("border-b", TONES[announcement.tone ?? "info"], className)}>
      <div className="mx-auto flex max-w-7xl items-center gap-2.5 px-4 py-2 text-sm sm:px-6">
        <Icon className="h-4 w-4 shrink-0" />
        <p className="min-w-0 flex-1 font-medium">{announcement.message}</p>
        {announcement.linkUrl && announcement.linkLabel ? (
          <a href={announcement.linkUrl} className="shrink-0 rounded-lg border border-current/30 px-2.5 py-1 text-xs font-bold hover:bg-white/20">
            {announcement.linkLabel}
          </a>
        ) : null}
        <button
          type="button"
          onClick={() => setDismissed(true)}
          aria-label="Dismiss announcement"
          className="shrink-0 rounded-lg p-1 hover:bg-black/5 dark:hover:bg-white/10"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

export function AnnouncementIcon({ className }: { className?: string }) {
  return <BellRing className={className} />;
}

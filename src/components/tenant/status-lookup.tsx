"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/fields";

export function StatusLookup({ base, initialRef = "" }: { base: string; initialRef?: string }) {
  const router = useRouter();
  const [ref, setRef] = React.useState(initialRef);
  const [pending, setPending] = React.useState(false);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const clean = ref.trim().toUpperCase();
        if (!clean) return;
        setPending(true);
        router.push(`${base}/apply/status?ref=${encodeURIComponent(clean)}`);
      }}
      className="flex flex-col gap-3 sm:flex-row sm:items-end"
    >
      <Field label="Application reference number" htmlFor="ref" className="flex-1" hint="It looks like APP-2026-XXXXXX and was shown after you applied.">
        <Input id="ref" value={ref} onChange={(e) => setRef(e.target.value)} placeholder="APP-2026-AB12CD" className="font-mono uppercase" autoComplete="off" required />
      </Field>
      <Button type="submit" variant="gradient" size="lg" disabled={pending || !ref.trim()} className="sm:mb-[26px]">
        <Search /> {pending ? "Checking…" : "Check status"}
      </Button>
    </form>
  );
}

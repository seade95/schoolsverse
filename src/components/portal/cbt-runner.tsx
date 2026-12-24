"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, CheckCircle2, Clock, FileText, Send } from "lucide-react";
import { toast } from "sonner";
import { saveExamProgressAction, submitExamAttemptAction } from "@/actions/learning";
import { idleState } from "@/lib/form";
import { Input, Textarea } from "@/components/ui/fields";
import { Button } from "@/components/ui/button";
import { Panel, Pill } from "@/components/portal/ui";
import { cn } from "@/lib/utils";

export interface CbtQuestion {
  id: string;
  type: "mcq" | "true_false" | "short" | "fill_blank" | "essay";
  prompt: string;
  options: string[];
  marks: number;
  imageUrl?: string;
}

export function CbtRunner({
  slug,
  exam,
  questions,
  initialAnswers,
  startedAt,
}: {
  slug: string;
  exam: { id: string; title: string; description: string; durationMinutes: number };
  questions: CbtQuestion[];
  initialAnswers: Record<string, string>;
  startedAt: number | null;
}) {
  const router = useRouter();
  const [answers, setAnswers] = React.useState<Record<string, string>>(initialAnswers);
  const [submitting, setSubmitting] = React.useState(false);
  const [submitted, setSubmitted] = React.useState(false);
  const [savedAt, setSavedAt] = React.useState<number | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const deadlineRef = React.useRef<number>((startedAt ?? Date.now()) + exam.durationMinutes * 60_000);
  const [remaining, setRemaining] = React.useState(Math.max(0, Math.ceil((deadlineRef.current - Date.now()) / 1000)));
  const submittedRef = React.useRef(false);
  const submittingRef = React.useRef(false);
  const autoSubmitRef = React.useRef(false);
  const answersRef = React.useRef(answers);
  answersRef.current = answers;

  const totalMarks = questions.reduce((sum, q) => sum + q.marks, 0);

  const buildSubmitData = React.useCallback(() => {
    const fd = new FormData();
    fd.set("slug", slug);
    fd.set("examId", exam.id);
    for (const q of questions) fd.set(`q_${q.id}`, answersRef.current[q.id] ?? "");
    return fd;
  }, [slug, exam.id, questions]);

  const handleSubmit = React.useCallback(async () => {
    if (submittedRef.current || submittingRef.current) return;
    submittingRef.current = true;
    setSubmitting(true);
    setError(null);
    try {
      const res = await submitExamAttemptAction(idleState, buildSubmitData());
      if (res.ok) {
        submittedRef.current = true;
        setSubmitted(true);
        toast.success(res.message ?? "Exam submitted.");
        router.refresh();
      } else {
        setError(res.message ?? "Could not submit the exam. Please try again.");
        toast.error(res.message ?? "Could not submit the exam.");
      }
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }, [buildSubmitData, router]);

  // Countdown timer; auto-submits when time runs out.
  React.useEffect(() => {
    if (submitted) return;
    const tick = () => {
      const left = Math.max(0, Math.ceil((deadlineRef.current - Date.now()) / 1000));
      setRemaining(left);
      if (left <= 0 && !autoSubmitRef.current) {
        autoSubmitRef.current = true;
        void handleSubmit();
      }
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [handleSubmit, submitted]);

  // Debounced autosave of answers to the server and localStorage fallback.
  React.useEffect(() => {
    if (submitted) return;
    try {
      window.localStorage.setItem(`cbt-draft:${exam.id}`, JSON.stringify(answers));
    } catch {
      /* storage may be unavailable */
    }
    const timer = window.setTimeout(async () => {
      const fd = new FormData();
      fd.set("slug", slug);
      fd.set("examId", exam.id);
      fd.set("answers", JSON.stringify(answers));
      try {
        const res = await saveExamProgressAction(idleState, fd);
        if (res.ok) setSavedAt(Date.now());
      } catch {
        /* offline or network hiccup — answers remain in local state/localStorage */
      }
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [answers, exam.id, slug, submitted]);

  // Warn before leaving with unsaved / in-progress answers.
  React.useEffect(() => {
    if (submitted) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [submitted]);

  if (submitted) {
    return (
      <Panel title={exam.title} description="Your answers have been submitted and marked.">
        <div className="flex items-center gap-2 px-5 py-8 text-sm font-semibold text-green-700">
          <CheckCircle2 className="h-4 w-4" /> Exam submitted successfully.
        </div>
      </Panel>
    );
  }

  const mins = Math.floor(remaining / 60);
  const secs = remaining % 60;

  return (
    <div className="space-y-5">
      <Panel
        title={exam.title}
        description={exam.description || `${questions.length} question${questions.length === 1 ? "" : "s"} · ${totalMarks} marks`}
        actions={
          <>
            <Pill tone={remaining <= 60 ? "red" : remaining <= 300 ? "amber" : "blue"}>
              <Clock className="mr-1 inline h-3.5 w-3.5" />
              {String(mins).padStart(2, "0")}:{String(secs).padStart(2, "0")}
            </Pill>
            <Pill tone="slate">{Object.values(answers).filter((a) => a.trim()).length} / {questions.length} answered</Pill>
          </>
        }
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b px-5 py-3 text-xs text-muted-foreground">
          <span>Answers autosave while you work. The exam submits automatically when the timer reaches zero.</span>
          <span className="inline-flex items-center gap-1 text-primary">
            <FileText className="h-3.5 w-3.5" /> {savedAt ? `Draft saved ${new Date(savedAt).toLocaleTimeString()}` : "Draft not saved yet"}
          </span>
        </div>

        {error ? (
          <div role="alert" className="mx-5 mt-4 flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-3.5 py-3 text-sm text-destructive">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /> {error}
          </div>
        ) : null}

        <ol className="divide-y">
          {questions.map((q, idx) => (
            <li key={q.id} className="space-y-3 px-5 py-4">
              <div className="flex items-start justify-between gap-3">
                <p className="text-sm font-semibold leading-relaxed">
                  <span className="mr-1.5 text-muted-foreground">{idx + 1}.</span>
                  {q.prompt}
                </p>
                <Pill tone="slate">{q.marks} mark{q.marks === 1 ? "" : "s"}</Pill>
              </div>
              {q.imageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={q.imageUrl} alt="Question illustration" className="max-h-64 rounded-xl border object-contain" />
              ) : null}

              {q.type === "mcq" ? (
                <div className="grid gap-2">
                  {q.options.map((opt, i) => (
                    <label
                      key={i}
                      className={cn(
                        "flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-sm transition-colors",
                        answers[q.id] === opt ? "border-primary bg-lightgreen-50 font-semibold" : "hover:bg-milk",
                      )}
                    >
                      <input
                        type="radio"
                        name={`q_${q.id}`}
                        value={opt}
                        checked={answers[q.id] === opt}
                        onChange={() => setAnswers((a) => ({ ...a, [q.id]: opt }))}
                        className="h-4 w-4 accent-primary"
                      />
                      <span className="font-semibold text-muted-foreground">{String.fromCharCode(65 + i)}.</span> {opt}
                    </label>
                  ))}
                </div>
              ) : q.type === "true_false" ? (
                <div className="flex gap-3">
                  {["True", "False"].map((opt) => (
                    <label
                      key={opt}
                      className={cn(
                        "flex cursor-pointer items-center gap-2 rounded-xl border px-4 py-2 text-sm transition-colors",
                        answers[q.id] === opt ? "border-primary bg-lightgreen-50 font-semibold" : "hover:bg-milk",
                      )}
                    >
                      <input
                        type="radio"
                        name={`q_${q.id}`}
                        value={opt}
                        checked={answers[q.id] === opt}
                        onChange={() => setAnswers((a) => ({ ...a, [q.id]: opt }))}
                        className="h-4 w-4 accent-primary"
                      />
                      {opt}
                    </label>
                  ))}
                </div>
              ) : q.type === "essay" ? (
                <Textarea
                  rows={6}
                  value={answers[q.id] ?? ""}
                  onChange={(e) => setAnswers((a) => ({ ...a, [q.id]: e.target.value }))}
                  placeholder="Write your essay answer here…"
                />
              ) : (
                <Input
                  value={answers[q.id] ?? ""}
                  onChange={(e) => setAnswers((a) => ({ ...a, [q.id]: e.target.value }))}
                  placeholder={q.type === "fill_blank" ? "Fill in the blank…" : "Type your answer…"}
                />
              )}
            </li>
          ))}
        </ol>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t px-5 py-4">
          <p className="text-xs text-muted-foreground">Check your answers before submitting. You cannot edit after submission.</p>
          <Button variant="brand" onClick={() => void handleSubmit()} disabled={submitting}>
            <Send /> {submitting ? "Submitting…" : "Submit exam"}
          </Button>
        </div>
      </Panel>
    </div>
  );
}

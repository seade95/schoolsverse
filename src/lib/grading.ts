import { DEFAULT_WEIGHTS, GRADE_BANDS, type GradeBand, type GradingMode, type Weights } from "./levels";

export interface ScoreInput {
  ca1: number | null | undefined;
  ca2: number | null | undefined;
  exam: number | null | undefined;
}

export interface ScoreResult {
  total: number | null;
  grade: string;
  remark: string;
}

export function isValidWeights(w: Weights): boolean {
  const nums = [w.ca1, w.ca2, w.exam];
  return nums.every((n) => Number.isFinite(n) && n >= 0) && w.ca1 + w.ca2 + w.exam === 100;
}

export function normalizeWeights(input: Partial<Weights> | null | undefined): Weights {
  const w = {
    ca1: Number(input?.ca1 ?? DEFAULT_WEIGHTS.ca1),
    ca2: Number(input?.ca2 ?? DEFAULT_WEIGHTS.ca2),
    exam: Number(input?.exam ?? DEFAULT_WEIGHTS.exam),
  };
  return isValidWeights(w) ? w : { ...DEFAULT_WEIGHTS };
}

/** Validate each component against its weight. Returns an error message or null. */
export function validateComponent(value: number | null | undefined, max: number, label: string): string | null {
  if (value === null || value === undefined) return null;
  if (!Number.isInteger(value)) return `${label} must be a whole number.`;
  if (value < 0) return `${label} cannot be negative.`;
  if (value > max) return `${label} cannot exceed ${max}.`;
  return null;
}

export function gradeForScore(score: number, mode: GradingMode, bands?: GradeBand[] | null): { grade: string; remark: string } {
  if (mode === "developmental") return { grade: "", remark: "" };
  const table = bands && bands.length ? bands : GRADE_BANDS[mode];
  const clamped = Math.max(0, Math.min(100, score));
  for (const band of table) {
    if (clamped >= band.min && clamped <= band.max) return { grade: band.grade, remark: band.remark };
  }
  return { grade: "", remark: "" };
}

export function bandFromGrade(grade: string, mode: GradingMode, bands?: GradeBand[] | null): GradeBand | null {
  const table = bands && bands.length ? bands : mode === "developmental" ? [] : GRADE_BANDS[mode];
  return table.find((b) => b.grade === grade) ?? null;
}

/**
 * Compute total, grade and remark from raw component scores.
 * A total is produced only when all three components are present.
 */
export function computeScore(input: ScoreInput, weights: Weights, mode: GradingMode, bands?: GradeBand[] | null): ScoreResult {
  const { ca1, ca2, exam } = input;
  const complete = ca1 !== null && ca1 !== undefined && ca2 !== null && ca2 !== undefined && exam !== null && exam !== undefined;
  if (!complete) {
    // partial totals still shown so teachers see progress, but never graded
    const partial = (ca1 ?? 0) + (ca2 ?? 0) + (exam ?? 0);
    const any = ca1 != null || ca2 != null || exam != null;
    return { total: any ? partial : null, grade: "", remark: "" };
  }
  const e1 = validateComponent(ca1, weights.ca1, "CA 1");
  const e2 = validateComponent(ca2, weights.ca2, "CA 2");
  const e3 = validateComponent(exam, weights.exam, "Exam");
  if (e1 || e2 || e3) throw new Error(e1 ?? e2 ?? e3 ?? "Invalid score");
  const total = ca1 + ca2 + exam;
  const { grade, remark } = gradeForScore(total, mode, bands);
  return { total, grade, remark };
}

/** Split credits: ca1 + ca2 together carry the CA portion. */
export function caTotal(ca1: number | null | undefined, ca2: number | null | undefined) {
  return (ca1 ?? 0) + (ca2 ?? 0);
}

/**
 * Standard competition ranking ("1224"). Higher is better.
 * Items without a numeric score are omitted.
 */
export function rankScores(items: { id: string; score: number | null | undefined }[]): Map<string, { position: number; size: number }> {
  const scored = items.filter((i): i is { id: string; score: number } => typeof i.score === "number" && !Number.isNaN(i.score));
  const sorted = [...scored].sort((a, b) => b.score - a.score);
  const map = new Map<string, { position: number; size: number }>();
  let lastScore: number | null = null;
  let lastPos = 0;
  sorted.forEach((item, idx) => {
    const pos = lastScore !== null && item.score === lastScore ? lastPos : idx + 1;
    lastScore = item.score;
    lastPos = pos;
    map.set(item.id, { position: pos, size: sorted.length });
  });
  return map;
}

export function average(values: number[]): number {
  if (!values.length) return 0;
  return values.reduce((a, b) => a + b, 0) / values.length;
}

export function round1(n: number) {
  return Math.round(n * 10) / 10;
}

/** Cumulative (annual) score: mean of the term averages available so far. */
export function cumulativeAverage(termAverages: (number | null | undefined)[]): number | null {
  const vals = termAverages.filter((v): v is number => typeof v === "number");
  if (!vals.length) return null;
  return round1(average(vals));
}

export const RESULT_STATUS_FLOW = ["draft", "submitted", "approved", "published"] as const;
export type ResultStatus = (typeof RESULT_STATUS_FLOW)[number] | "withheld";

export const RESULT_STATUS_LABELS: Record<ResultStatus, string> = {
  draft: "Draft â€” with subject teacher",
  submitted: "Submitted â€” awaiting approval",
  approved: "Approved â€” ready to publish",
  published: "Published",
  withheld: "Withheld",
};

/** Legal workflow transitions. Published/withheld can be reverted by an admin. */
export function canTransitionResult(from: string, to: string): boolean {
  const allowed: Record<string, string[]> = {
    draft: ["submitted"],
    submitted: ["approved", "draft"],
    approved: ["published", "withheld", "draft"],
    published: ["withheld"],
    withheld: ["published", "approved"],
  };
  return (allowed[from] ?? []).includes(to);
}

export function remarkForAverage(avg: number): string {
  if (avg >= 80) return "An outstanding performance. Keep soaring!";
  if (avg >= 70) return "An excellent result. Well done!";
  if (avg >= 60) return "A very good result. Keep it up.";
  if (avg >= 50) return "A good result. There is room to do even better.";
  if (avg >= 40) return "A fair performance. More effort is needed.";
  return "Below expectation. Requires significant improvement and support.";
}



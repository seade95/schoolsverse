import { Phone, Mail, MapPin, CalendarDays, Users } from "lucide-react";
import type { ReportCardData } from "@/lib/results";
import { formatDate, ordinal, titleCase } from "@/lib/utils";
import { levelLabel } from "@/lib/levels";
import { DEVELOPMENTAL_RATINGS } from "@/lib/levels";

/** Branded, printable terminal report sheet. Pure presentational component (server + client safe). */
export function ReportCardView({ report, watermarked = false }: { report: ReportCardData; watermarked?: boolean }) {
  const r = report;
  const developmental = r.gradingMode === "developmental";
  const attendancePct = r.attendanceTotal > 0 ? Math.round((r.attendancePresent / r.attendanceTotal) * 100) : null;
  const brand = r.school.primaryColor || "#0f766e";
  const brand2 = r.school.secondaryColor || "#0369a1";

  return (
    <article className="overflow-hidden rounded-2xl border bg-white text-slate-900 shadow-lift print:rounded-none print:border-0 print:shadow-none" aria-label={`${r.term.name} report card for ${r.student.name}`}>
      {/* Letterhead */}
      <header className="relative overflow-hidden px-6 py-6 text-white sm:px-8" style={{ background: `linear-gradient(120deg, ${brand}, ${brand2})` }}>
        <div className="pointer-events-none absolute inset-0 opacity-10 sv-grid-bg" aria-hidden />
        <div className="relative flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            {r.school.logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={r.school.logoUrl} alt="" className="h-14 w-14 rounded-2xl bg-white object-cover p-1" />
            ) : (
              <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white/20 text-xl font-extrabold backdrop-blur">
                {r.school.name.split(/\s+/).slice(0, 2).map((w) => w[0]).join("")}
              </span>
            )}
            <div>
              <h2 className="text-xl font-extrabold uppercase tracking-wide sm:text-2xl">{r.school.name}</h2>
              {r.school.motto ? <p className="text-xs font-medium opacity-85 sm:text-sm">&ldquo;{r.school.motto}&rdquo;</p> : null}
              <p className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-[11px] opacity-85">
                {r.school.address ? (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3 w-3" /> {[r.school.address, r.school.city, r.school.state].filter(Boolean).join(", ")}
                  </span>
                ) : null}
                {r.school.phone ? (
                  <span className="inline-flex items-center gap-1">
                    <Phone className="h-3 w-3" /> {r.school.phone}
                  </span>
                ) : null}
                {r.school.email ? (
                  <span className="inline-flex items-center gap-1">
                    <Mail className="h-3 w-3" /> {r.school.email}
                  </span>
                ) : null}
              </p>
            </div>
          </div>
          <div className="text-right">
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] opacity-80">Terminal report sheet</p>
            <p className="text-lg font-extrabold">{r.term.name}</p>
            <p className="text-xs opacity-85">{r.session} academic session</p>
          </div>
        </div>
      </header>

      {/* Student bio */}
      <div className="grid gap-x-6 gap-y-3 border-b border-slate-200 px-6 py-5 text-sm sm:grid-cols-4 sm:px-8">
        <Bio label="Student name" value={r.student.name} className="sm:col-span-2" />
        <Bio label="Admission no." value={r.student.admissionNumber} />
        <Bio label="Class" value={`${r.className}${r.armName ? ` ${r.armName}` : ""}`} />
        <Bio label="Level" value={levelLabel(r.student.level)} />
        <Bio label="Attendance" value={`${r.attendancePresent} / ${r.attendanceTotal} days${attendancePct !== null ? ` (${attendancePct}%)` : ""}`} className="sm:col-span-2" />
      </div>

      {/* Scores */}
      <div className="overflow-x-auto px-4 py-5 sm:px-8">
        <table className="w-full min-w-[560px] border-collapse text-left text-sm">
          <thead>
            <tr className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              <th className="border-b-2 border-slate-900 px-2 py-2">Subject</th>
              {!developmental ? (
                <>
                  <th className="border-b-2 border-slate-900 px-2 py-2 text-center">CA 1</th>
                  <th className="border-b-2 border-slate-900 px-2 py-2 text-center">CA 2</th>
                  <th className="border-b-2 border-slate-900 px-2 py-2 text-center">Exam</th>
                </>
              ) : null}
              <th className="border-b-2 border-slate-900 px-2 py-2 text-center">{developmental ? "Rating" : "Total"}</th>
              {!developmental ? <th className="border-b-2 border-slate-900 px-2 py-2 text-center">Grade</th> : null}
              <th className="border-b-2 border-slate-900 px-2 py-2">Remark</th>
              {!developmental ? <th className="hidden border-b-2 border-slate-900 px-2 py-2 text-center sm:table-cell">Class avg</th> : null}
            </tr>
          </thead>
          <tbody>
            {r.subjects.map((s) => (
              <tr key={s.subjectId} className="border-b border-slate-100">
                <td className="px-2 py-2.5 font-semibold">{s.subject}</td>
                {!developmental ? (
                  <>
                    <td className="px-2 py-2.5 text-center tabular-nums">{s.ca1 ?? "–"}</td>
                    <td className="px-2 py-2.5 text-center tabular-nums">{s.ca2 ?? "–"}</td>
                    <td className="px-2 py-2.5 text-center tabular-nums">{s.exam ?? "–"}</td>
                  </>
                ) : null}
                <td className="px-2 py-2.5 text-center font-extrabold tabular-nums">{developmental ? s.grade || s.remark || "–" : (s.total ?? "–")}</td>
                {!developmental ? (
                  <td className="px-2 py-2.5 text-center">
                    <span className="inline-flex min-w-9 items-center justify-center rounded-md px-2 py-0.5 text-xs font-extrabold" style={{ background: `${brand}1a`, color: brand }}>
                      {s.grade || "–"}
                    </span>
                  </td>
                ) : null}
                <td className="px-2 py-2.5 text-slate-600">{s.remark || "–"}</td>
                {!developmental ? <td className="hidden px-2 py-2.5 text-center tabular-nums text-slate-500 sm:table-cell">{s.classAverage ?? "–"}</td> : null}
              </tr>
            ))}
            {r.subjects.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-2 py-8 text-center text-slate-500">
                  No subject scores have been recorded for this term yet.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>

      {/* Summary */}
      {!developmental ? (
        <div className="grid grid-cols-2 gap-3 px-6 pb-5 sm:grid-cols-4 sm:px-8">
          <Summary label="Total score" value={`${r.totalScore} / ${r.totalObtainable}`} />
          <Summary label="Average" value={r.average !== null ? `${r.average}%` : "–"} />
          <Summary label="Position" value={r.position ? `${ordinal(r.position)} of ${r.positionOutOf}` : "–"} />
          <Summary label="Subjects offered" value={String(r.subjects.length)} />
        </div>
      ) : (
        <div className="px-6 pb-5 sm:px-8">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-600">
            <p className="font-bold text-slate-900">Developmental rating key</p>
            <p className="mt-1">{DEVELOPMENTAL_RATINGS.map((x) => `${x.short} (${x.value}) = ${x.label}`).join(" · ")}</p>
          </div>
        </div>
      )}

      {/* Affective / psychomotor */}
      {r.affective.length || r.psychomotor.length ? (
        <div className="grid gap-4 border-t border-slate-200 px-6 py-5 sm:grid-cols-2 sm:px-8">
          {r.affective.length ? <RatingsTable title="Affective domain" rows={r.affective} /> : null}
          {r.psychomotor.length ? <RatingsTable title="Psychomotor skills" rows={r.psychomotor} /> : null}
        </div>
      ) : null}

      {/* Comments */}
      <div className="grid gap-4 border-t border-slate-200 px-6 py-5 sm:grid-cols-2 sm:px-8">
        <Comment title="Form teacher's comment" body={r.teacherComment} />
        <Comment title="Principal's comment" body={r.principalComment} />
      </div>

      {/* Footer */}
      <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-6 py-4 text-[11px] text-slate-500 sm:px-8">
        <span className="inline-flex items-center gap-1.5">
          <CalendarDays className="h-3.5 w-3.5" /> Published {r.publishedAt ? formatDate(r.publishedAt) : "—"}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Users className="h-3.5 w-3.5" /> Generated by {r.school.name} · Powered by Schoolsverse
        </span>
      </footer>
      {watermarked ? <p className="bg-slate-900 px-4 py-1.5 text-center text-[10px] font-semibold uppercase tracking-wider text-white">Viewed with a result checker card</p> : null}
    </article>
  );
}

function Bio({ label, value, className }: { label: string; value: string; className?: string }) {
  return (
    <div className={className}>
      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">{label}</p>
      <p className="mt-0.5 font-bold">{value}</p>
    </div>
  );
}

function Summary({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5">
      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">{label}</p>
      <p className="mt-0.5 text-base font-extrabold">{value}</p>
    </div>
  );
}

function RatingsTable({ title, rows }: { title: string; rows: { trait: string; rating: string }[] }) {
  return (
    <div className="rounded-xl border border-slate-200 p-4">
      <p className="text-xs font-extrabold uppercase tracking-wider text-slate-700">{title}</p>
      <ul className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs">
        {rows.map((x, i) => (
          <li key={`${x.trait}-${i}`} className="flex items-center justify-between gap-2">
            <span className="text-slate-600">{titleCase(x.trait)}</span>
            <span className="font-bold">{x.rating || "–"}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Comment({ title, body }: { title: string; body: string }) {
  return (
    <div>
      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">{title}</p>
      <p className="mt-1 text-sm italic leading-relaxed text-slate-700">{body ? `“${body}”` : "—"}</p>
    </div>
  );
}

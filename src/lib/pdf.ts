import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import type { ReportCardData } from "@/lib/results";
import { PALETTE } from "@/lib/design-tokens";
import { ensureContrastWithWhite } from "@/lib/color";

/* -------------------------------------------------------------------------- */
/*  Shared helpers                                                            */
/* -------------------------------------------------------------------------- */

/** Standard PDF fonts only cover WinAnsi; normalise common typography and strip the rest. */
export function pdfText(input: string | null | undefined): string {
  if (!input) return "";
  return String(input)
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/\u2026/g, "...")
    .replace(/\u20A6/g, "NGN ")
    .replace(/\u00B7/g, "-")
    .replace(/\t/g, " ")
    .replace(/[^\x20-\x7E\xA0-\xFF\n]/g, "");
}

function hexToTuple(hex: string | null | undefined, fallback: string = PALETTE.green700): [number, number, number] {
  const m = /^#?([0-9a-fA-F]{6})$/.exec(hex ?? "");
  const value = m ? m[1] : fallback.replace(/^#/, "");
  const n = parseInt(value, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function tokenColor(hex: string) {
  const [r, g, b] = hexToTuple(hex);
  return rgb(r / 255, g / 255, b / 255);
}

/** Tenant header colour, auto-darkened until white text passes WCAG AA. */
function headerColor(hex: string | null | undefined) {
  return tokenColor(ensureContrastWithWhite(hex && /^#[0-9a-fA-F]{6}$/.test(hex) ? hex : PALETTE.green700, 4.5));
}

const INK = tokenColor(PALETTE.ink);
const MUTED = tokenColor(PALETTE.inkMuted);
const LINE = tokenColor(PALETTE.border);
const WHITE = tokenColor(PALETTE.white);
const MILK = tokenColor(PALETTE.milk);
const MILK_DEEP = tokenColor(PALETTE.milkDeep);
const LIGHTGREEN_100 = tokenColor(PALETTE.lightgreen100);
const LIGHTGREEN_300 = tokenColor(PALETTE.lightgreen300);
const GREEN_900 = tokenColor(PALETTE.green900);
const GREEN_700 = tokenColor(PALETTE.green700);
const DANGER = tokenColor(PALETTE.danger);
const DANGER_SOFT = tokenColor(PALETTE.dangerSoft);

function fitText(text: string, font: PDFFont, size: number, maxWidth: number): string {
  let t = pdfText(text);
  if (font.widthOfTextAtSize(t, size) <= maxWidth) return t;
  while (t.length > 1 && font.widthOfTextAtSize(`${t}...`, size) > maxWidth) t = t.slice(0, -1);
  return `${t}...`;
}

function wrapText(text: string, font: PDFFont, size: number, maxWidth: number): string[] {
  const paragraphs = pdfText(text).split(/\r?\n/);
  const lines: string[] = [];
  for (const para of paragraphs) {
    const words = para.split(/\s+/).filter(Boolean);
    if (!words.length) {
      lines.push("");
      continue;
    }
    let line = "";
    for (const word of words) {
      const next = line ? `${line} ${word}` : word;
      if (font.widthOfTextAtSize(next, size) <= maxWidth) {
        line = next;
      } else {
        if (line) lines.push(line);
        // Hard-break very long single tokens.
        let w = word;
        while (font.widthOfTextAtSize(w, size) > maxWidth && w.length > 1) {
          let cut = w.length;
          while (cut > 1 && font.widthOfTextAtSize(w.slice(0, cut), size) > maxWidth) cut--;
          lines.push(w.slice(0, cut));
          w = w.slice(cut);
        }
        line = w;
      }
    }
    if (line) lines.push(line);
  }
  return lines;
}

function money(currency: string, amount: number): string {
  const n = Math.round(amount).toLocaleString("en-NG");
  const symbol = ["NGN", "₦"].includes(currency) ? "NGN " : `${currency} `;
  return `${symbol}${n}`;
}

function longDate(d: Date | string | null | undefined): string {
  if (!d) return "-";
  const dt = d instanceof Date ? d : new Date(d);
  if (Number.isNaN(dt.getTime())) return "-";
  return dt.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
}

function shortDateTime(d: Date | string | null | undefined): string {
  if (!d) return "-";
  const dt = d instanceof Date ? d : new Date(d);
  if (Number.isNaN(dt.getTime())) return "-";
  return dt.toLocaleString("en-GB", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

const ONES = ["", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"];
const TENS = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];

function belowThousand(n: number): string {
  let out = "";
  if (n >= 100) {
    out += `${ONES[Math.floor(n / 100)]} hundred`;
    n %= 100;
    if (n) out += " and ";
  }
  if (n >= 20) {
    out += TENS[Math.floor(n / 10)];
    if (n % 10) out += `-${ONES[n % 10]}`;
  } else if (n > 0) {
    out += ONES[n];
  }
  return out;
}

export function numberToWords(value: number): string {
  const n = Math.floor(Math.abs(value));
  if (n === 0) return "zero";
  const scales: [number, string][] = [
    [1_000_000_000, "billion"],
    [1_000_000, "million"],
    [1_000, "thousand"],
  ];
  let remaining = n;
  const parts: string[] = [];
  for (const [scale, name] of scales) {
    if (remaining >= scale) {
      parts.push(`${belowThousand(Math.floor(remaining / scale))} ${name}`);
      remaining %= scale;
    }
  }
  if (remaining > 0) parts.push(belowThousand(remaining));
  const words = parts.join(", ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/* -------------------------------------------------------------------------- */
/*  Report card PDF                                                           */
/* -------------------------------------------------------------------------- */

const A4: [number, number] = [595.28, 841.89];
const MARGIN = 36;

export async function buildReportCardPdf(
  report: ReportCardData,
  opts: { verificationUrl: string; generatedAt?: Date } = { verificationUrl: "" },
): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const italic = await doc.embedFont(StandardFonts.HelveticaOblique);
  const brand = headerColor(report.school.primaryColor);
  const accent = tokenColor(PALETTE.green600);
  doc.setTitle(`${report.student.name} - ${report.term.name} Report Sheet`);
  doc.setAuthor(report.school.name);
  doc.setSubject("Student terminal report sheet");

  const pageWidth = A4[0];
  const contentWidth = pageWidth - MARGIN * 2;

  let page: PDFPage = doc.addPage(A4);
  let y = A4[1] - MARGIN;

  const drawHeader = (p: PDFPage, compact = false) => {
    const h = compact ? 42 : 64;
    p.drawRectangle({ x: 0, y: A4[1] - h, width: pageWidth, height: h, color: brand });
    p.drawRectangle({ x: 0, y: A4[1] - h, width: pageWidth, height: 4, color: accent });
    const titleSize = compact ? 12 : 17;
    p.drawText(fitText(report.school.name, bold, titleSize, contentWidth), {
      x: MARGIN,
      y: A4[1] - (compact ? 24 : 28),
      size: titleSize,
      font: bold,
      color: WHITE,
    });
    const sub = [report.school.motto, [report.school.address, report.school.city, report.school.state].filter(Boolean).join(", "), report.school.phone, report.school.email]
      .filter(Boolean)
      .join("  |  ");
    p.drawText(fitText(sub, font, compact ? 6.8 : 7.6, contentWidth), {
      x: MARGIN,
      y: A4[1] - (compact ? 34 : 44),
      size: compact ? 6.8 : 7.6,
      font,
      color: WHITE,
    });
    if (!compact) {
      p.drawText("TERMINAL REPORT SHEET", {
        x: MARGIN,
        y: A4[1] - 59,
        size: 6.5,
        font: bold,
        color: WHITE,
      });
    }
    return A4[1] - h - 14;
  };

  y = drawHeader(page);

  const ensureSpace = (needed: number) => {
    if (y - needed >= 44) return;
    // Footer page number on the page we are leaving.
    page.drawText(`Page ${doc.getPageCount()}`, { x: pageWidth - MARGIN - 40, y: 24, size: 7, font, color: MUTED });
    page = doc.addPage(A4);
    y = drawHeader(page, true);
  };

  // Title strip
  page.drawText(fitText(`${report.session} Academic Session  -  ${report.term.name}`, bold, 11, contentWidth - 110), {
    x: MARGIN,
    y: y - 2,
    size: 11,
    font: bold,
    color: INK,
  });
  const termRange = `${report.term.startDate} to ${report.term.endDate}`;
  page.drawText(fitText(termRange, font, 7.5, 150), { x: pageWidth - MARGIN - 140, y: y, size: 7.5, font, color: MUTED });
  y -= 14;
  page.drawLine({ start: { x: MARGIN, y }, end: { x: pageWidth - MARGIN, y }, thickness: 0.8, color: LINE });
  y -= 14;

  // Student bio
  const levelLabel = report.student.level.replace(/_/g, " ").toUpperCase();
  const bioRows: [string, string][][] = [
    [
      ["Student", report.student.name],
      ["Admission No.", report.student.admissionNumber],
    ],
    [
      ["Class", `${report.className} ${report.armName}`.trim()],
      ["Level", levelLabel],
    ],
    [
      ["Gender", report.student.gender || "-"],
      ["Date of birth", report.student.dateOfBirth || "-"],
    ],
    [
      ["Times opened", String(report.attendanceTotal)],
      ["Times present", String(report.attendancePresent)],
    ],
  ];
  const boxW = contentWidth / 2 - 6;
  for (const row of bioRows) {
    row.forEach(([label, value], idx) => {
      const x = MARGIN + idx * (boxW + 12);
      page.drawText(label.toUpperCase(), { x, y, size: 6.3, font: bold, color: MUTED });
      page.drawText(fitText(value || "-", bold, 9, boxW), { x, y: y - 11, size: 9, font: bold, color: INK });
    });
    y -= 25;
  }
  y += 2;
  page.drawLine({ start: { x: MARGIN, y }, end: { x: pageWidth - MARGIN, y }, thickness: 0.6, color: LINE });
  y -= 16;

  // Subject table
  const cols = [
    { key: "sn", label: "#", w: 20, align: "left" as const },
    { key: "subject", label: "SUBJECT", w: 132, align: "left" as const },
    { key: "ca1", label: "CA1", w: 36, align: "right" as const },
    { key: "ca2", label: "CA2", w: 36, align: "right" as const },
    { key: "exam", label: "EXAM", w: 40, align: "right" as const },
    { key: "total", label: "TOTAL", w: 44, align: "right" as const },
    { key: "grade", label: "GRADE", w: 46, align: "center" as const },
    { key: "remark", label: "REMARK", w: 0, align: "left" as const },
  ];
  const fixedW = cols.reduce((s, c) => s + c.w, 0);
  cols[cols.length - 1].w = contentWidth - fixedW;

  const drawTableHead = () => {
    const rowH = 19;
    page.drawRectangle({ x: MARGIN, y: y - rowH, width: contentWidth, height: rowH, color: LIGHTGREEN_100 });
    let x = MARGIN;
    for (const c of cols) {
      const label = fitText(c.label, bold, 6.6, c.w - 6);
      const tx = c.align === "right" ? x + c.w - 5 - bold.widthOfTextAtSize(label, 6.6) : c.align === "center" ? x + (c.w - bold.widthOfTextAtSize(label, 6.6)) / 2 : x + 5;
      page.drawText(label, { x: tx, y: y - 13, size: 6.6, font: bold, color: INK });
      x += c.w;
    }
    y -= rowH;
  };
  drawTableHead();

  const num = (v: number | null | undefined) => (v === null || v === undefined ? "-" : String(Math.round(v * 10) / 10));
  const rowH = 19;
  if (report.subjects.length === 0) {
    page.drawText("No subject scores have been recorded for this term.", { x: MARGIN + 6, y: y - 14, size: 8, font: italic, color: MUTED });
    y -= rowH;
  }
  report.subjects.forEach((s, idx) => {
    ensureSpace(rowH + 4);
    if (y === A4[1] - 54 - 14) drawTableHead();
    if (idx % 2 === 1) page.drawRectangle({ x: MARGIN, y: y - rowH, width: contentWidth, height: rowH, color: MILK });
    const values: Record<string, string> = {
      sn: String(idx + 1),
      subject: s.subject,
      ca1: num(s.ca1),
      ca2: num(s.ca2),
      exam: num(s.exam),
      total: num(s.total),
      grade: s.grade || "-",
      remark: s.remark || "-",
    };
    let x = MARGIN;
    for (const c of cols) {
      const size = c.key === "subject" ? 8 : c.key === "remark" ? 7.2 : 8;
      const f = c.key === "subject" || c.key === "total" || c.key === "grade" ? bold : font;
      const label = fitText(values[c.key], f, size, c.w - 8);
      const w = f.widthOfTextAtSize(label, size);
      const tx = c.align === "right" ? x + c.w - 5 - w : c.align === "center" ? x + (c.w - w) / 2 : x + 5;
      page.drawText(label, { x: tx, y: y - 13, size, font: f, color: c.key === "grade" ? brand : INK });
      x += c.w;
    }
    page.drawLine({ start: { x: MARGIN, y: y - rowH }, end: { x: pageWidth - MARGIN, y: y - rowH }, thickness: 0.4, color: LINE });
    y -= rowH;
  });

  // Summary line
  ensureSpace(34);
  y -= 10;
  const avgTxt = report.average === null ? "-" : `${report.average.toFixed(1)}%`;
  const posTxt = report.position ? `${report.position} of ${report.positionOutOf}` : "-";
  const summary = [
    `Total score: ${Math.round(report.totalScore * 10) / 10} / ${report.totalObtainable}`,
    `Average: ${avgTxt}`,
    `Position in class: ${posTxt}`,
    `Attendance: ${report.attendancePresent} / ${report.attendanceTotal}`,
  ];
  const colW = contentWidth / summary.length;
  summary.forEach((line, i) => {
    page.drawRectangle({
      x: MARGIN + i * colW + (i === 0 ? 0 : 3),
      y: y - 22,
      width: colW - (i === 0 || i === summary.length - 1 ? 3 : 6),
      height: 24,
      color: MILK,
      borderColor: LINE,
      borderWidth: 0.5,
    });
    page.drawText(fitText(line, bold, 7.3, colW - 12), {
      x: MARGIN + i * colW + 7,
      y: y - 14,
      size: 7.3,
      font: bold,
      color: INK,
    });
  });
  y -= 36;

  // Comments
  const drawComment = (title: string, comment: string, sig: string) => {
    const lines = wrapText(comment || "No comment recorded.", font, 8.2, contentWidth - 16);
    const boxH = Math.max(42, 24 + lines.length * 10.5);
    ensureSpace(boxH + 10);
    page.drawText(title.toUpperCase(), { x: MARGIN, y, size: 6.4, font: bold, color: MUTED });
    y -= 6;
    page.drawRectangle({ x: MARGIN, y: y - boxH + 8, width: contentWidth, height: boxH, color: MILK, borderColor: LINE, borderWidth: 0.5 });
    let ly = y - 6;
    for (const line of lines) {
      if (line) page.drawText(line, { x: MARGIN + 8, y: ly, size: 8.2, font, color: INK });
      ly -= 10.5;
    }
    y = y - boxH + 8 - 12;
    page.drawText(sig, { x: pageWidth - MARGIN - font.widthOfTextAtSize(sig, 7), y: y + 3, size: 7, font: italic, color: MUTED });
    y -= 8;
  };
  drawComment("Class teacher's comment", report.teacherComment, "Class Teacher");
  drawComment("Principal's comment", report.principalComment, "Principal");

  // Affective / psychomotor domains
  if (report.affective.length || report.psychomotor.length) {
    ensureSpace(70);
    y -= 2;
    const half = (contentWidth - 12) / 2;
    const drawDomain = (title: string, items: { trait: string; rating: string }[], x: number) => {
      page.drawText(title.toUpperCase(), { x, y, size: 6.4, font: bold, color: MUTED });
      let dy = y - 12;
      const maxRows = 6;
      items.slice(0, maxRows).forEach((it) => {
        page.drawText(fitText(it.trait, font, 7.6, half - 46), { x, y: dy, size: 7.6, font, color: INK });
        page.drawText(fitText(it.rating || "-", bold, 7.6, 42), { x: x + half - 42, y: dy, size: 7.6, font: bold, color: brand });
        page.drawLine({ start: { x, y: dy - 3 }, end: { x: x + half, y: dy - 3 }, thickness: 0.3, color: LINE });
        dy -= 11.5;
      });
      return dy;
    };
    const endA = drawDomain("Affective domain", report.affective, MARGIN);
    const endB = drawDomain("Psychomotor domain", report.psychomotor, MARGIN + half + 12);
    y = Math.min(endA, endB) - 8;
  }

  // Footer on final page
  const footerY = Math.max(36, 44);
  page.drawLine({ start: { x: MARGIN, y: footerY + 18 }, end: { x: pageWidth - MARGIN, y: footerY + 18 }, thickness: 0.5, color: LINE });
  const scaleNote =
    report.gradingMode === "waec"
      ? "Grading: WAEC 9-point scale (A1, B2, B3, C4, C5, C6, D7, E8, F9)."
      : report.gradingMode === "primary"
        ? "Grading: Primary scale (A 70+, B 60-69, C 50-59, D 45-49, E 40-44, F below 40)."
        : "Grading: Early-years developmental ratings (Exceeding, Meeting, Approaching, Beginning).";
  page.drawText(fitText(scaleNote, font, 6.6, contentWidth), { x: MARGIN, y: footerY + 8, size: 6.6, font, color: MUTED });
  const pub = report.publishedAt ? `Published ${shortDateTime(report.publishedAt)}` : "Draft - not yet published";
  const gen = shortDateTime(opts.generatedAt ?? new Date());
  page.drawText(fitText(`${pub}  |  Generated ${gen}`, font, 6.6, contentWidth * 0.6), { x: MARGIN, y: footerY - 2, size: 6.6, font, color: MUTED });
  if (opts.verificationUrl) {
    const vt = fitText(`Verify: ${opts.verificationUrl}`, font, 6.2, contentWidth * 0.42);
    page.drawText(vt, { x: pageWidth - MARGIN - font.widthOfTextAtSize(vt, 6.2), y: footerY - 2, size: 6.2, font, color: MUTED });
  }
  page.drawText(`Page ${doc.getPageCount()} of ${doc.getPageCount()}`, { x: pageWidth - MARGIN - 50, y: 22, size: 6.6, font, color: MUTED });

  return doc.save();
}

/* -------------------------------------------------------------------------- */
/*  Payment receipt PDF                                                       */
/* -------------------------------------------------------------------------- */

export interface ReceiptPdfInput {
  school: { name: string; address: string; city: string; state: string; phone: string; email: string; primaryColor: string; currency: string; motto?: string };
  payment: { id: string; reference: string; amount: number; method: string; status: string; paidAt: Date | string | null; createdAt: Date | string; recordedBy: string | null; notes: string; providerRef?: string | null };
  invoice: { reference: string; items: { name: string; amount: number }[]; subtotal: number; discount: number; total: number; amountPaid: number; dueDate: string };
  student: { name: string; admissionNumber: string; className: string };
  termName: string;
  guardianName?: string;
}

export async function buildReceiptPdf(input: ReceiptPdfInput): Promise<Uint8Array> {
  const { school, payment, invoice, student, termName } = input;
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const italic = await doc.embedFont(StandardFonts.HelveticaOblique);
  const brand = headerColor(school.primaryColor);
  doc.setTitle(`Receipt ${payment.reference}`);
  doc.setAuthor(school.name);

  const page = doc.addPage(A4);
  const W = A4[0];
  const H = A4[1];
  const M = 42;
  const CW = W - M * 2;
  let y = H - M;

  // Header band
  page.drawRectangle({ x: 0, y: H - 82, width: W, height: 82, color: brand });
  page.drawText(fitText(school.name, bold, 19, CW), { x: M, y: H - 38, size: 19, font: bold, color: WHITE });
  const contact = [school.motto, [school.address, school.city, school.state].filter(Boolean).join(", "), school.phone, school.email].filter(Boolean).join("  |  ");
  page.drawText(fitText(contact, font, 7.6, CW), { x: M, y: H - 54, size: 7.6, font, color: WHITE });
  page.drawText("OFFICIAL PAYMENT RECEIPT", { x: M, y: H - 71, size: 7.2, font: bold, color: WHITE });

  y = H - 112;
  const receiptNo = payment.reference;
  page.drawText("RECEIPT", { x: M, y, size: 20, font: bold, color: INK });
  page.drawText(`Receipt No: ${receiptNo}`, { x: W - M - bold.widthOfTextAtSize(`Receipt No: ${receiptNo}`, 9), y: y + 2, size: 9, font: bold, color: brand });
  const issued = payment.paidAt ? new Date(payment.paidAt) : new Date(payment.createdAt);
  const dateLine = `Date issued: ${shortDateTime(issued)}`;
  page.drawText(dateLine, { x: W - M - font.widthOfTextAtSize(dateLine, 8.5), y: y - 13, size: 8.5, font, color: MUTED });
  y -= 26;

  // Status stamp for non-success
  if (payment.status !== "success") {
    page.drawRectangle({ x: M, y: y - 24, width: CW, height: 26, color: DANGER_SOFT, borderColor: DANGER, borderWidth: 0.6 });
    page.drawText(`STATUS: ${payment.status.toUpperCase()} - this document is not valid as proof of payment.`, { x: M + 10, y: y - 15, size: 8.5, font: bold, color: DANGER });
    y -= 38;
  }

  // Payer / student boxes
  const half = (CW - 14) / 2;
  const infoBox = (title: string, rows: [string, string][], x: number) => {
    const h = 22 + rows.length * 15;
    page.drawRectangle({ x, y: y - h, width: half, height: h, color: MILK, borderColor: LINE, borderWidth: 0.5 });
    page.drawText(title, { x: x + 10, y: y - 15, size: 7, font: bold, color: brand });
    rows.forEach(([k, v], i) => {
      const ry = y - 31 - i * 15;
      page.drawText(k, { x: x + 10, y: ry, size: 8, font, color: MUTED });
      const val = fitText(v || "-", bold, 8.4, half - 94);
      page.drawText(val, { x: x + half - 10 - bold.widthOfTextAtSize(val, 8.4), y: ry, size: 8.4, font: bold, color: INK });
    });
    return y - h;
  };
  const payerRows: [string, string][] = [
    ["Student", student.name],
    ["Admission No.", student.admissionNumber],
    ["Class", student.className],
    ["Term", termName],
  ];
  if (input.guardianName) payerRows.splice(1, 0, ["Paid by", input.guardianName]);
  const payRows: [string, string][] = [
    ["Payment method", payment.method.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())],
    ["Payment ref.", payment.reference],
    ["Invoice ref.", invoice.reference],
    ["Status", payment.status.toUpperCase()],
  ];
  const leftEnd = infoBox("STUDENT DETAILS", payerRows, M);
  const rightEnd = infoBox("PAYMENT DETAILS", payRows, M + half + 14);
  y = Math.min(leftEnd, rightEnd) - 22;

  // Invoice breakdown table
  page.drawText("INVOICE BREAKDOWN", { x: M, y, size: 7, font: bold, color: MUTED });
  y -= 8;
  const rowH = 20;
  page.drawRectangle({ x: M, y: y - rowH, width: CW, height: rowH, color: LIGHTGREEN_100 });
  page.drawText("DESCRIPTION", { x: M + 8, y: y - 13, size: 7, font: bold, color: INK });
  page.drawText("AMOUNT", { x: W - M - 8 - bold.widthOfTextAtSize("AMOUNT", 7), y: y - 13, size: 7, font: bold, color: INK });
  y -= rowH;
  for (const item of invoice.items.length ? invoice.items : [{ name: "School fees", amount: invoice.total }]) {
    if (y < 210) break;
    page.drawText(fitText(item.name, font, 8.6, CW - 110), { x: M + 8, y: y - 13, size: 8.6, font, color: INK });
    const amt = money(school.currency, item.amount);
    page.drawText(amt, { x: W - M - 8 - font.widthOfTextAtSize(amt, 8.6), y: y - 13, size: 8.6, font, color: INK });
    page.drawLine({ start: { x: M, y: y - rowH }, end: { x: W - M, y: y - rowH }, thickness: 0.4, color: LINE });
    y -= rowH;
  }
  const totals: [string, string, boolean][] = [
    ["Subtotal", money(school.currency, invoice.subtotal), false],
    ["Discount", `- ${money(school.currency, invoice.discount)}`, false],
    ["Invoice total", money(school.currency, invoice.total), true],
    ["Total paid to date", money(school.currency, invoice.amountPaid), false],
    ["Outstanding balance", money(school.currency, Math.max(0, invoice.total - invoice.amountPaid)), true],
  ];
  y -= 4;
  for (const [label, value, strong] of totals) {
    const f = strong ? bold : font;
    page.drawText(label, { x: W - M - 250, y: y - 12, size: strong ? 9 : 8.4, font: f, color: strong ? INK : MUTED });
    page.drawText(value, { x: W - M - 8 - f.widthOfTextAtSize(value, strong ? 9 : 8.4), y: y - 12, size: strong ? 9 : 8.4, font: f, color: strong ? INK : INK });
    y -= 17;
  }

  // Amount paid highlight
  y -= 10;
  page.drawRectangle({ x: M, y: y - 52, width: CW, height: 52, color: LIGHTGREEN_100, borderColor: LIGHTGREEN_300, borderWidth: 0.7 });
  page.drawText("AMOUNT PAID", { x: M + 12, y: y - 17, size: 7.2, font: bold, color: GREEN_700 });
  page.drawText(money(school.currency, payment.amount), { x: M + 12, y: y - 38, size: 20, font: bold, color: GREEN_900 });
  const words = `${numberToWords(payment.amount)} ${school.currency === "NGN" ? "naira" : school.currency} only`;
  const wordLines = wrapText(words, italic, 8.2, CW * 0.5);
  wordLines.slice(0, 2).forEach((line, i) => {
    page.drawText(line, { x: M + CW * 0.48, y: y - 21 - i * 11, size: 8.2, font: italic, color: GREEN_900 });
  });
  page.drawText(fitText(`Due date: ${invoice.dueDate}`, font, 7.6, CW * 0.5), { x: M + CW * 0.48, y: y - 44, size: 7.6, font, color: MUTED });
  y -= 72;

  if (payment.notes) {
    page.drawText("Notes", { x: M, y, size: 7, font: bold, color: MUTED });
    const lines = wrapText(payment.notes, font, 8, CW).slice(0, 3);
    lines.forEach((line, i) => page.drawText(line, { x: M, y: y - 12 - i * 10, size: 8, font, color: INK }));
    y -= 14 + lines.length * 10;
  }

  // Footer
  const fy = 46;
  page.drawLine({ start: { x: M, y: fy + 24 }, end: { x: W - M, y: fy + 24 }, thickness: 0.5, color: LINE });
  page.drawText("This receipt is computer-generated and valid without a signature.", { x: M, y: fy + 10, size: 7.2, font, color: MUTED });
  page.drawText("Powered by Schoolsverse", { x: M, y: fy - 2, size: 7.2, font: bold, color: brand });
  const ref = `Verify with receipt no. ${payment.reference}`;
  page.drawText(ref, { x: W - M - font.widthOfTextAtSize(ref, 7.2), y: fy - 2, size: 7.2, font, color: MUTED });

  return doc.save();
}

/* -------------------------------------------------------------------------- */
/*  Student ID card PDF                                                       */
/* -------------------------------------------------------------------------- */

export interface IdCardPdfInput {
  school: { name: string; address: string; city: string; state: string; phone: string; primaryColor: string; secondaryColor: string; motto?: string };
  student: { name: string; admissionNumber: string; className: string; level: string; gender: string; dateOfBirth: string; bloodGroup: string; genotype: string; photoUrl?: string | null; status: string };
  guardian: { name: string; phone: string } | null;
  sessionName: string;
  expiresOn: string;
  qrPng: Uint8Array;
  verifyCode: string;
  photo?: { bytes: Uint8Array; mime: string } | null;
}

export async function buildIdCardPdf(input: IdCardPdfInput): Promise<Uint8Array> {
  const { school, student } = input;
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const brand = headerColor(school.primaryColor);
  const secondary = tokenColor(PALETTE.green900);
  doc.setTitle(`Student ID - ${student.name}`);
  doc.setAuthor(school.name);

  const page = doc.addPage(A4);
  const cardW = 420;
  const cardH = 264;
  const x0 = (A4[0] - cardW) / 2;
  const y0 = (A4[1] - cardH) / 2;

  // Card body + border
  page.drawRectangle({ x: x0, y: y0, width: cardW, height: cardH, color: WHITE, borderColor: brand, borderWidth: 1.5 });
  // Header band
  page.drawRectangle({ x: x0, y: y0 + cardH - 56, width: cardW, height: 56, color: brand });
  page.drawRectangle({ x: x0, y: y0 + cardH - 56, width: cardW, height: 5, color: secondary });
  page.drawText(fitText(school.name.toUpperCase(), bold, 14, cardW - 24), { x: x0 + 12, y: y0 + cardH - 26, size: 14, font: bold, color: WHITE });
  const sub = [school.motto, [school.address, school.city, school.state].filter(Boolean).join(", "), school.phone].filter(Boolean).join("  |  ");
  page.drawText(fitText(sub, font, 6.6, cardW - 24), { x: x0 + 12, y: y0 + cardH - 40, size: 6.6, font, color: WHITE });
  page.drawText("STUDENT IDENTITY CARD", { x: x0 + 12, y: y0 + cardH - 50, size: 6.2, font: bold, color: WHITE });

  // Photo
  const photoX = x0 + 14;
  const photoY = y0 + 70;
  const photoW = 96;
  const photoH = 112;
  page.drawRectangle({ x: photoX, y: photoY, width: photoW, height: photoH, color: LIGHTGREEN_100, borderColor: LINE, borderWidth: 0.7 });
  let photoDrawn = false;
  if (input.photo?.bytes?.length) {
    try {
      const img = input.photo.mime.includes("png") ? await doc.embedPng(input.photo.bytes) : await doc.embedJpg(input.photo.bytes);
      const scale = Math.min(photoW / img.width, photoH / img.height);
      const w = img.width * scale;
      const h = img.height * scale;
      page.drawImage(img, { x: photoX + (photoW - w) / 2, y: photoY + (photoH - h) / 2, width: w, height: h });
      photoDrawn = true;
    } catch {
      photoDrawn = false;
    }
  }
  if (!photoDrawn) {
    const initials = student.name.split(/\s+/).map((p) => p[0]).join("").slice(0, 2).toUpperCase();
    page.drawText(initials || "ID", { x: photoX + photoW / 2 - bold.widthOfTextAtSize(initials || "ID", 30) / 2, y: photoY + photoH / 2 + 6, size: 30, font: bold, color: brand });
    const ph = "PHOTO";
    page.drawText(ph, { x: photoX + photoW / 2 - font.widthOfTextAtSize(ph, 6.5) / 2, y: photoY + photoH - 14, size: 6.5, font, color: MUTED });
  }
  // Student name + key info
  const infoX = photoX + photoW + 14;
  const infoW = cardW - photoW - 42;
  let iy = y0 + cardH - 80;
  page.drawText(fitText(student.name, bold, 16, infoW), { x: infoX, y: iy, size: 16, font: bold, color: INK });
  iy -= 16;
  page.drawText(fitText(student.className, bold, 9.5, infoW), { x: infoX, y: iy, size: 9.5, font: bold, color: brand });
  page.drawText(fitText(student.status.toUpperCase(), bold, 6.8, 60), { x: x0 + cardW - 14 - bold.widthOfTextAtSize(student.status.toUpperCase(), 6.8), y: iy + 2, size: 6.8, font: bold, color: student.status === "active" ? GREEN_700 : MUTED });
  iy -= 16;
  const details: [string, string][] = [
    ["Admission No.", student.admissionNumber],
    ["Gender", student.gender ? student.gender[0].toUpperCase() + student.gender.slice(1) : "-"],
    ["Date of birth", student.dateOfBirth || "-"],
    ["Blood group", student.bloodGroup || "-"],
    ["Genotype", student.genotype || "-"],
    ["Session", input.sessionName],
  ];
  for (const [k, v] of details) {
    page.drawText(k.toUpperCase(), { x: infoX, y: iy, size: 5.8, font: bold, color: MUTED });
    page.drawText(fitText(v, font, 8.4, infoW), { x: infoX + 74, y: iy - 1, size: 8.4, font, color: INK });
    page.drawLine({ start: { x: infoX, y: iy - 4 }, end: { x: infoX + infoW, y: iy - 4 }, thickness: 0.3, color: LINE });
    iy -= 15;
  }

  // QR code
  if (input.qrPng?.length) {
    try {
      const qr = await doc.embedPng(input.qrPng);
      const qs = 62;
      const qx = x0 + cardW - qs - 14;
      const qy = y0 + 14;
      page.drawImage(qr, { x: qx, y: qy, width: qs, height: qs });
      page.drawText("Scan to verify", { x: qx + qs / 2 - font.widthOfTextAtSize("Scan to verify", 5.6) / 2, y: qy - 9, size: 5.6, font, color: MUTED });
    } catch {
      /* QR is optional decoration */
    }
  }

  // Footer band
  page.drawRectangle({ x: x0, y: y0, width: cardW, height: 54, color: MILK_DEEP });
  page.drawLine({ start: { x: x0, y: y0 + 54 }, end: { x: x0 + cardW, y: y0 + 54 }, thickness: 0.6, color: LINE });
  page.drawText(fitText(`Emergency contact: ${input.guardian ? `${input.guardian.name} - ${input.guardian.phone}` : "See school office"}`, bold, 8, cardW - 28), { x: x0 + 14, y: y0 + 38, size: 8, font: bold, color: INK });
  page.drawText(fitText("If found, please return to the school address above.", font, 7.2, cardW - 28), { x: x0 + 14, y: y0 + 26, size: 7.2, font, color: MUTED });
  page.drawText(`Valid until ${input.expiresOn}  |  Verify code: ${input.verifyCode}`, { x: x0 + 14, y: y0 + 13, size: 6.8, font, color: MUTED });
  page.drawText("Powered by Schoolsverse", { x: x0 + 14, y: y0 + 4, size: 5.6, font: bold, color: brand });

  // Cut guide note
  page.drawText("Cut along the border. Card size: 85.6mm x 54mm (scaled for print clarity).", { x: x0, y: y0 - 18, size: 6.6, font, color: MUTED });

  return doc.save();
}

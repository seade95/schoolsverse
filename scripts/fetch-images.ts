/**
 * Downloads real, freely-licensed photographs from Wikimedia Commons
 * into public/images (large + compact "-sm" variant for srcset) and writes docs/IMAGE_CREDITS.md
 * with full attribution (creator, licence, source page).
 *
 * Usage: pnpm images:fetch
 */
import fs from "node:fs";
import path from "node:path";

interface CommonsImageInfo {
  url: string;
  thumburl?: string;
  width: number;
  height: number;
  descriptionurl?: string;
  extmetadata?: Record<string, { value?: string }>;
}

interface CommonsPage {
  title: string;
  imageinfo?: CommonsImageInfo[];
}

interface Slot {
  file: string;
  alt: string;
  queries: string[];
  /** Terms that disqualify a file title (charts, maps, logos â€¦) */
  exclude?: string[];
  /** Optional pattern the Commons file title must match. */
  match?: RegExp;
  /** Exact Commons file title to fetch directly (skips search). */
  title?: string;
}

const COMMON_EXCLUDE = ["population", "chart", "map", "diagram", "logo", "graph", "out of school", "statistic", "infographic", "poster", "stamp", "flag", "portrait of", ".svg", "icon", "1900", "1910", "1920", "1930", "1940", "museum", "dvids", "us navy", "nasa", "rosie", "lccn", "iss-", "playtrains", "white house"];

const SLOTS: Slot[] = [
  { file: "hero-classroom", alt: "Pupils learning together in a classroom in Nigeria", queries: ["cat:Schools in Nigeria", "cat:Education in Nigeria", "cat:Students in Nigeria", "cat:Schools in Ghana"], match: /classroom|students|pupils|teaching|class|school children|learning/i, exclude: [...COMMON_EXCLUDE, "building", "exterior", "exam", "football", "field", "bus", "teacher"] },
  { file: "level-creche", alt: "Toddlers playing with toys at a creche", queries: ["cat:Children of Nigeria", "cat:Schools in Kenya", "cat:Children of Ghana"], match: /child|play|baby|toddler|kid|boy|girl|pupil/i, exclude: [...COMMON_EXCLUDE, "beach", "mascot", "football", "team", "wellness", "village"] },
  { file: "level-kg", alt: "Kindergarten children learning through play", queries: ["cat:Children of Nigeria", "cat:Schools in Ghana", "cat:Schools in Kenya"], match: /child|play|pupil|kid|boy|girl|school/i, exclude: [...COMMON_EXCLUDE, "mascot", "football", "team", "village"] },
  { file: "level-nursery", alt: "Nursery school pupils in a colourful classroom", queries: ["cat:Schools in Ghana", "cat:Schools in Nigeria", "cat:Schools in Kenya"], match: /pupil|child|kid|nursery|basic school|primary|classroom|boy|girl/i, exclude: [...COMMON_EXCLUDE, "mascot", "football", "team", "village", "building", "bus", "sign", "field", "port", "police"] },
  { file: "level-primary", alt: "Primary school pupils in uniform raising their hands", queries: ["cat:Schools in Nigeria", "cat:Schools in Ghana"], match: /\bprimary\b|pupil|school children|classroom|basic school|under the trees/i, exclude: [...COMMON_EXCLUDE, "building", "school sign", "1932", "bus", "field", "port", "police", "teacher", "football", "assembly"] },
  { file: "level-jss", alt: "Secondary school students in a classroom", queries: ["cat:Students in Nigeria", "cat:Schools in Nigeria", "cat:Schools in Ghana"], match: /classroom|students|class|secondary|junior/i, exclude: [...COMMON_EXCLUDE, "100 meters", "relay", "race", "athlete", "football", "field", "bus", "building", "campus"] },
  { file: "level-sss", alt: "Senior secondary students working in a science laboratory", queries: ["cat:Students in Nigeria", "cat:Schools in Nigeria"], match: /lab|science|chemistry|biology|physics/i, exclude: [...COMMON_EXCLUDE, "classical"] },
  { file: "portal-admin", alt: "School administrator working on a laptop", queries: ["cat:Education in Nigeria", "cat:Schools in Nigeria", "cat:Schools in Ghana"], match: /computer|laptop|office|ict|admin|teacher|training/i, exclude: [...COMMON_EXCLUDE, "building", "bus", "field"] },
  { file: "portal-teacher", alt: "Teacher explaining a lesson to students", queries: ["cat:Schools in Ghana", "cat:Schools in Nigeria", "cat:Classrooms in Nigeria"], match: /teacher|teaching|class|classroom|lesson/i, exclude: [...COMMON_EXCLUDE] },
  { file: "portal-student", alt: "Student studying with books and a laptop", queries: ["cat:Students in Nigeria", "cat:Students in Kenya", "cat:Schools in Nigeria"], match: /student|classroom|reading|study|laptop|learning/i, exclude: [...COMMON_EXCLUDE, "100 meters", "relay", "race", "athlete", "football", "field"] },
  { file: "portal-parent", alt: "Parents with their children at home", queries: ["cat:Children of Nigeria", "cat:Families of Nigeria", "cat:People of Nigeria"], match: /mother|family|parent|child|woman|father/i, exclude: [...COMMON_EXCLUDE, "wildlife", "football", "team"] },
  { file: "about-school", alt: "School pupils in Nigeria", queries: ["cat:Schools in Nigeria"], match: /primary school|school children|pupils|students/i, exclude: [...COMMON_EXCLUDE, "1932", "1900", "formosa", "map", "bus", "logo", "coaster"] },
  { file: "gallery-graduation", alt: "Graduating students celebrating", queries: ["cat:Graduation ceremonies in Nigeria", "cat:Students in Nigeria", "cat:Schools in Ghana"], match: /graduat|valedict|prize|award/i, exclude: COMMON_EXCLUDE },
  { file: "gallery-sports", alt: "School children playing football", queries: ["cat:Children of Nigeria", "cat:Schools in Nigeria"], match: /football|sport|race|athlet|game|play/i, exclude: COMMON_EXCLUDE },
  { file: "gallery-library", alt: "Students reading in a school library", queries: ["cat:Students in Nigeria", "cat:Students in Kenya", "cat:Libraries in Nigeria"], match: /library|reading|book|study/i, exclude: [...COMMON_EXCLUDE, "shelves", "royal holloway", "100 meters", "relay", "race", "athlete", "football", "field"] },
  { file: "gallery-arts", alt: "Children painting in an art class", queries: ["cat:Children of Nigeria", "cat:Schools in Ghana"], match: /paint|draw|art|creative|craft/i, exclude: COMMON_EXCLUDE },
  { file: "news-science", alt: "Students conducting a science experiment", queries: ["cat:Students in Nigeria", "cat:Schools in Nigeria", "science students laboratory Nigeria", "students science experiment school"], match: /\blab\b|laboratory|science|experiment|chemistry|biology|physics|microscope/i, exclude: [...COMMON_EXCLUDE, "classical", "teacher"] },
  { file: "news-ict", alt: "Students learning with computers", queries: ["cat:Schools in Nigeria", "cat:Students in Nigeria", "computer classroom Nigeria", "students computer lab Africa"], match: /computer|ict|laptops?\b/i, exclude: [...COMMON_EXCLUDE, "100 meters", "relay", "race", "athlete", "football", "field", "training"] },
  { file: "news-reading", title: "File:Federal Government Boys College Abuja Library 2.jpg", alt: "Students reading in the Federal Government Boys College Abuja library", queries: ["cat:Children of Nigeria", "cat:Students in Nigeria"], match: /\b(read|reading|book|books|library|story|literacy)\b/i, exclude: [...COMMON_EXCLUDE, "100 meters", "relay", "race", "athlete", "football", "field", "ambulance"] },
  { file: "news-exam-prep", alt: "Student revising with notes", queries: ["cat:Schools in Nigeria", "cat:Students in Nigeria", "cat:Schools in Ghana"], match: /exam|writing|test|study|notes|classroom/i, exclude: [...COMMON_EXCLUDE, "100 meters", "relay", "race", "athlete", "football", "field", "bus"] },
];
const ALLOWED_LICENSE = /^(cc0|public domain|pd|cc by|cc-by)/i;
const UA = "SchoolsverseDev/1.0 (https://schoolsverse.app; dev@schoolsverse.local)";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function stripHtml(html: string | undefined): string {
  if (!html) return "";
  return html
    .replace(/<[^>]*>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#039;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();
}

async function fetchJson(url: string, tries = 4): Promise<any> {
  for (let attempt = 0; attempt < tries; attempt++) {
    const res = await fetch(url, { headers: { "User-Agent": UA, Accept: "application/json" } });
    if (res.status === 429 || res.status >= 500) {
      await sleep(1500 * (attempt + 1));
      continue;
    }
    if (!res.ok) throw new Error(`Commons API ${res.status}`);
    return res.json();
  }
  throw new Error("Commons API rate limited");
}

async function search(query: string): Promise<CommonsPage[]> {
  const iiprop = "&prop=imageinfo&iiprop=url|size|extmetadata&iiurlwidth=1280&format=json&origin=*";
  const url = query.startsWith("cat:")
    ? "https://commons.wikimedia.org/w/api.php?action=query&generator=categorymembers" +
      `&gcmtitle=${encodeURIComponent(`Category:${query.slice(4)}`)}&gcmtype=file&gcmlimit=200` +
      iiprop
    : "https://commons.wikimedia.org/w/api.php?action=query&generator=search" +
      `&gsrsearch=${encodeURIComponent(`filetype:bitmap ${query}`)}` +
      "&gsrnamespace=6&gsrlimit=20" + iiprop;
  const data = await fetchJson(url);
  const pages = (data?.query?.pages ?? {}) as Record<string, CommonsPage>;
  return Object.values(pages);
}

function licenceOf(info: CommonsImageInfo): string {
  return stripHtml(info.extmetadata?.LicenseShortName?.value ?? "");
}

function creatorOf(info: CommonsImageInfo): string {
  return stripHtml(info.extmetadata?.Artist?.value ?? "") || "Unknown";
}

function subjectTo(licence: string, creator: string): string {
  return `photograph by ${creator}, ${licence}`;
}

async function download(url: string, dest: string): Promise<number> {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch(url, { headers: { "User-Agent": UA } });
      if (res.status === 429 || res.status >= 500) {
        await sleep(1800 * (attempt + 1));
        continue;
      }
      if (!res.ok) return 0;
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length < 6000) return 0;
      fs.writeFileSync(dest, buf);
      return buf.length;
    } catch {
      await sleep(1200);
    }
  }
  return 0;
}

async function main() {
  const outDir = path.join(process.cwd(), "public", "images");
  fs.mkdirSync(outDir, { recursive: true });
  const used = new Set<string>();
  type Credit = { file: string; alt: string; title: string; creator: string; license: string; landing: string };
  const credits: Credit[] = [];
  const failures: string[] = [];
  const force = process.env.SV_FORCE === "1";
  const creditsPath = path.join(process.cwd(), "docs", "IMAGE_CREDITS.md");

  // Keep credits of images downloaded in earlier runs.
  const previous = new Map<string, Credit>();
  if (fs.existsSync(creditsPath)) {
    for (const line of fs.readFileSync(creditsPath, "utf8").split(/\r?\n/)) {
      const m = line.match(/^\| `([^`]+)` \|(.*)\|(.*)\|(.*)\|(.*)\| \[Wikimedia Commons\]\(([^)]+)\) \|$/);
      if (m) previous.set(m[1], { file: m[1], alt: m[2].trim(), title: m[3].trim(), creator: m[4].trim(), license: m[5].trim(), landing: m[6] });
    }
  }

  for (const slot of SLOTS) {
    const existingFile = path.join(outDir, `${slot.file}.jpg`);
    if (!force && fs.existsSync(existingFile) && fs.existsSync(path.join(outDir, `${slot.file}-sm.jpg`)) && previous.has(`${slot.file}.jpg`)) {
      credits.push(previous.get(`${slot.file}.jpg`)!);
      console.log(`↺ ${slot.file}.jpg (kept existing)`);
      continue;
    }
    let chosen: { page: CommonsPage; info: CommonsImageInfo } | null = null;
    if (slot.title) {
      try {
        const url = `https://commons.wikimedia.org/w/api.php?action=query&titles=${encodeURIComponent(slot.title)}&prop=imageinfo&iiprop=url|size|extmetadata&iiurlwidth=1280&format=json&origin=*`;
        const data = await fetchJson(url);
        const page = Object.values((data?.query?.pages ?? {}) as Record<string, CommonsPage>)[0];
        if (page?.imageinfo?.[0]?.thumburl) chosen = { page, info: page.imageinfo[0] };
      } catch (err) {
        console.warn(`  direct fetch failed for "${slot.title}":`, err instanceof Error ? err.message : err);
      }
    }
    for (const q of slot.title ? [] : slot.queries) {
      try {
        const pages = await search(q);
        const candidates: { page: CommonsPage; info: CommonsImageInfo; score: number }[] = [];
        for (const page of pages) {
          const info = page.imageinfo?.[0];
          if (!info || !info.thumburl) continue;
          const licence = licenceOf(info);
          if (!ALLOWED_LICENSE.test(licence)) continue;
          if (!/\.(jpe?g|png)$/i.test(page.title)) continue;
          const lower = page.title.toLowerCase();
          if (COMMON_EXCLUDE.some((w) => lower.includes(w))) continue;
          if ((slot.exclude ?? []).some((w) => lower.includes(w))) continue;
          if (slot.match && !slot.match.test(page.title)) continue;
          if (used.has(page.title)) continue;
          const ratio = info.width / info.height;
          if (info.width < 900 || info.height < 500) continue;
          let score = 0;
          if (ratio >= 1.3 && ratio <= 1.85) score += 5;
          else if (ratio >= 1.15 && ratio <= 2.2) score += 2;
          else score -= 4;
          if (/^cc0|public domain/i.test(licence)) score += 3;
          if (/^cc by/i.test(licence) && !/sa/i.test(licence)) score += 2;
          if (info.width >= 1600) score += 2;
          if (!info.extmetadata?.Artist?.value) score -= 1;
          candidates.push({ page, info, score });
        }
        candidates.sort((a, b) => b.score - a.score);
        const best = candidates[0];
        if (best && best.score >= 3) {
          chosen = { page: best.page, info: best.info };
          break;
        }
      } catch (err) {
        console.warn(`  search failed for "${q}":`, err instanceof Error ? err.message : err);
      }
      await sleep(350);
    }
    if (!chosen) {
      failures.push(`${slot.file} (no candidate)`);
      console.warn(`âœ– ${slot.file}: no suitable image found`);
      continue;
    }
    const { page, info } = chosen;
    let largeUrl = info.thumburl!;
    // request a 1280px rendition for large and derive 640px for the compact variant
    let smUrl: string | null = null;
    if (/\/1280px-/.test(largeUrl)) smUrl = largeUrl.replace(/\/1280px-/, "/640px-");
    else if (info.width <= 1280) smUrl = largeUrl; // original is already small
    used.add(page.title);
    const ext = /\.png$/i.test(page.title) ? "jpg" : "jpg";
    const largePath = path.join(outDir, `${slot.file}.${ext}`);
    const largeSize = await download(largeUrl, largePath);
    if (!largeSize) {
      failures.push(`${slot.file} (download failed)`);
      console.warn(`âœ– ${slot.file}: download failed`);
      continue;
    }
    const smPath = path.join(outDir, `${slot.file}-sm.jpg`);
    const smSize = smUrl && smUrl !== largeUrl ? await download(smUrl, smPath) : 0;
    if (!smSize) fs.copyFileSync(largePath, smPath);
    const creator = creatorOf(info);
    const licence = licenceOf(info);
    credits.push({
      file: `${slot.file}.${ext}`,
      alt: slot.alt,
      title: page.title.replace(/^File:/, ""),
      creator,
      license: licence,
      landing: info.descriptionurl ?? `https://commons.wikimedia.org/wiki/${encodeURIComponent(page.title)}`,
    });
    console.log(`âœ” ${slot.file}.jpg  [${licence} Â· ${info.width}x${info.height} Â· ${Math.round(largeSize / 1024)} KB] ${page.title} â€” ${creator}`);
    await sleep(250);
  }

  const md = [
    "# Image Credits",
    "",
    "All photographs in `public/images` are real, freely-licensed images from **Wikimedia Commons**,",
    "downloaded locally by `scripts/fetch-images.ts` (never hotlinked). Each photograph is stored with a compact",
    "`-sm` rendition used for responsive `srcset` attributes on small screens and slow networks.",
    "",
    "CC BY / CC BY-SA licences require attribution: if you reuse or redistribute these images, credit the",
    "photographer/creator listed below and keep the licence terms of each image.",
    "",
    "| Local file | Description / alt text | Source title | Photographer / creator | Licence | Source page |",
    "| --- | --- | --- | --- | --- | --- |",
    ...credits.map(
      (c) =>
        `| \`${c.file}\` | ${c.alt.replace(/\|/g, "/")} | ${c.title.replace(/\|/g, "/")} | ${c.creator.replace(/\|/g, "/")} | ${c.license} | [Wikimedia Commons](${c.landing}) |`,
    ),
    "",
    `_Generated by \`pnpm images:fetch\` on ${new Date().toISOString().slice(0, 10)}. ${credits.length} of ${SLOTS.length} images downloaded._`,
    "",
  ].join("\n");
  fs.mkdirSync(path.join(process.cwd(), "docs"), { recursive: true });
  // Merge with previous credits for images that still exist on disk.
  const present = new Set(credits.map((c) => c.file));
  const merged = [...credits];
  for (const [file, c] of previous) if (!present.has(file) && fs.existsSync(path.join(outDir, file))) merged.push(c);
  merged.sort((a, b) => SLOTS.findIndex((s) => `${s.file}.jpg` === a.file) - SLOTS.findIndex((s) => `${s.file}.jpg` === b.file));
  const tableRows = merged.map(
    (c) => `| \`${c.file}\` | ${c.alt.replace(/\|/g, "/")} | ${c.title.replace(/\|/g, "/")} | ${c.creator.replace(/\|/g, "/")} | ${c.license} | [Wikimedia Commons](${c.landing}) |`,
  );
  const header = md.slice(0, md.indexOf("| Local file"));
  const footer = `> Attribution: CC BY and CC BY-SA licences require credit to the creator. Keep this file with the project when redistributing.\n\n_Generated by \`pnpm images:fetch\` on ${new Date().toISOString().slice(0, 10)}. ${merged.length} of ${SLOTS.length} images available._\n`;
  fs.writeFileSync(creditsPath, header + "| Local file | Description / alt text | Source title | Photographer / creator | Licence | Source page |\n| --- | --- | --- | --- | --- | --- |\n" + tableRows.join("\n") + "\n\n" + footer);
  console.log(`\nDone. ${credits.length}/${SLOTS.length} processed this run. Failures: ${failures.length ? failures.join(", ") : "none"}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});





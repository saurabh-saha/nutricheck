// The "Download my data" summary (F-754): a plain 1 to 2 page PDF built from the same export the JSON file uses (accountData.exportData).
// buildSummary is pure: data in, sections out. No email address, no ids, no tokens, no lab values ever reach it. layoutPages turns the sections into
// at most two A4 pages (shrinks the spacing, then cuts long lists with "and N more in your full data"); summaryPdf draws them.
import { buildPdf, A4 } from "./pdfLite.js";
import { scheduleLabel } from "./health/supplements.js";
import { scoreOutOf10 } from "./goalTracker.js";

export const MAX_PAGES = 2;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const pad = (n) => String(n).padStart(2, "0");
export const dayKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const shortDate = (k) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(k || "")); return m ? `${Number(m[3])} ${MONTHS[Number(m[2]) - 1]}` : ""; };
export const longDate = (d) => `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
const n = (v) => (Number.isFinite(Number(v)) && v !== "" && v !== null ? Number(v) : null);
const r1 = (v) => Math.round(v * 10) / 10;
const back = (now, i) => dayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - i));
const days = (now, count) => Array.from({ length: count }, (_, i) => back(now, i));
const isObj = (x) => x && typeof x === "object" && !Array.isArray(x);

/** Documents of an account collection as plain rows { id, ...data }. */
const rows = (list) => (Array.isArray(list) ? list.map((d) => ({ id: d.id, ...(isObj(d.data) ? d.data : {}) })) : []);
/** A per-day map saved on the device ({ "2026-12-01": { ml } }) as rows { id: date, ...data }. */
const mapRows = (m) => (isObj(m) ? Object.entries(m).filter(([, v]) => isObj(v)).map(([id, v]) => ({ id, ...v })) : []);
const byDate = (list, date = (x) => x.date || x.id) => { const m = {}; list.forEach((x) => { m[date(x)] = x; }); return m; };

export function buildSummary(data, { now = new Date(), name = "" } = {}) {
  const dev = isObj(data?.device) ? data.device : {};
  const acc = isObj(data?.account) ? data.account : {};
  const sections = [];
  const add = (title, lines, extra = {}) => sections.push({ title, lines: lines.length ? lines : ["Nothing logged yet"], ...extra });

  // Profile: only these plain fields (never the email, the id or anything else the profile document may hold).
  const p = isObj(acc.profile) ? acc.profile : isObj(dev.userProfile) ? dev.userProfile : {};
  const act = { 1.2: "sedentary", 1.375: "lightly active", 1.55: "moderately active", 1.725: "very active", 1.9: "extra active" }[Number(p.activityLevel)];
  const prof = [[`Age`, n(p.age) ? `${n(p.age)}` : ""], ["Sex", typeof p.sex === "string" ? p.sex : ""], ["Height", n(p.height) ? `${n(p.height)} cm` : ""], ["Weight", n(p.weight) ? `${r1(n(p.weight))} kg` : ""],
    ["Goal weight", n(p.goalWeight) ? `${r1(n(p.goalWeight))} kg` : ""], ["Activity", act || ""], ["Diet", typeof p.diet === "string" ? p.diet : typeof p.dietType === "string" ? p.dietType : ""]]
    .filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`);
  add("Profile", prof.length ? [prof.slice(0, 4).join(" · "), prof.slice(4).join(" · ")].filter(Boolean) : []);

  // Goals and score: from the stored daily snapshots (F-740).
  const snaps = { ...byDate(mapRows(dev["nutricheck-goal-scores"]).filter((x) => x.backfilled !== true)), ...byDate(rows(acc.goalScores).filter((x) => x.backfilled !== true)) }; // recorded days only (F-759b)
  const keys = Object.keys(snaps).filter((k) => snaps[k]?.total > 0).sort();
  const latest = keys.at(-1);
  const goalLines = [];
  if (latest) {
    const s = snaps[latest];
    goalLines.push(`Goal score on ${shortDate(latest)}: ${scoreOutOf10(s.score, s.total)} out of 10 (${s.score} of ${s.total} goals started)`);
    const STATE = { onTrack: "On track", done: "Done", almost: "Almost", slipping: "Slipping", waiting: "Waiting for data", notStarted: "Not started" };
    const per = Object.entries(isObj(s.perGoal) ? s.perGoal : {}).map(([id, st]) => `${(s.labels && s.labels[id]) || id}: ${STATE[st] || st}`);
    for (let i = 0; i < per.length; i += 3) goalLines.push(per.slice(i, i + 3).join(" · "));
    const last7 = days(now, 7).reverse().filter((k) => snaps[k]?.total > 0).map((k) => `${shortDate(k)} ${scoreOutOf10(snaps[k].score, snaps[k].total)}`);
    if (last7.length) goalLines.push(`Last 7 days: ${last7.join(", ")}`);
  }
  add("Goals and score", goalLines);

  // Nutrition
  const intake = isObj(dev.recommendedIntake) ? dev.recommendedIntake : {};
  const entries = [...rows(acc.intakeHistory), ...(Array.isArray(dev["nutricheck-guest-entries"]) ? dev["nutricheck-guest-entries"] : [])];
  const week = new Set(days(now, 7));
  const wk = entries.filter((e) => week.has(e?.date));
  const daysWith = new Set(wk.map((e) => e.date)).size;
  const sum = (f) => wk.reduce((t, e) => t + (n(e?.nutrition?.[f]) || 0), 0);
  const nutri = [];
  if (n(intake.calories)) nutri.push(`Daily targets: ${Math.round(n(intake.calories))} kcal${n(intake.protein) ? `, protein ${Math.round(n(intake.protein))} g` : ""}${n(intake.carbs) ? `, carbs ${Math.round(n(intake.carbs))} g` : ""}${n(intake.fat) ? `, fat ${Math.round(n(intake.fat))} g` : ""}`);
  if (wk.length) { nutri.push(`Last 7 days (average of ${daysWith} logged ${daysWith === 1 ? "day" : "days"}): ${Math.round(sum("calories") / daysWith)} kcal, protein ${Math.round(sum("protein") / daysWith)} g, carbs ${Math.round(sum("carbs") / daysWith)} g, fat ${Math.round(sum("fat") / daysWith)} g`); nutri.push(`Meals logged in the last 7 days: ${wk.length}`); }
  add("Nutrition", nutri);

  // Water
  const water = [...rows(acc.water), ...mapRows(dev["nutricheck-water"])].filter((d) => week.has(d.id));
  const ml = Object.values(byDate(water, (d) => d.id)).reduce((t, d) => t + (n(d.ml) || 0), 0);
  const wGoal = n(p.waterGoal);
  add("Water", water.length ? [`Last 7 days: average ${r1(ml / 7 / 1000)} L a day${wGoal ? ` (goal ${r1(wGoal / 1000)} L)` : ""}`] : wGoal ? [`Goal ${r1(wGoal / 1000)} L a day`, "Nothing logged yet"] : []);

  // Workouts
  const ex = [...rows(acc.exercises), ...(Array.isArray(dev["nutricheck-guest-exercises"]) ? dev["nutricheck-guest-exercises"] : [])];
  const month = new Set(days(now, 28));
  const sessions = new Set(ex.map((e) => e?.date).filter((d) => month.has(d))).size;
  const perWeek = Number.isInteger(p.workoutsPerWeek) ? p.workoutsPerWeek : null;
  add("Workouts", [...(sessions ? [`Training days in the last 4 weeks: ${sessions}`] : []), ...(perWeek ? [`Plan: ${perWeek} sessions a week`] : [])]);

  // Mind
  const mind = [...rows(acc.meditation), ...mapRows(dev["nutricheck-meditation"])].filter((d) => week.has(d.id));
  const min = Object.values(byDate(mind, (d) => d.id)).reduce((t, d) => t + (n(d.minutes) || 0), 0);
  add("Mind", mind.length ? [`Last 7 days: ${Math.round(min)} minutes`] : []);

  // Weight: the last 6 check-ins in one compact table
  const wt = Object.values(byDate([...rows(acc.weight), ...mapRows(dev["nutricheck-weight"])], (d) => d.id)).filter((d) => n(d.kg)).sort((a, b) => String(a.id).localeCompare(String(b.id))).slice(-6);
  const wlines = [];
  for (let i = 0; i < wt.length; i += 3) wlines.push(wt.slice(i, i + 3).map((d) => `${shortDate(d.id)} ${r1(n(d.kg))} kg`).join(" · "));
  add("Weight", wlines);

  // Supplements (names and schedules only)
  const supps = rows(acc.healthSupplements).filter((s) => s?.name).map((s) => `${String(s.name).slice(0, 40)}${s.schedule ? `, ${(() => { try { return scheduleLabel(s.schedule); } catch { return ""; } })()}` : ""}`);
  add("Supplements", supps, { list: true });

  // Health reports: how many and the latest date only, never the values
  const reports = (Array.isArray(acc.healthPeople) ? acc.healthPeople : []).flatMap((h) => (Array.isArray(h?.reports) ? h.reports : []));
  const dates = reports.map((r) => r?.data?.date || r?.data?.reportDate || "").filter(Boolean).sort();
  add("Health reports", reports.length ? [`${reports.length} ${reports.length === 1 ? "report" : "reports"}${dates.length ? `, the latest from ${shortDate(dates.at(-1))}` : ""}`] : []);

  return { name: String(name || "").slice(0, 60), generated: longDate(now), signedIn: Boolean(data?.signedIn), sections };
}

// ---- Layout: at most MAX_PAGES A4 pages --------------------------------------------------------------------------------------------------
const M = 50, FONT = 10, TOP = 50, BOTTOM = A4.h - 50;
const WRAP = 98; // characters per line at 10 pt Helvetica on A4 with these margins (a safe, slightly narrow count)
const wrap = (s) => { const out = []; let cur = ""; for (const w of String(s).split(" ")) { if ((cur + " " + w).trim().length > WRAP) { out.push(cur); cur = w; } else cur = (cur + " " + w).trim(); } if (cur) out.push(cur); return out; };

const buildBlocks = (summary, cut) => {
  const blocks = [];
  summary.sections.forEach((sec) => {
    let lines = sec.lines;
    if (sec.list && cut[sec.title] !== undefined && lines.length > cut[sec.title]) lines = [...lines.slice(0, cut[sec.title]), `and ${lines.length - cut[sec.title]} more in your full data`];
    blocks.push({ title: sec.title, lines: lines.flatMap(wrap) });
  });
  return blocks;
};
const heightOf = (blocks, lh, gap) => blocks.reduce((t, b) => t + gap + 14 + b.lines.length * lh, 0);

/** -> pages: [[{ text, x, y, size, bold }]], never more than MAX_PAGES. */
export function layoutPages(summary) {
  const headerH = 92, footerH = 24;
  const room = (A4.h - TOP - 50 - footerH) * MAX_PAGES - headerH;
  let best = null;
  for (const [lh, gap] of [[14, 12], [13, 8], [12, 4]]) {
    const cut = {};
    let blocks = buildBlocks(summary, cut);
    // shrink the spacing first, then cut the long lists (supplements) down until it fits
    for (let guard = 0; guard < 60 && heightOf(blocks, lh, gap) > room; guard += 1) {
      const sec = summary.sections.filter((s) => s.list).sort((a, b) => (cut[b.title] ?? b.lines.length) - (cut[a.title] ?? a.lines.length))[0];
      if (!sec) break;
      const over = Math.ceil((heightOf(blocks, lh, gap) - room) / lh) + 1; // lines to drop (the "and N more" line takes one)
      cut[sec.title] = Math.max(1, (cut[sec.title] ?? sec.lines.length) - over);
      blocks = buildBlocks(summary, cut);
    }
    best = { blocks, lh, gap };
    if (heightOf(blocks, lh, gap) <= room) break;
  }
  const { blocks, lh, gap } = best;
  const pages = [[]];
  let y = TOP;
  const put = (item) => pages.at(-1).push(item);
  put({ text: "NutriCheck", x: M, y: y + 16, size: 18, bold: true });
  put({ text: "Food, workouts & habits in one place", x: M, y: y + 30, size: 10 });
  put({ text: "Your NutriCheck summary", x: M, y: y + 54, size: 14, bold: true });
  put({ text: `${summary.name ? `${summary.name}   ` : ""}Generated ${summary.generated}`, x: M, y: y + 70, size: FONT });
  y += headerH;
  for (const b of blocks) {
    // a heading never sits alone at the bottom of page 1: it needs room for itself and its first line
    if (y + gap + 14 + lh > BOTTOM - footerH && pages.length < MAX_PAGES) { pages.push([]); y = TOP; }
    y += gap;
    put({ text: b.title, x: M, y: y + 12, size: 12, bold: true });
    y += 14;
    for (const line of b.lines) {
      if (y + lh > BOTTOM - footerH && pages.length < MAX_PAGES) { pages.push([]); y = TOP; }
      y += lh; put({ text: line, x: M, y, size: FONT });
    }
  }
  pages.forEach((pg) => pg.push({ text: `Generated by NutriCheck on ${summary.generated}. Not medical advice.`, x: M, y: A4.h - 30, size: 9 }));
  return pages;
}

export const summaryFileName = (now = new Date()) => `nutricheck-summary-${dayKey(now)}.pdf`;

/** The finished PDF as a Blob. */
export function summaryPdf(data, opts = {}) {
  const pages = layoutPages(buildSummary(data, opts));
  return new Blob([buildPdf(pages, { title: "Your NutriCheck summary" })], { type: "application/pdf" });
}

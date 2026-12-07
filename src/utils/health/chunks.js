// Turns a PDF's text into small pieces for the AI: lines from text items, patient details removed, and chunks that never cut a table row.
// Pure: no PDF library here, so it is easy to test.

/** pdf.js text items ([{ str, transform:[a,b,c,d,x,y] }]) -> lines of text, top of the page first, left to right. */
export function itemsToLines(items) {
  const rows = [];
  for (const it of items || []) {
    const str = String(it?.str ?? "");
    if (!str.trim()) continue;
    const y = it.transform?.[5] ?? 0, x = it.transform?.[4] ?? 0;
    let row = rows.find((r) => Math.abs(r.y - y) <= 2.5);
    if (!row) { row = { y, parts: [] }; rows.push(row); }
    row.parts.push({ x, str });
  }
  return rows.sort((a, b) => b.y - a.y).map((r) => r.parts.sort((a, b) => a.x - b.x).map((p) => p.str.trim()).join(" ").replace(/\s+/g, " ").trim()).filter(Boolean);
}

// Lines that identify the patient or the visit. They repeat on every page of a report and are dropped before anything leaves the device.
const IDENTITY = /^\s*(patient|name|dob|d\.o\.b|age|sex|gender|uhid|patient id|referred|ref\.? by|doctor|dr\.?\s|barcode|sample (collected|id|type)|registered|phone|mobile|e-?mail|address|booking centre|processing lab|report (date|status)|collected|lab no|sid)\b/i;
export const stripIdentity = (lines) => lines.filter((l) => !IDENTITY.test(l) && !/\bpage \d+ of \d+\b/i.test(l));

export const MIN_TEXT_CHARS = 40; // a page with less text than this is a scan or a photo
export const hasTextLayer = (lines) => lines.join(" ").replace(/\s/g, "").length >= MIN_TEXT_CHARS;

// A result row in these reports is: test name, method line(s), then a value / unit / range line. A new row starts at a text line that
// comes right after a value line, so a split is only allowed there (never between a name, its method and its value).
const VALUE_LINE = /^[\d<>≥≤.(+\-–%]/;
const canSplitBefore = (lines, i) => i > 0 && !VALUE_LINE.test(lines[i]) && VALUE_LINE.test(lines[i - 1]);

/**
 * pages: [{ page: 1, lines: [...] }] -> chunks [{ id, pages: [first, last], text, chars }] of about `maxChars`.
 * Pages are kept together while they fit. A page that is too long is cut at a row boundary, never between a test and its value.
 * Every line is labelled with its page so the AI can say where a result came from.
 */
export function chunkPages(pages, maxChars = 4000) {
  const units = []; // { page, text } at row-boundary-safe sizes
  for (const { page, lines } of pages) {
    if (!lines.length) continue;
    const total = lines.join("\n").length;
    if (total <= maxChars) { units.push({ page, text: lines.join("\n") }); continue; }
    let start = 0, size = 0;
    for (let i = 0; i < lines.length; i++) {
      const add = lines[i].length + 1;
      if (size + add > maxChars && i > start) {
        let cut = i;
        while (cut > start && !canSplitBefore(lines, cut)) cut -= 1; // back up to the nearest row start
        if (cut === start) cut = i; // one giant row: nothing better to do
        units.push({ page, text: lines.slice(start, cut).join("\n") });
        start = cut; size = lines.slice(start, i).join("\n").length + 1;
      }
      size += add;
    }
    if (start < lines.length) units.push({ page, text: lines.slice(start).join("\n") });
  }
  const chunks = [];
  let cur = null;
  for (const u of units) {
    const block = `=== Page ${u.page} ===\n${u.text}`;
    if (cur && cur.chars + block.length + 1 <= maxChars) { cur.parts.push(block); cur.chars += block.length + 1; cur.pages[1] = u.page; }
    else { if (cur) chunks.push(cur); cur = { pages: [u.page, u.page], parts: [block], chars: block.length }; }
  }
  if (cur) chunks.push(cur);
  return chunks.map((c, i) => ({ id: `c${i + 1}`, kind: "text", pages: c.pages, text: c.parts.join("\n"), chars: c.chars }));
}

export const pageLabel = (pages) => (pages[0] === pages[1] ? `page ${pages[0]}` : `pages ${pages[0]} to ${pages[1]}`);

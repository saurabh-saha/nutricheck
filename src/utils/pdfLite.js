// A tiny PDF writer (F-754): text only, A4 portrait, the built-in Helvetica fonts, no dependency and no network. Enough for a plain printed summary.
// pages: [[{ text, x, y, size, bold }]] with y measured from the TOP of the page in points. -> Uint8Array of a valid PDF-1.4 file.
export const A4 = { w: 595.28, h: 841.89 };

// WinAnsi covers Latin-1 plus a few typographic marks; anything else becomes "?" so the file never breaks.
const WIN = { "–": 0x96, "—": 0x97, "‘": 0x91, "’": 0x92, "“": 0x93, "”": 0x94, "•": 0x95, "…": 0x85, "€": 0x80 };
export const pdfText = (s) => {
  let out = "";
  for (const ch of String(s ?? "")) {
    const c = ch.codePointAt(0);
    const b = WIN[ch] ?? (c >= 32 && c < 127 ? c : c >= 160 && c <= 255 ? c : 63);
    const g = String.fromCharCode(b);
    out += g === "(" || g === ")" || g === "\\" ? `\\${g}` : b > 126 ? `\\${b.toString(8).padStart(3, "0")}` : g;
  }
  return out;
};
const num = (n) => (Math.round(n * 100) / 100).toString();

export function buildPdf(pages, { title = "Document" } = {}) {
  const objs = []; // index = object number - 1
  const add = (body) => { objs.push(body); return objs.length; };
  const catalog = add(""), tree = add("");
  const f1 = add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>");
  const f2 = add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>");
  const info = add(`<< /Title (${pdfText(title)}) /Producer (NutriCheck) >>`);
  const kids = [];
  for (const items of pages) {
    const stream = items.map((it) => `BT /${it.bold ? "F2" : "F1"} ${num(it.size || 10)} Tf ${num(it.x ?? 50)} ${num(A4.h - it.y)} Td (${pdfText(it.text)}) Tj ET`).join("\n");
    const content = add(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
    kids.push(add(`<< /Type /Page /Parent ${tree} 0 R /MediaBox [0 0 ${A4.w} ${A4.h}] /Resources << /Font << /F1 ${f1} 0 R /F2 ${f2} 0 R >> >> /Contents ${content} 0 R >>`));
  }
  objs[catalog - 1] = `<< /Type /Catalog /Pages ${tree} 0 R >>`;
  objs[tree - 1] = `<< /Type /Pages /Kids [${kids.map((k) => `${k} 0 R`).join(" ")}] /Count ${kids.length} >>`;
  let pdf = "%PDF-1.4\n";
  const offsets = [];
  objs.forEach((body, i) => { offsets.push(pdf.length); pdf += `${i + 1} 0 obj\n${body}\nendobj\n`; });
  const xref = pdf.length;
  pdf += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("")}`;
  pdf += `trailer\n<< /Size ${objs.length + 1} /Root ${catalog} 0 R /Info ${info} 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  const bytes = new Uint8Array(pdf.length);
  for (let i = 0; i < pdf.length; i += 1) bytes[i] = pdf.charCodeAt(i) & 255;
  return bytes;
}

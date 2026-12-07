// Before pasted text is sent to our AI, remove obvious identifiers on the device. The person sees what was removed and can edit the text.
const LABEL = /^\s*(patient|patient'?s? name|name|dob|d\.o\.b|date of birth|age|sex|gender|uhid|patient id|referred|ref\.? by|referring|doctor|dr\.?\s|consultant|barcode|sample id|sid|lab no|phone|mobile|contact|tel|e-?mail|address|registered|guardian|father|mother|husband|wife|mr\.?\s|mrs\.?\s|ms\.?\s)\b/i;
const EMAIL = /[\w.+-]+@[\w-]+(\.[\w-]+)+/g;
const LONG_NUMBER = /(?:\+?\d[\s-]?){9,}/g; // phone numbers, IDs, barcodes (lab values do not have nine digits)

/** text -> { text, removed: [string] }. Whole identifier lines go; emails and long numbers inside other lines are replaced. */
export function stripIdentifiers(input) {
  const removed = [];
  const keep = [];
  for (const line of String(input ?? "").split(/\r?\n/)) {
    if (LABEL.test(line)) { removed.push(line.trim().slice(0, 60)); continue; }
    let l = line;
    const hits = l.match(EMAIL) || [];
    l = l.replace(EMAIL, "[removed]");
    const digits = l.match(LONG_NUMBER) || [];
    l = l.replace(LONG_NUMBER, "[removed]");
    for (const h of [...hits, ...digits]) removed.push(h.trim().slice(0, 40));
    keep.push(l);
  }
  return { text: keep.join("\n").replace(/\n{3,}/g, "\n\n").trim(), removed };
}

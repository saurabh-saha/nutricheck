// Short rows for a food focus (title and a few chips) and the Profile status line. Pure, so it can be tested.
export const CARD_ROWS = 2;
export const ROW_CHIPS = 4;

/** cards -> short rows [{ id, title, chips: [{ tag, kind: "more" | "less" }] }]: "more" tags first, at most `chips` of them, no sentences. */
export function compactRows(cards, { rows = CARD_ROWS, chips = ROW_CHIPS } = {}) {
  return (cards || []).slice(0, rows).map((c) => ({
    id: c.id,
    title: c.title,
    chips: [...c.focus.map((tag) => ({ tag, kind: "more" })), ...c.easeOff.map((tag) => ({ tag, kind: "less" }))].slice(0, chips),
  }));
}

const shortDate = (d) => new Date(`${d}T00:00:00`).toLocaleDateString(undefined, { day: "numeric", month: "short" });
/** The subtitle of the Health row on Profile: "Last report 3 Dec, 2 to mention to your doctor". */
export function healthStatus(reports, guidance) {
  if (!reports?.length) return "Add a lab report to get food tips made for you";
  const r = guidance?.results;
  const n = r ? [...r.food, ...r.other].reduce((s, g) => s + g.rows.length, 0) : 0;
  return `Last report ${shortDate(reports[0].date)}${n ? `, ${n} to mention to your doctor` : ", nothing to mention to your doctor"}`;
}

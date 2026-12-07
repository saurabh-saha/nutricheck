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
/** The subtitle of the Health row on Profile: "Last report 7 Nov, 3 out of range". */
export function healthStatus(reports, markers) {
  if (!reports?.length) return "Add a lab report to get food tips made for you";
  const out = (markers || []).filter((m) => m.flag === "low" || m.flag === "high").length;
  return `Last report ${shortDate(reports[0].date)}, ${out} out of range`;
}

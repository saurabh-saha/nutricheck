/** "Thu, 10 Dec 2026": the one day title every History tab uses. */
export const formatDay = (date) => {
  if (!date) return "No date";
  const d = new Date(`${date}T00:00:00`);
  return Number.isNaN(d.getTime()) ? date : d.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short", year: "numeric" });
};

/** Does a day match the search? The date or any of `texts` contains the query (case-insensitive); an empty query matches everything. */
export const matchesQuery = (q, date, texts = []) => {
  const s = String(q || "").trim().toLowerCase();
  return !s || String(date).includes(s) || texts.some((t) => String(t).toLowerCase().includes(s));
};

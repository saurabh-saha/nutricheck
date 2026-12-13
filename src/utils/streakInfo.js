// What the streak sheet shows, from the days that counted. Same rule as every area's streak: count back from today, or from yesterday while
// today is still open (an open today does not break it; a whole missed day does, there is no grace day).
const shift = (date, n) => { const d = new Date(`${date}T12:00:00`); d.setDate(d.getDate() + n); return d.toLocaleDateString("en-CA"); };

/** dates: the days that counted ("YYYY-MM-DD"). -> { current, longest, last, todayKept, atRisk } */
export function streakInfo(dates, today) {
  const set = new Set(dates || []);
  const sorted = [...set].sort();
  let longest = 0, run = 0, prev = null;
  for (const d of sorted) { run = prev && shift(prev, 1) === d ? run + 1 : 1; longest = Math.max(longest, run); prev = d; }
  const todayKept = set.has(today);
  let d = todayKept ? today : shift(today, -1), current = 0;
  while (set.has(d)) { current += 1; d = shift(d, -1); }
  return { current, longest, last: sorted.filter((x) => x <= today).pop() || null, todayKept, atRisk: current > 0 && !todayKept };
}

export const todayYmd = () => new Date().toLocaleDateString("en-CA");
export const fmtStreakDate = (d) => new Date(`${d}T00:00:00`).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });

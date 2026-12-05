// <Feature> maths with no storage in it, so it can be tested on its own. Replace <feature>/<Feature>/amount names.
export const MIN = 5;
export const MAX = 120;
export const STEP = 5;
export const DEFAULT_GOAL = 10; // the fixed goal, or the fallback when the profile has none

const num = (v) => Number(v) || 0;
const clamp = (n) => Math.min(MAX, Math.max(MIN, n));
const snap = (n) => Math.round(n / STEP) * STEP;

/** The goal to use: the one the person set, else the default. */
export const goalOf = (profile) => (num(profile?.featureGoal) > 0 ? clamp(snap(num(profile.featureGoal))) : DEFAULT_GOAL);

/** "10 min", "1 h 5 min". */
export const fmt = (n) => {
  const v = Math.max(0, Math.round(num(n)));
  return v < 60 ? `${v} min` : `${Math.floor(v / 60)} h${v % 60 ? ` ${v % 60} min` : ""}`;
};

/** Share of the goal done, 0 to 100. */
export const pct = (n, goal) => (num(goal) > 0 ? Math.min(100, Math.round((num(n) / num(goal)) * 100)) : 0);

// A day is { total, logs: [{ id, amount, at }] }; `at` is ms since 1970 (null = untimed). `total` is the sum of the logs.
export const emptyDay = () => ({ total: 0, logs: [] });
const withLogs = (logs) => ({ total: logs.reduce((t, l) => t + num(l.amount), 0), logs });

/** Whatever was stored for a day (a bare number, a day object, junk) as a day. Never throws. */
export function normalizeDay(v) {
  if (v && typeof v === "object" && Array.isArray(v.logs)) {
    return withLogs(v.logs.filter((l) => l && num(l.amount) > 0).map((l, i) => ({ id: l.id || `l${i}`, amount: Math.round(num(l.amount)), at: l.at ?? null })));
  }
  const n = Math.round(num(typeof v === "object" ? v?.total : v));
  return n > 0 ? withLogs([{ id: "before", amount: n, at: null }]) : emptyDay();
}

export const addLog = (day, amount, at = Date.now(), id = `${at}-${Math.random().toString(36).slice(2, 6)}`) =>
  num(amount) > 0 ? withLogs([...normalizeDay(day).logs, { id, amount: Math.round(num(amount)), at }]) : normalizeDay(day);

export const removeLog = (day, id) => withLogs(normalizeDay(day).logs.filter((l) => l.id !== id));

/** Change one log's amount (0 removes it). */
export const editLog = (day, id, amount) =>
  withLogs(normalizeDay(day).logs.map((l) => (l.id === id ? { ...l, amount: Math.round(num(amount)) } : l)).filter((l) => l.amount > 0));

/** "10:32 am", or "Earlier" when no time was kept. */
export const fmtTime = (at) => (at ? new Date(at).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" }) : "Earlier");

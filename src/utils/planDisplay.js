// Small helpers for showing a planned exercise next to what was logged.
import { variantGroup } from "./planRules.js"

/** Sets logged so far for a planned exercise on the day, from that day's cards. */
// A version of the same movement counts (chest press for bench press, cable lateral raise for lateral raise).
export const doneSets = (ex, cards) => {
  const group = variantGroup(ex.id) || [ex.id]
  return cards.filter((c) => group.includes(c.exerciseId) && c.kind === "reps").reduce((t, c) => t + c.sets.length, 0)
}

/** The planned sets still to do, as { reps, kg } for the add sheet (once the plan is met, the last set again). */
export const remainingSets = (ex, done) => ex.setsDetail.slice(Math.min(done, ex.setsDetail.length - 1)).map((x) => ({ reps: x.reps, kg: x.kg || 0 }))

/**
 * The day's sets against today's planned workout, for the summary ring and the body-part bars.
 *   session: today's plan session, or null   cards: the day's logged cards
 * -> { planned, done, total, rows: [{ part, done, planned }] }
 * `planned` is null without a plan; `done` counts planned sets only (a set past the plan doesn't fill the ring);
 * `total` is every strength set logged. A body part logged outside the plan gets a row with planned 0.
 */
export function daySummary(session, cards) {
  const logged = {};
  cards.filter((c) => c.kind === "reps").forEach((c) => { logged[c.category] = (logged[c.category] || 0) + c.sets.length; });
  const total = Object.values(logged).reduce((a, b) => a + b, 0);
  if (!session) {
    return { planned: null, done: total, total, rows: Object.entries(logged).map(([part, n]) => ({ part, done: n, planned: 0 })) };
  }
  const plannedBy = {}, doneBy = {};
  session.exercises.forEach((e) => {
    plannedBy[e.part] = (plannedBy[e.part] || 0) + e.sets;
    doneBy[e.part] = (doneBy[e.part] || 0) + Math.min(doneSets(e, cards), e.sets);
  });
  const rows = Object.keys(plannedBy).map((part) => ({ part, done: doneBy[part], planned: plannedBy[part] }));
  Object.entries(logged).forEach(([part, n]) => { if (!(part in plannedBy)) rows.push({ part, done: n, planned: 0 }); });
  return {
    planned: Object.values(plannedBy).reduce((a, b) => a + b, 0),
    done: Object.values(doneBy).reduce((a, b) => a + b, 0),
    total, rows,
  };
}

/** The day's cards that count toward the planned exercises (same movement or a variant): shown on the plan rows, so not again below. */
export function plannedCardKeys(session, cards) {
  const keys = new Set();
  (session?.exercises ?? []).forEach((ex) => {
    const group = variantGroup(ex.id) || [ex.id];
    cards.forEach((c) => { if (c.kind === "reps" && group.includes(c.exerciseId)) keys.add(c.key); });
  });
  return keys;
}

/** The sets logged today toward a planned exercise, in order: [{ reps, kg }]. */
export const loggedSetsFor = (ex, cards) => {
  const group = variantGroup(ex.id) || [ex.id];
  return cards.filter((c) => c.kind === "reps" && group.includes(c.exerciseId)).flatMap((c) => c.sets);
};

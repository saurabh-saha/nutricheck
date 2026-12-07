// "Estimate now": fill the missing sugar, saturated fat, omega-3 and vitamin D on foods already logged. Pure: the AI call and the save are passed in.
import { ALL_EXTRA_KEYS as EXTRA_KEYS, cleanGrams, extraOf } from "../nutrientExtras.js";

export const MAX_BATCH = 20;

/** The entries that lack at least one extra (so there is something to fill in), oldest limit first. */
// An entry the AI already tried (extrasTried) is not asked again: if it could not estimate something, asking again will not help.
export const entriesMissing = (entries) => (entries || []).filter((e) => e?.id && !e.nutrition?.extrasTried && EXTRA_KEYS.some((k) => extraOf(e, k) === null));

/**
 * Merge estimates into entries without ever overwriting a value that is already there.
 * entries and estimates are the same length and order. -> [{ entry, nutrition, filled }] for every entry asked (filled may be empty).
 */
export function applyEstimates(entries, estimates) {
  const out = [];
  entries.forEach((entry, i) => {
    const est = estimates?.[i] && typeof estimates[i] === "object" ? estimates[i] : {};
    const patch = {};
    for (const k of EXTRA_KEYS) {
      if (extraOf(entry, k) !== null) continue; // keep what is already known
      const g = cleanGrams(est[k], k);
      if (g !== null) patch[k] = g;
    }
    // Mark the entry as tried even when nothing came back, so the button does not keep asking for the same foods.
    out.push({ entry, nutrition: { ...entry.nutrition, ...patch, extrasTried: true }, filled: Object.keys(patch) });
  });
  return out;
}

/**
 * Run it: ask for the estimates of at most MAX_BATCH foods in ONE call, then save each entry that gained something.
 * ask(dishes) -> estimates[]; save(entry, nutrition) persists. Returns { asked, filled, updated: [{ id, nutrition }] }.
 */
export async function estimateNow(entries, { ask, save }) {
  const todo = entriesMissing(entries).slice(0, MAX_BATCH);
  if (!todo.length) return { asked: 0, filled: 0, updated: [] };
  const estimates = await ask(todo.map((e) => e.dish));
  const results = applyEstimates(todo, estimates);
  const updated = [];
  for (const g of results) { await save(g.entry, g.nutrition); updated.push({ id: g.entry.id, nutrition: g.nutrition }); }
  return { asked: todo.length, filled: results.filter((g) => g.filled.length).length, updated };
}

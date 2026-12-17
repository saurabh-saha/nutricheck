import { Dialog, DialogContent, DialogHeader, DialogTitle } from "./ui/dialog";
import { cleanDishLabel } from "../utils/units";

const num = (v) => {
  if (typeof v === "string") v = parseFloat(v.replace(/[^\d.-]/g, ""));
  return Number.isFinite(v) ? v : 0;
};
const fmt = (n) => (Math.round(n * 10) / 10).toLocaleString();

// Opened from a macro row in the day summary: today's total against the goal and which foods added to it.
export default function MacroSheet({ macro, entries, goal, onClose }) {
  const foods = (entries || [])
    .map((e) => ({ dish: e.dish, grams: num(e.nutrition?.[macro.key]) }))
    .sort((a, b) => b.grams - a.grams);
  const total = foods.reduce((a, f) => a + f.grams, 0);
  const left = goal - total;
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent onOpenAutoFocus={(e) => e.preventDefault()}
        className="mobile-sheet flex max-h-[90dvh] w-full max-w-md grid-cols-[minmax(0,1fr)] flex-col gap-3 overflow-y-auto p-4 pb-[max(1rem,env(safe-area-inset-bottom))] top-auto bottom-0 translate-y-0 rounded-t-3xl border-0 bg-gray-50 dark:bg-gray-900 sm:top-[50%] sm:bottom-auto sm:translate-y-[-50%] sm:rounded-2xl sm:p-6">
        <DialogHeader>
          <div className="mx-auto mb-1 h-1.5 w-10 rounded-full bg-gray-300 dark:bg-gray-700 sm:hidden" aria-hidden />
          <DialogTitle className="pr-9 text-left text-lg">{macro.label}</DialogTitle>
        </DialogHeader>
        <p className="text-sm">
          <b className="text-2xl tabular-nums">{fmt(total)}</b> g <span className="text-gray-500 dark:text-gray-400">· goal {fmt(goal)} g</span>
        </p>
        {goal > 0 && (
          <p className="text-sm text-gray-600 dark:text-gray-300">{left >= 0 ? `${fmt(left)} g left today.` : `${fmt(-left)} g over today.`}</p>
        )}
        <section className="space-y-1.5">
          <h3 className="text-[11px] font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">Today's foods</h3>
          {foods.length === 0
            ? <p className="text-sm text-gray-600 dark:text-gray-300">Nothing logged yet today, so 0 so far.</p>
            : <ul className="divide-y divide-gray-100 dark:divide-gray-800">
                {foods.map((f, i) => (
                  <li key={i} className="flex justify-between gap-2 py-1.5 text-sm">
                    <span className="min-w-0 truncate">{cleanDishLabel(f.dish)}</span>
                    <span className="shrink-0 tabular-nums">{fmt(f.grams)} g</span>
                  </li>
                ))}
              </ul>}
        </section>
      </DialogContent>
    </Dialog>
  );
}

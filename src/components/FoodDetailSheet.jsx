import { Dialog, DialogContent, DialogHeader, DialogTitle } from "./ui/dialog";
import { cleanDishLabel } from "../utils/units";
import { foodIcon } from "../utils/foodIcon";
import { MEALS } from "../utils/nutritionTracker";
import { EXTRA_KEYS, EXTRA_INFO, extraOf } from "../utils/nutrientExtras";

const MACROS = [
  { key: "protein", label: "Protein", unit: "g", bar: "bg-emerald-500" },
  { key: "carbs", label: "Carbs", unit: "g", bar: "bg-amber-400" },
  { key: "fat", label: "Fat", unit: "g", bar: "bg-rose-400" },
  { key: "fiber", label: "Fiber", unit: "g", bar: "bg-lime-500" },
];

const when = (e) => {
  const day = new Date(`${e.date}T00:00:00`).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });
  const time = e.createdAt ? new Date(e.createdAt).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" }) : "";
  return [MEALS.find((m) => m.key === e.meal)?.label, day, time].filter(Boolean).join(" · ");
};

/** What one logged food is made of: its calories, and protein, carbs, fat and fiber (with a bar each against the day's goal when given). */
export default function FoodDetailSheet({ entry, intake, onClose, onEdit }) {
  const n = entry?.nutrition || {};
  const kcal = Math.round(Number(n.calories) || 0);
  const photo = entry?.imageUrl?.startsWith("data:") ? entry.imageUrl : null;
  const shown = MACROS.filter((m) => Number(n[m.key]) > 0 || m.key !== "fiber");
  const top = Math.max(...MACROS.map((m) => Number(n[m.key]) || 0), 1);

  return (
    <Dialog open={Boolean(entry)} onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent onOpenAutoFocus={(e) => e.preventDefault()}
        className="mobile-sheet w-full max-w-md grid-cols-[minmax(0,1fr)] gap-4 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] top-auto bottom-0 translate-y-0 rounded-t-3xl border-0 bg-gray-50 dark:bg-gray-900 sm:top-[50%] sm:bottom-auto sm:translate-y-[-50%] sm:rounded-2xl sm:p-6">
        {entry && (
          <>
            <DialogHeader>
              <div className="mx-auto mb-1 h-1.5 w-10 rounded-full bg-gray-300 dark:bg-gray-700 sm:hidden" aria-hidden />
              <DialogTitle className="sr-only">{cleanDishLabel(entry.dish)}</DialogTitle>
            </DialogHeader>

            <div className="flex items-center gap-3 pr-8">
              {photo
                ? <img src={photo} alt="" className="h-16 w-16 shrink-0 rounded-2xl object-cover" />
                : <span className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-white text-4xl dark:bg-gray-800" aria-hidden>{foodIcon(entry.dish, n)}</span>}
              <div className="min-w-0">
                <p className="text-lg font-semibold leading-snug">{cleanDishLabel(entry.dish)}</p>
                <p className="text-xs text-gray-500 dark:text-gray-400">{when(entry)}</p>
              </div>
            </div>

            <div className="rounded-2xl bg-white p-4 dark:bg-gray-800">
              <p className="flex items-baseline gap-1.5"><b className="text-3xl tabular-nums">{kcal.toLocaleString()}</b><span className="text-sm text-gray-500 dark:text-gray-400">kcal{intake?.calories ? ` · ${Math.round((kcal / intake.calories) * 100)}% of your day` : ""}</span></p>
              <div className="mt-3 space-y-2.5">
                {shown.map((m) => {
                  const v = Math.round((Number(n[m.key]) || 0) * 10) / 10;
                  const goal = Number(intake?.[m.key]) || 0;
                  return (
                    <div key={m.key}>
                      <div className="flex justify-between text-sm"><span>{m.label}</span><span className="text-gray-500 dark:text-gray-400"><b className="text-gray-900 dark:text-white">{v} {m.unit}</b>{goal ? ` · ${Math.round((v / goal) * 100)}% of goal` : ""}</span></div>
                      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-gray-200 dark:bg-gray-700"><div className={`h-full rounded-full ${m.bar}`} style={{ width: `${Math.min(100, (v / top) * 100)}%` }} /></div>
                    </div>
                  );
                })}
                {EXTRA_KEYS.map((k) => {
                  const g = extraOf(entry, k);
                  if (g === null) return null;
                  return <div key={k} className="flex justify-between text-sm"><span>{EXTRA_INFO[k].label} <span className="text-xs text-gray-500 dark:text-gray-400">est.</span></span><b className="tabular-nums">{g} {EXTRA_INFO[k].unit}</b></div>;
                })}
              </div>
            </div>

            {onEdit && <button type="button" onClick={() => onEdit(entry)} className="h-12 w-full rounded-2xl bg-blue-600 font-semibold text-white active:scale-[0.98]">Edit amount, meal or day</button>}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

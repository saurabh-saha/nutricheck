import { useMemo, useState } from "react";
import { ChevronDown } from "lucide-react";
import { MACROS, microTargets, macroTargets } from "../../utils/health/targets";
import { dayNutrients, sourcesToday } from "../../utils/health/nutrients";

const fmt = (n) => (Math.round(n * 10) / 10).toLocaleString();

/**
 * Macros (real numbers from the food log) and micros (targets, personalised by the report; intake only where a logged food has a number).
 * Sugar and the micros are "not tracked yet" for most foods: the app's food lookup does not return them. Nothing is estimated.
 */
export default function NutrientsCard({ entries, intake, person, markers }) {
  const [open, setOpen] = useState(false);
  const day = useMemo(() => dayNutrients(entries), [entries]);
  const { targets, fiberWhy } = useMemo(() => macroTargets(intake, markers), [intake, markers]);
  const micros = useMemo(() => microTargets(person, markers), [person, markers]);
  const sources = useMemo(() => sourcesToday(entries), [entries]);

  return (
    <section className="rounded-3xl bg-gray-50 p-4 dark:bg-gray-800/70" aria-label="Nutrients">
      <h2 className="font-semibold">Macros</h2>
      <div className="mt-2 space-y-2">
        {MACROS.map((m) => {
          const row = day.macros.find((r) => r.key === m.key);
          const goal = targets[m.key];
          return (
            <div key={m.key}>
              <div className="flex justify-between text-xs">
                <span>{m.label}{m.cap ? " (limit)" : ""}</span>
                <span className="text-gray-500 dark:text-gray-400">
                  {row.known ? `${fmt(row.value)} / ${fmt(goal)} g` : `Not tracked yet · ${m.cap ? "under" : "goal"} ${fmt(goal)} g`}
                </span>
              </div>
              <div className="mt-0.5 h-1.5 overflow-hidden rounded-full bg-gray-200 dark:bg-gray-700">
                {row.known && <div className={`h-full rounded-full ${m.bar}`} style={{ width: `${goal ? Math.min(100, (row.value / goal) * 100) : 0}%` }} />}
              </div>
              {m.key === "fiber" && fiberWhy && <p className="mt-0.5 text-[11px] text-gray-500 dark:text-gray-400">{fiberWhy}.</p>}
            </div>
          );
        })}
      </div>

      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="mt-3 flex min-h-10 w-full items-center justify-between text-left font-semibold">
        Vitamins and minerals <ChevronDown size={18} className={`transition ${open ? "rotate-180" : ""}`} aria-hidden />
      </button>
      {open && (
        <div className="space-y-2">
          <p className="text-xs text-gray-500 dark:text-gray-400">Daily food targets for an adult (general reference). We do not have vitamin and mineral amounts for your foods yet, so no totals are shown rather than guessed ones.</p>
          <ul className="space-y-1.5">
            {micros.map((m) => {
              const row = day.micros.find((r) => r.key === m.key);
              const src = sources[m.key];
              return (
                <li key={m.key} className="rounded-2xl bg-white p-2.5 text-sm dark:bg-gray-900/60">
                  <div className="flex justify-between gap-2">
                    <span className="font-medium">{m.label}</span>
                    <span className="text-xs text-gray-500 dark:text-gray-400">{m.cap ? "under" : "aim for"} {fmt(m.target)} {m.unit}</span>
                  </div>
                  <p className="text-xs text-gray-500 dark:text-gray-400">
                    {row.known ? `Logged: ${fmt(row.value)} ${m.unit} (from ${row.from} of ${row.of} foods)` : "Not tracked yet"}
                    {m.raisedBecause ? ` · ${m.raisedBecause}` : ""}
                  </p>
                  {src && <p className="text-xs text-emerald-700 dark:text-emerald-300">Good sources today: {src.slice(0, 3).join(", ")}</p>}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}

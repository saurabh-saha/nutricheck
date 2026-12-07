import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { microTargets } from "../../utils/health/targets";

const fmt = (n) => (Math.round(n * 10) / 10).toLocaleString();

/**
 * "Vitamins and minerals" inside the Daily targets card: the nine daily goals with their reasons (a goal raised by a low result says why), collapsed by default.
 * Each target appears here once. Amounts on the Nutrition page are estimated from your foods.
 */
export default function MicroTargets({ person, markers }) {
  const [open, setOpen] = useState(false);
  const micros = microTargets(person, markers);
  return (
    <div className="mt-4">
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex min-h-10 w-full items-center justify-between text-left text-sm font-semibold">
        Vitamins and minerals <ChevronDown size={16} className={`transition ${open ? "rotate-180" : ""}`} aria-hidden />
      </button>
      {open && (
        <div className="space-y-1.5">
          <p className="text-xs text-gray-500 dark:text-gray-400">Daily goals for an adult. Amounts are estimated from your foods.</p>
          <ul className="space-y-1.5">
            {micros.map((m) => (
              <li key={m.key} className="rounded-2xl bg-white p-2.5 text-sm dark:bg-gray-900/60">
                <div className="flex justify-between gap-2"><span className="font-medium">{m.label}</span><span className="text-xs tabular-nums text-gray-500 dark:text-gray-400">{m.cap ? "under" : "aim for"} {fmt(m.target)} {m.unit}</span></div>
                {m.raisedBecause && <p className="text-xs text-amber-700 dark:text-amber-300">{m.raisedBecause}</p>}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

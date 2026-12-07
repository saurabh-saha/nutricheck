import { EXTRA_KEYS, EXTRA_INFO, dayExtras, extraTargets, limitState, goalState } from "../utils/nutrientExtras";

// Same row shape as the macro bars: a label and numbers on one line, a thin bar under it.
const LEVEL = { ok: "bg-emerald-500", near: "bg-amber-400", over: "bg-rose-500", under: "bg-lime-500", met: "bg-emerald-500" };

/**
 * Sugar and saturated fat as LIMITS (the bar fills toward the limit, amber near it, red over it) and omega-3 as a GOAL.
 * Values are AI estimates and only count foods that have them: "partly tracked" when some of the day's foods do not, and
 * "not tracked yet" (no bar, no 0) when none do.
 */
export default function ExtraBars({ entries, calories, sex, markers, nameOf }) {
  const day = dayExtras(entries);
  const targets = extraTargets({ calories, sex, markers, nameOf });
  return (
    <>
      {EXTRA_KEYS.map((k) => {
        const info = EXTRA_INFO[k], ex = day[k], t = targets[k].amount;
        const st = info.kind === "limit" ? limitState(ex.value, t) : goalState(ex.value, t);
        const word = info.kind === "limit" ? "under" : "goal";
        return (
          <div key={k}>
            <div className="flex justify-between text-xs">
              <span>{info.label} <span className="text-gray-500 dark:text-gray-400">({info.kind})</span></span>
              <span className="text-gray-500 dark:text-gray-400">
                {ex.state === "none" ? `Not tracked yet · ${word} ${t} g` : `${ex.value} / ${word} ${t} g${ex.state === "partial" ? " · partly tracked" : ""} · est.`}
              </span>
            </div>
            <div className="mt-0.5 h-1.5 overflow-hidden rounded-full bg-gray-200 dark:bg-gray-700">
              {ex.state !== "none" && <div className={`h-full rounded-full ${LEVEL[st.level]} transition-all`} style={{ width: `${st.pct}%` }} />}
            </div>
            {k === "saturatedFat" && targets[k].reason.startsWith("Lowered") && <p className="mt-0.5 text-[11px] text-gray-500 dark:text-gray-400">{targets[k].reason.replace("Lowered to about 7% of calories because", "Lowered because")}.</p>}
          </div>
        );
      })}
    </>
  );
}

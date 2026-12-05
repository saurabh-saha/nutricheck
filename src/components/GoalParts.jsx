import { Target, Info, Armchair, Footprints, Bike, Dumbbell, Flame, Activity } from "lucide-react";
import { PACES } from "../utils/goals";

// Pieces the two goal pages (Profile and Profile > Nutrition) share.

export function Card({ title, Icon, right, children, id }) {
  return (
    <section id={id} className="rounded-3xl bg-gray-50 p-4 dark:bg-gray-800/70">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
          {Icon && <Icon size={16} />} {title}
        </h2>
        {right}
      </div>
      {children}
    </section>
  );
}

export function NumberTile({ label, unit, value, onChange, inputRef, hint, highlight }) {
  return (
    <label className={`block rounded-2xl bg-white p-3 dark:bg-gray-900 ${highlight ? "ring-2 ring-blue-500" : ""}`}>
      <span className="block text-xs text-gray-500 dark:text-gray-400">{label}</span>
      <span className="mt-0.5 flex items-baseline gap-1">
        <input ref={inputRef} type="number" inputMode="decimal" value={value} onChange={(e) => onChange(e.target.value)}
          className="w-full min-w-0 bg-transparent text-2xl font-bold text-gray-900 focus:outline-none dark:text-white" />
        <span className="text-sm text-gray-500">{unit}</span>
      </span>
      {hint && <span className="mt-0.5 block text-[11px] text-gray-500 dark:text-gray-400">{hint}</span>}
    </label>
  );
}

export function TargetSlider({ label, value, rawValue = value, unit, min, max, step = 1, onChange, sub, accent, dot }) {
  return (
    <div>
      <div className="flex items-baseline justify-between">
        <span className="flex items-center gap-2 font-medium">
          {dot && <span className={`h-2.5 w-2.5 rounded-full ${dot}`} />} {label}
        </span>
        <span className="text-lg font-bold">{value}{unit && <span className="text-sm font-medium text-gray-500"> {unit}</span>}</span>
      </div>
      <input type="range" min={min} max={max} step={step} value={rawValue} onChange={(e) => onChange(Number(e.target.value))}
        aria-label={label} className={`mt-1 h-2 w-full cursor-pointer ${accent}`} />
      {sub && <p className="text-xs text-gray-500 dark:text-gray-400">{sub}</p>}
    </div>
  );
}


const ACTIVITY = [
  { value: 1.2, label: "Desk", sub: "Mostly sitting", Icon: Armchair },
  { value: 1.375, label: "Light", sub: "Walks, 1–3 workouts", Icon: Footprints },
  { value: 1.55, label: "Active", sub: "3–5 workouts", Icon: Bike },
  { value: 1.725, label: "Very", sub: "6–7 workouts", Icon: Dumbbell },
  { value: 1.9, label: "Athlete", sub: "Training daily", Icon: Flame },
];

/** How active you are: it sets how many calories you burn, so it moves the daily calories. */
export function ActivityCard({ g }) {
  return (
    <Card title="How active are you?" Icon={Activity}>
      <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
        {ACTIVITY.map((a) => {
          const { value, label, sub, Icon } = a;
          const on = Number(g.activityLevel) === value;
          return (
            <button key={value} type="button" onClick={() => g.edit(g.setActivityLevel)(value)} aria-pressed={on}
              className={`flex w-24 shrink-0 flex-col items-center gap-1 rounded-2xl border p-2.5 text-center transition ${on
                ? "border-blue-600 bg-blue-50 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300"
                : "border-transparent bg-white text-gray-600 dark:bg-gray-900 dark:text-gray-300"}`}>
              <Icon size={20} />
              <span className="text-sm font-semibold">{label}</span>
              <span className="text-[10px] leading-tight text-gray-500 dark:text-gray-400">{sub}</span>
            </button>
          );
        })}
      </div>
    </Card>
  );
}

/** Goal weight and pace: they decide the daily calories, so they sit with the nutrition targets. */
export function GoalWeightCard({ g }) {
  const { plan, range, gw, flags } = g;
  const delta = Math.round((gw - g.profile.weight) * 10) / 10;
  return (
    <Card title="Goal weight" Icon={Target}>
      <div className="flex items-end justify-between">
        <div className="text-4xl font-bold">{gw}<span className="text-lg font-medium text-gray-500"> kg</span></div>
        <span className={`rounded-full px-3 py-1 text-sm font-semibold ${delta < 0 ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300"
          : delta > 0 ? "bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300" : "bg-gray-200 text-gray-700 dark:bg-gray-700 dark:text-gray-200"}`}>
          {delta === 0 ? "Stay here" : `${delta > 0 ? "+" : "−"}${Math.abs(delta)} kg`}
        </span>
      </div>
      <input type="range" min={range.min} max={range.max} step={0.5} value={gw}
        onChange={(e) => g.edit(g.setGoalWeight)(Number(e.target.value))} aria-label="Goal weight"
        className="mt-3 h-2 w-full cursor-pointer accent-blue-600" />
      <div className="flex justify-between text-xs text-gray-500"><span>{range.min} kg</span><span>now {g.profile.weight} kg</span><span>{range.max} kg</span></div>

      {plan.goal !== "maintain" && (
        <div className="mt-4 grid grid-cols-3 gap-1 rounded-xl bg-white p-1 dark:bg-gray-900" role="radiogroup" aria-label="Pace">
          {PACES.map((p) => (
            <button key={p.key} type="button" role="radio" aria-checked={g.pace === p.key} onClick={() => g.edit(g.setPace)(p.key)}
              className={`rounded-lg py-2 text-sm ${g.pace === p.key ? "bg-blue-600 font-semibold text-white" : "text-gray-600 dark:text-gray-300"}`}>
              {p.label}<span className="block text-[10px] opacity-80">{p.kgPerWeek} kg/week</span>
            </button>
          ))}
        </div>
      )}

      <p className="mt-3 rounded-2xl bg-white p-3 text-sm dark:bg-gray-900">
        {plan.goal === "maintain"
          ? <>Keep your weight with about <b>{plan.calories} kcal</b> a day.</>
          : <>About <b>{plan.weeks} weeks</b> at <b>{plan.calories} kcal</b> a day <span className="text-gray-500">(you burn ~{plan.maintenance})</span>.</>}
        {plan.floored && <span className="mt-1 block text-xs text-amber-700 dark:text-amber-400">We kept calories at a safe minimum, so this takes a little longer.</span>}
      </p>
      {flags.blocksLoss && (
        <p className="mt-2 flex gap-2 text-xs text-gray-600 dark:text-gray-300"><Info size={14} className="mt-0.5 shrink-0" />
          {flags.teen ? "Under 18, we don't set weight-loss targets. Your body is still growing." : "With a low BMI, we don't set weight-loss targets."}
        </p>
      )}
    </Card>
  );
}

/** The save bar, only when something changed. */
export function SaveBar({ show, saving, onSave, label }) {
  if (!show) return null;
  return (
    <div className="fixed inset-x-0 bottom-[calc(3.5rem+env(safe-area-inset-bottom))] md:bottom-0 z-30 border-t border-gray-200 bg-white/95 px-4 pb-4 pt-3 backdrop-blur dark:border-gray-800 dark:bg-gray-900/95">
      <button type="button" onClick={onSave} disabled={saving}
        className="mx-auto block w-full max-w-md rounded-2xl bg-blue-600 py-3.5 text-base font-semibold text-white active:scale-[0.98] disabled:opacity-60">
        {saving ? "Saving…" : label}
      </button>
    </div>
  );
}

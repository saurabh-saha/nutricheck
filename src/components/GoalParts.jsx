import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { UPDATE_WEIGHT_PATH } from "../routes";
import { Target, Scale, Info, ChevronDown, Armchair, Footprints, Bike, Dumbbell, Flame, Activity } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "./ui/dialog";
import { COPY } from "../utils/health/copy";
import NutrientBadge from "./health/NutrientBadge";
import { PACES } from "../utils/goals";
import { bodyFieldError } from "../utils/bodyRanges";
import { useDebouncedError } from "../hooks/useDebouncedError";
import { useWeightLock } from "../hooks/useWeightLock";
import { lockReason } from "../utils/weightLog";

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

export function NumberTile({ label, unit, value, onChange, onCommit, inputRef, hint, highlight, field, onEnter, changed, disabled = false, footer = null }) {
  // `onCommit`: the box is a draft; the value is only handed over when the person finishes (leaves the box or presses Enter), never per keystroke.
  const [draft, setDraft] = useState(String(value ?? ""));
  useEffect(() => { setDraft(String(value ?? "")); }, [value]);
  const shown = onCommit ? draft : value;
  // `field` (age, height, weight): out-of-range values and text a number box can't read get a message, like onboarding.
  const [bad, setBad] = useState(false);
  const { error, flush } = useDebouncedError(field ? bodyFieldError(field, shown, bad) : "", `${shown}|${bad}`); // F-757: after a pause in typing, or on blur
  const noteBad = (el) => setBad(el.value === "" && Boolean(el.validity?.badInput)); // "abc" or "e" in a number box reads as empty
  return (
    <label className={`block rounded-2xl bg-white p-3 dark:bg-gray-900 ${disabled ? "opacity-70" : ""} ${error ? "ring-2 ring-red-500" : changed ? "ring-2 ring-amber-400" : highlight ? "ring-2 ring-blue-500" : ""}`}>
      <span className="block text-xs text-gray-500 dark:text-gray-400">{label}</span>
      <span className="mt-0.5 flex items-baseline gap-1">
        <input ref={inputRef} type="number" inputMode="decimal" value={shown} onChange={(e) => { noteBad(e.target); if (onCommit) setDraft(e.target.value); else onChange(e.target.value); }}
          onKeyUp={(e) => noteBad(e.target)} onBlur={(e) => { noteBad(e.target); flush(); if (onCommit) onCommit(e.target.value); }}
          onKeyDown={(e) => { if (e.key === "Enter" && (onCommit || onEnter)) { e.preventDefault(); if (onCommit) onCommit(e.currentTarget.value); else onEnter(); } }}
          aria-invalid={Boolean(error)} disabled={disabled}
          className="w-full min-w-0 bg-transparent text-2xl font-bold text-gray-900 focus:outline-none dark:text-white" />
        <span className="text-sm text-gray-500">{unit}</span>
      </span>
      {error ? <span aria-live="polite" className="mt-0.5 block text-[11px] text-red-600 dark:text-red-400">{error}</span>
        : hint && <span className="mt-0.5 block text-[11px] text-gray-500 dark:text-gray-400">{hint}</span>}
      {footer}
    </label>
  );
}

/**
 * The one row every goal on the Goals page uses: label left, value right, a slider below, one muted hint line, and optionally an (i) that opens
 * the explanation and a "Reset to suggested" once the value was changed. `limit` adds a small "limit" tag. Daily targets, limits, vitamins
 * and minerals, Hydration all use it, so they look the same.
 */
export function GoalRow({ label, value, rawValue = value, unit, min, max, step = 1, onChange, sub, accent = "accent-rose-500", dot, limit = false, info, edited = false, onReset, resetLabel, readOnly = false, iconKey = null }) {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2">
        <span className="flex min-w-0 items-center gap-2 font-medium">
          {dot && <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${dot}`} />}
          {iconKey && <NutrientBadge k={iconKey} />}
          <span className="truncate">{label}</span>
          {limit && <span className="shrink-0 rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-900 dark:bg-amber-900/40 dark:text-amber-100">limit</span>}
          {info && <button type="button" onClick={() => setOpen(true)} aria-label={`${COPY.targets.info}: ${label}`} className="-my-2 grid h-9 w-9 shrink-0 place-items-center rounded-full text-gray-500 dark:text-gray-400"><Info size={15} aria-hidden /></button>}
        </span>
        <span className="shrink-0 text-lg font-bold tabular-nums">{value}{unit && <span className="text-sm font-medium text-gray-500"> {unit}</span>}</span>
      </div>
      {!readOnly && <input type="range" min={min} max={max} step={step} value={Math.min(max, Math.max(min, rawValue))} onChange={(e) => onChange(Number(e.target.value))}
        aria-label={label} className={`mt-1 h-2 w-full cursor-pointer ${accent}`} />}
      {(sub || edited) && (
        <div className="flex items-center justify-between gap-2">
          <p className="min-w-0 text-xs text-gray-500 dark:text-gray-400">{sub || "\u00a0"}</p>
          {edited && <button type="button" onClick={onReset} aria-label={resetLabel || `${COPY.targets.reset}: ${label}`} className="min-h-11 shrink-0 text-xs font-semibold text-blue-600 dark:text-blue-400">{COPY.targets.reset}</button>}
        </div>
      )}
      {open && <InfoSheet title={label} text={info} onClose={() => setOpen(false)} />}
    </div>
  );
}
export const TargetSlider = GoalRow; // the older name, same row

/** The (i) sheet: the plain-language explanation, the AI-estimate note and the not-medical-advice line. Long text lives here, not on the row. */
function InfoSheet({ title, text, onClose }) {
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent onOpenAutoFocus={(e) => e.preventDefault()}
        className="mobile-sheet flex max-h-[80dvh] w-full max-w-md grid-cols-[minmax(0,1fr)] flex-col gap-2 overflow-y-auto p-4 pb-[max(1rem,env(safe-area-inset-bottom))] top-auto bottom-0 translate-y-0 rounded-t-3xl border-0 bg-gray-50 dark:bg-gray-900 sm:top-[50%] sm:bottom-auto sm:translate-y-[-50%] sm:rounded-2xl sm:p-6">
        <DialogHeader><DialogTitle className="text-left text-lg">{title}</DialogTitle></DialogHeader>
        <p className="text-sm">{text}</p>
        <p className="text-xs text-gray-600 dark:text-gray-300">{COPY.estimate}</p>
        <p className="text-xs text-gray-600 dark:text-gray-300">{COPY.notMedicalAdvice}</p>
      </DialogContent>
    </Dialog>
  );
}

/**
 * A goal card that starts collapsed (always; nothing is remembered): one header row in the same style as the other cards, the number of items,
 * a small dot when something in it differs from the suggested value, and a chevron. Expanding shows its GoalRows.
 */
export function CollapsibleCard({ id, title, count, edited = false, children }) {
  const [open, setOpen] = useState(false);
  return (
    <section id={id} className="rounded-3xl bg-gray-50 p-4 dark:bg-gray-800/70">
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex min-h-8 w-full items-center justify-between gap-2 text-left">
        <h2 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
          {title} · {count} items
          {edited && <span className="h-2 w-2 rounded-full bg-blue-500" role="img" aria-label="edited" />}
        </h2>
        <ChevronDown size={16} className={`shrink-0 text-gray-400 transition ${open ? "rotate-180" : ""}`} aria-hidden />
      </button>
      {open && <div className="mt-3 space-y-4">{children}</div>}
    </section>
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
  const lock = useWeightLock();
  const delta = Math.round((gw - g.profile.weight) * 10) / 10;
  return (
    <Card id="weight" title="Goal weight" Icon={Target}>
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
      {lock.locked
        ? <p className="mt-2 text-xs text-gray-600 dark:text-gray-300" data-testid="weight-lock-reason"><span className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-gray-200 px-3 font-semibold text-gray-500 dark:bg-gray-700 dark:text-gray-400" aria-disabled="true"><Scale size={14} aria-hidden /> Update weight</span> {lockReason(lock)}</p>
        : <Link to={UPDATE_WEIGHT_PATH} className="mt-2 inline-flex min-h-11 items-center gap-1.5 rounded-full bg-white px-3 text-xs font-semibold text-blue-700 active:scale-95 dark:bg-gray-900 dark:text-blue-300"><Scale size={14} aria-hidden /> Update weight</Link>}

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

      {g.goalReached && (
        <div role="status" className="mt-3 rounded-2xl bg-emerald-50 p-3 text-sm text-emerald-900 dark:bg-emerald-900/20 dark:text-emerald-100">
          You reached your goal weight. We kept your goal and set your calories to maintenance, not a surplus. Switch to maintain?
          <button type="button" onClick={g.switchToMaintain} className="mt-2 block min-h-11 rounded-full bg-emerald-600 px-4 text-sm font-semibold text-white active:scale-95">Switch to maintain</button>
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
    <div className="fixed inset-x-0 bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-30 border-t border-gray-200 bg-white/95 px-4 pb-4 pt-3 backdrop-blur dark:border-gray-800 dark:bg-gray-900/95">
      <button type="button" onClick={onSave} disabled={saving}
        className="mx-auto block w-full max-w-md rounded-2xl bg-blue-600 py-3.5 text-base font-semibold text-white active:scale-[0.98] disabled:opacity-60">
        {saving ? "Saving…" : label}
      </button>
    </div>
  );
}

import { useState } from "react";
import { Info, ChevronDown } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "../ui/dialog";
import { NUTRIENT_LIMITS } from "../../utils/health/targetOverrides";
import { extraTargets } from "../../utils/nutrientExtras";
import { microTargets } from "../../utils/health/targets";
import { inSentence } from "../../utils/health/markers";
import { COPY } from "../../utils/health/copy";

const fmt = (n) => (Math.round(n * 100) / 100).toLocaleString();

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
 * One editable target: name and (i), the value on the right, a slider inside the nutrient's own limits, one muted hint line at most, and
 * "Reset to suggested" once the person has changed it. `value` is what Nutrition uses; `suggested` is the report-adjusted number.
 */
export function NutrientRow({ id, label, kind, unit, value, suggested, edited, hint, info, onChange, onReset }) {
  const [open, setOpen] = useState(false);
  const lim = NUTRIENT_LIMITS[id];
  return (
    <div className="rounded-2xl bg-white p-2.5 dark:bg-gray-900/60">
      <div className="flex items-center justify-between gap-2 text-sm">
        <span className="flex min-w-0 items-center gap-1 font-medium">
          <span className="truncate">{label}{kind === "limit" ? " limit" : ""}</span>
          <button type="button" onClick={() => setOpen(true)} aria-label={`${COPY.targets.info}: ${label}`} className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-gray-500 dark:text-gray-400"><Info size={15} aria-hidden /></button>
        </span>
        <span className="shrink-0 font-semibold tabular-nums">{kind === "limit" ? "under " : ""}{fmt(value)} <span className="text-xs font-normal text-gray-500 dark:text-gray-400">{unit}</span></span>
      </div>
      <input type="range" min={lim.min} max={lim.max} step={lim.step} value={Math.min(lim.max, Math.max(lim.min, value))} onChange={(e) => onChange(Number(e.target.value))}
        aria-label={`${label} ${kind === "limit" ? "limit" : "goal"}`} className="h-2 w-full cursor-pointer accent-rose-500" />
      <div className="flex items-center justify-between gap-2">
        <p className="min-w-0 truncate text-xs text-gray-500 dark:text-gray-400">{hint || " "}</p>
        {edited && <button type="button" onClick={onReset} className="min-h-9 shrink-0 text-xs font-semibold text-blue-600 dark:text-blue-400" aria-label={`${COPY.targets.reset}: ${label}, ${COPY.targets.suggested(fmt(suggested), unit)}`}>{COPY.targets.reset}</button>}
      </div>
      {open && <InfoSheet title={label} text={info} onClose={() => setOpen(false)} />}
    </div>
  );
}

const EXTRA_ROWS = [["saturatedFat", "Saturated fat", "limit", "g"], ["sugar", "Sugar", "limit", "g"], ["omega3", "Omega-3", "goal", "g"]];

/** "Limits and goals": saturated fat, sugar and omega-3, each editable, with one shared note. `g` is useGoals(); edits save with its Save bar. */
export function ExtraTargets({ g, person, markers, calories }) {
  const t = extraTargets({ calories, sex: person?.sex, markers, nameOf: (m) => inSentence(m.name), overrides: g.nutrients });
  return (
    <div className="mt-4 space-y-1.5" aria-label="Limits and goals (estimates)">
      <p className="text-xs font-medium uppercase tracking-wide text-gray-500 dark:text-gray-400">{COPY.targets.heading}</p>
      <p className="text-xs text-gray-500 dark:text-gray-400">{COPY.targets.sharedNote}</p>
      {EXTRA_ROWS.map(([k, label, kind, unit]) => (
        <NutrientRow key={k} id={k} label={label} kind={kind} unit={unit} value={t[k].amount} suggested={t[k].suggested} edited={t[k].edited}
          hint={t[k].lowered ? COPY.targets.lowered : ""} info={t[k].reason} onChange={(v) => g.tuneNutrient(k, v)} onReset={() => g.resetNutrient(k)} />
      ))}
    </div>
  );
}

/** "Vitamins and minerals": the nine daily targets, collapsed by default, each editable like the rows above. */
export function MicroTargets({ g, person, markers }) {
  const [open, setOpen] = useState(false);
  const micros = microTargets(person, markers, g.nutrients);
  return (
    <div className="mt-4">
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex min-h-10 w-full items-center justify-between text-left text-sm font-semibold">
        {COPY.targets.vitaminsHeading} <ChevronDown size={16} className={`transition ${open ? "rotate-180" : ""}`} aria-hidden />
      </button>
      {open && (
        <div className="space-y-1.5">
          {micros.map((m) => (
            <NutrientRow key={m.key} id={m.key} label={m.label} kind={m.cap ? "limit" : "goal"} unit={m.unit} value={m.target} suggested={m.suggested} edited={m.edited}
              hint={m.raisedBecause ? COPY.targets.raised : ""} info={m.raisedBecause || COPY.reason.micro()} onChange={(v) => g.tuneNutrient(m.key, v)} onReset={() => g.resetNutrient(m.key)} />
          ))}
        </div>
      )}
    </div>
  );
}

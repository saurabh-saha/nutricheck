import { CollapsibleCard, GoalRow } from "../GoalParts";
import { NUTRIENT_LIMITS } from "../../utils/health/targetOverrides";
import { extraTargets } from "../../utils/nutrientExtras";
import { microTargets } from "../../utils/health/targets";
import { inSentence } from "../../utils/health/markers";
import { COPY } from "../../utils/health/copy";

const fmt = (n) => (Math.round(n * 100) / 100).toLocaleString();
const ACCENT = { limit: "accent-amber-500", goal: "accent-emerald-500" };

/** A nutrient target as the page's one GoalRow, with its own slider limits, an (i), and "Reset to suggested" once changed. */
function Row({ id, label, kind, unit, value, suggested, edited, hint, info, g }) {
  const lim = NUTRIENT_LIMITS[id];
  return (
    <GoalRow iconKey={id} label={label} limit={kind === "limit"} value={fmt(value)} rawValue={value} unit={unit} min={lim.min} max={lim.max} step={lim.step}
      accent={ACCENT[kind]} sub={hint} info={info} edited={edited} onChange={(v) => g.tuneNutrient(id, v)} onReset={() => g.resetNutrient(id)}
      resetLabel={`${COPY.targets.reset}: ${label}, ${COPY.targets.suggested(fmt(suggested), unit)}`} />
  );
}

const EXTRA_ROWS = [["saturatedFat", "Saturated fat", "limit"], ["sugar", "Sugar", "limit"], ["omega3", "Omega-3", "goal"]];

/** "Limits and goals": saturated fat, sugar and omega-3 as a collapsed card (3 items), one shared note inside. */
export function ExtraTargets({ g, person, markers, calories }) {
  const t = extraTargets({ calories, sex: person?.sex, markers, nameOf: (m) => inSentence(m.name), overrides: g.nutrients });
  return (
    <CollapsibleCard id="limits" title={COPY.targets.heading} count={EXTRA_ROWS.length} edited={EXTRA_ROWS.some(([k]) => t[k].edited)}>
      <p className="text-xs text-gray-500 dark:text-gray-400">{COPY.targets.sharedNote}</p>
      {EXTRA_ROWS.map(([k, label, kind]) => (
        <Row key={k} id={k} label={label} kind={kind} unit="g" value={t[k].amount} suggested={t[k].suggested} edited={t[k].edited}
          hint={t[k].lowered ? COPY.targets.lowered : ""} info={t[k].reason} g={g} />
      ))}
    </CollapsibleCard>
  );
}

/** "Vitamins and minerals": the nine daily targets as a collapsed card (9 items), each the same row. */
export function MicroTargets({ g, person, markers }) {
  const micros = microTargets(person, markers, g.nutrients);
  return (
    <CollapsibleCard id="vitamins" title={COPY.targets.vitaminsHeading} count={micros.length} edited={micros.some((m) => m.edited)}>
      {micros.map((m) => (
        <Row key={m.key} id={m.key} label={m.label} kind={m.cap ? "limit" : "goal"} unit={m.unit} value={m.target} suggested={m.suggested} edited={m.edited}
          hint={m.raisedBecause ? COPY.targets.raised : ""} info={m.raisedBecause || COPY.reason.micro()} g={g} />
      ))}
    </CollapsibleCard>
  );
}

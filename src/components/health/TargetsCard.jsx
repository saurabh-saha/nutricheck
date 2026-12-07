import { useState } from "react";
import { Link } from "react-router-dom";
import { HeartPulse, ChevronDown } from "lucide-react";
import { Card } from "../GoalParts";
import { HEALTH_PATH } from "../../utils/health/routes";
import { microTargets, effectiveIntake } from "../../utils/health/targets";
import { CardSkeleton } from "../skeletons";
import { Skeleton } from "../ui/skeleton";

const fmt = (n) => (Math.round(n * 10) / 10).toLocaleString();

/**
 * "From your lab report", on the Goals page below the daily targets: the fibre goal that is actually used (with the reason),
 * the sugar limit, and the vitamin and mineral targets. Intake for vitamins and minerals is not tracked for foods yet, so only targets are shown.
 */
export default function TargetsCard({ health, intake }) {
  const [open, setOpen] = useState(false);
  if (!health.loaded) return <CardSkeleton label="Loading lab report targets"><div className="flex h-10 items-center justify-between"><Skeleton className="h-3 w-32" /><Skeleton className="h-3 w-16" /></div></CardSkeleton>;
  if (health.failed) return null;
  if (!health.signedIn || !health.consented || health.reports.length === 0) {
    return (
      <Link to={HEALTH_PATH} className="flex min-h-11 items-center gap-3 rounded-3xl bg-gray-50 p-4 dark:bg-gray-800/70">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-rose-500 text-white"><HeartPulse size={20} /></span>
        <span className="min-w-0 flex-1"><span className="block font-semibold">Personalise with a lab report</span><span className="block text-xs text-gray-500 dark:text-gray-400">Targets can follow your results</span></span>
      </Link>
    );
  }
  const eff = effectiveIntake(intake, health.markers);
  const micros = microTargets(health.person, health.markers);
  const sugarLimit = Math.round(((intake?.calories || 2000) * 0.1) / 4);
  return (
    <Card id="lab-targets" title="From your lab report" Icon={HeartPulse}>
      <ul className="space-y-1.5 text-sm">
        <li className="rounded-2xl bg-white p-2.5 dark:bg-gray-900/60">
          <div className="flex justify-between gap-2"><span className="font-medium">Fibre</span><span className="font-semibold">{fmt(eff.intake.fiber)} g</span></div>
          <p className="text-xs text-gray-500 dark:text-gray-400">{eff.fiberRaise ? `${eff.fiberWhy}: your goal of ${fmt(eff.fiberBase)} g plus ${eff.fiberRaise} g. This is the fibre target used on Nutrition.` : "Your own goal, set above. Nothing in your report changes it."}</p>
        </li>
        <li className="rounded-2xl bg-white p-2.5 dark:bg-gray-900/60">
          <div className="flex justify-between gap-2"><span className="font-medium">Sugar (limit)</span><span className="font-semibold">under {sugarLimit} g</span></div>
          <p className="text-xs text-gray-500 dark:text-gray-400">About 10% of your calories.</p>
        </li>
      </ul>
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="mt-2 flex min-h-10 w-full items-center justify-between text-left text-sm font-semibold">
        Vitamins and minerals <ChevronDown size={16} className={`transition ${open ? "rotate-180" : ""}`} aria-hidden />
      </button>
      {open && (
        <div className="space-y-1.5">
          <p className="text-xs text-gray-500 dark:text-gray-400">Daily food targets for an adult (general reference). We don't track vitamin and mineral amounts in your foods yet, so only the targets are shown.</p>
          <ul className="space-y-1.5">
            {micros.map((m) => (
              <li key={m.key} className="rounded-2xl bg-white p-2.5 text-sm dark:bg-gray-900/60">
                <div className="flex justify-between gap-2"><span className="font-medium">{m.label}</span><span className="text-xs text-gray-500 dark:text-gray-400">{m.cap ? "under" : "aim for"} {fmt(m.target)} {m.unit}</span></div>
                {m.raisedBecause && <p className="text-xs text-amber-700 dark:text-amber-300">{m.raisedBecause}.</p>}
              </li>
            ))}
          </ul>
        </div>
      )}
      <p className="mt-2 text-[11px] text-gray-500 dark:text-gray-400">General wellness information, not medical advice. Talk to your doctor.</p>
    </Card>
  );
}

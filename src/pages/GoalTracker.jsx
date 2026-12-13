import { useEffect, useState } from "react";
import { ChevronRight } from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import Layout from "../components/Layout";
import { GoalCard, SetGoalsCard } from "../components/GoalTrackerView";
import GoalHero from "../components/GoalHero";
import { Skeleton, SkeletonRegion } from "../components/ui/skeleton";
import { useGoalTracker, readSeen, writeSeen, takeDoses } from "../hooks/useGoalTracker";
import { groupGoalsForPage, unsnoozeGoal, chipMini, STATE_LABEL } from "../utils/goalTracker";
import { GROUP_LOOK, STATE_DOT, areaLook } from "../utils/goalLook";
import { requestOnboarding } from "../utils/firstRun";
import { ROUTES } from "../routes";
import { readGroupChoices, writeGroupChoices, isGroupOpen, groupOfGoal } from "../utils/goalGroupOpen";

/**
 * A group card (F-728, redone in F-734): left accent bar, a state icon in a tinted circle, the heading (no count, F-724) and a chevron. The heading is the
 * toggle. While closed, a wrapping row of goal chips (area icon, name, tiny value, state dot) shows what is inside; a chip opens the group at that goal.
 * Cards render only when open.
 */
function GoalGroup({ group, open, onToggle, onChip, children }) {
  const listId = `goals-list-${group.key}`;
  const look = GROUP_LOOK[group.key];
  const Icon = look.icon;
  return (
    <section aria-labelledby={`goals-${group.key}`} data-testid="goal-group" data-group={group.key} className="relative overflow-hidden rounded-2xl bg-gray-50 dark:bg-gray-800/70">
      <span className={`absolute inset-y-0 left-0 w-1 ${look.bar}`} aria-hidden data-testid="group-accent" />
      <h2 id={`goals-${group.key}`} className="m-0">
        <button type="button" onClick={onToggle} aria-expanded={open} aria-controls={listId}
          className="flex min-h-11 w-full items-center gap-3 py-2 pl-4 pr-3 text-left active:bg-gray-100 dark:active:bg-gray-800">
          <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-full ${look.tint}`} aria-hidden data-testid="group-icon"><Icon size={18} /></span>
          <span className="min-w-0 flex-1 text-[15px] font-bold">{group.label}</span>
          <ChevronRight size={18} aria-hidden className={`shrink-0 text-gray-400 transition-transform duration-200 motion-reduce:transition-none ${open ? "rotate-90" : ""}`} />
        </button>
      </h2>
      {!open && (
        <ul className="flex flex-wrap gap-x-1.5 gap-y-3 pb-4 pl-4 pr-3" aria-label={`${group.label}: goals`} data-testid="group-chips">
          {group.rows.map(({ goal }) => <li key={goal.id}><GoalChip goal={goal} onOpen={() => onChip(goal.id)} /></li>)}
        </ul>
      )}
      <div id={listId}>{open && <ul className="animate-in fade-in-0 slide-in-from-top-1 space-y-2.5 px-3 pb-3 duration-200 motion-reduce:animate-none" data-testid="group-cards">{children}</ul>}</div>
    </section>
  );
}

/** One goal as a chip: its area icon, name, a tiny value ("1/7") and a dot in its state colour. The tap area is 44 px tall. */
function GoalChip({ goal, onOpen }) {
  const { icon: Icon, tone } = areaLook(goal.area);
  const mini = chipMini(goal);
  return (
    <button type="button" onClick={onOpen} data-testid="goal-chip" aria-label={`${goal.label}, ${STATE_LABEL[goal.state]}${mini ? `, ${mini}` : ""}. Open`}
      className="relative inline-flex min-h-8 items-center gap-1.5 rounded-full bg-white px-3 text-xs font-semibold shadow-sm ring-1 ring-black/5 after:absolute after:-inset-y-1.5 after:inset-x-0 active:scale-95 dark:bg-gray-900 dark:ring-white/10">
      <Icon size={14} aria-hidden className={`shrink-0 ${tone}`} />
      <span>{goal.label}</span>
      {mini && <span className="font-medium tabular-nums text-gray-500 dark:text-gray-400">{mini}</span>}
      <span className={`h-2 w-2 shrink-0 rounded-full ${STATE_DOT[goal.state] || "bg-gray-400"}`} aria-hidden />
    </button>
  );
}

/** Every goal at once, grouped by status. Home shows them one at a time; here nothing is hidden, and a snoozed goal can go back on Home. */
export default function GoalTracker() {
  const { loading, tracker, profile, unset, sup } = useGoalTracker();
  const [seen, setSeen] = useState(() => readSeen());
  const [choices, setChoices] = useState(() => readGroupChoices()); // explicit choices only: unset means collapsed
  const location = useLocation()
  const { goals, summary } = tracker;
  const groups = groupGoalsForPage(goals, seen, Date.now());
  // Arriving at a goal (#calories, or ?goal=calories) opens the group that holds it, without changing what the person chose, and scrolls to it.
  const [jump, setJump] = useState(null); // { id, n }: a chip was tapped, same as arriving at that goal
  const target = jump?.id || decodeURIComponent(location.hash.replace(/^#/, "")) || new URLSearchParams(location.search).get("goal");
  const forced = groupOfGoal(groups, target);
  const [forcedOff, setForcedOff] = useState(null); // the person closed the forced group by hand
  useEffect(() => { setForcedOff(null); }, [target, jump?.n]);
  useEffect(() => {
    if (loading || !forced) return;
    const id = requestAnimationFrame(() => {
      const card = document.querySelector(`[data-goal="${target}"]`);
      card?.scrollIntoView({ block: "center" });
      if (jump) card?.querySelector('[data-testid="goal-text"]')?.focus({ preventScroll: true }); // a chip tap also puts focus on that goal
    });
    return () => cancelAnimationFrame(id);
  }, [loading, forced, target, jump]);
  const toggle = (group) => {
    const isOpen = forced === group.key && forcedOff !== group.key ? true : isGroupOpen(choices, group.key);
    if (forced === group.key) setForcedOff(isOpen ? group.key : null);
    setChoices((c) => writeGroupChoices({ ...c, [group.key]: !isOpen }));
  };
  const unsnooze = (g) => { const next = unsnoozeGoal(seen, g); setSeen(next); writeSeen(next); };

  return (
    <Layout>
      <div className="space-y-3 pb-24">
        <div>
          <h1 className="text-2xl font-bold">Goal tracker</h1>
        </div>
        {!loading && !unset && goals.length > 0 && <GoalHero summary={summary} />}
        {loading ? (
          <SkeletonRegion label="Loading your goals" className="space-y-3">
            {[0, 1, 2].map((i) => <div key={i} className="rounded-2xl bg-gray-50 p-3.5 dark:bg-gray-800/70"><Skeleton className="h-3 w-16" /><Skeleton className="mt-2.5 h-4 w-11/12" /><Skeleton className="mt-4 h-[38px] w-full" /></div>)}
          </SkeletonRegion>
        ) : unset ? <SetGoalsCard onStart={requestOnboarding} />
          : !goals.length ? <SetGoalsCard to={profile?.weight ? ROUTES.nutritionGoals : ROUTES.profile} />
          : groups.map((group) => (
            <GoalGroup key={group.key} group={group} open={(forced === group.key && forcedOff !== group.key) || isGroupOpen(choices, group.key)} onToggle={() => toggle(group)} onChip={(id) => setJump((j) => ({ id, n: (j?.n || 0) + 1 }))}>
              {group.rows.map(({ goal, snoozedUntil, fresh }, i) => (
                <li key={goal.id}><GoalCard list goal={goal} index={i} total={group.rows.length} isNew={fresh} snoozedUntil={snoozedUntil} onUnsnooze={unsnooze} onTake={(g) => takeDoses(sup, g)} /></li>
              ))}
            </GoalGroup>
          ))}
      </div>
    </Layout>
  );
}

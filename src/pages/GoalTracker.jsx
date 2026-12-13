import { useEffect, useState } from "react";
import { ChevronDown } from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import Layout from "../components/Layout";
import { GoalCard, SetGoalsCard } from "../components/GoalTrackerView";
import GoalStatesSheet from "../components/GoalStatesSheet";
import { Skeleton, SkeletonRegion } from "../components/ui/skeleton";
import { useGoalTracker, readSeen, writeSeen, takeDoses } from "../hooks/useGoalTracker";
import { groupGoalsForPage, unsnoozeGoal } from "../utils/goalTracker";
import { requestOnboarding } from "../utils/firstRun";
import { ROUTES } from "../routes";
import { readGroupChoices, writeGroupChoices, isGroupOpen, groupSummary, groupOfGoal } from "../utils/goalGroupOpen";

/** A collapsible group (F-728): the heading is the toggle, with the goal names under it while it is closed. Cards render only when open. */
function GoalGroup({ group, open, onToggle, children }) {
  const listId = `goals-list-${group.key}`;
  return (
    <section aria-labelledby={`goals-${group.key}`} data-testid="goal-group" data-group={group.key}>
      <h2 id={`goals-${group.key}`} className="m-0 text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
        <button type="button" onClick={onToggle} aria-expanded={open} aria-controls={listId}
          className="flex min-h-11 w-full items-center gap-2 rounded-xl text-left uppercase active:bg-gray-100 dark:active:bg-gray-800">
          <ChevronDown size={16} aria-hidden className={`shrink-0 transition-transform motion-reduce:transition-none ${open ? "" : "-rotate-90"}`} />
          {group.label}
        </button>
      </h2>
      {!open && <p className="-mt-1 truncate pl-6 text-xs text-gray-500 dark:text-gray-400" data-testid="group-summary">{groupSummary(group.rows)}</p>}
      <div id={listId}>{open && <ul className="mt-1 space-y-2.5">{children}</ul>}</div>
    </section>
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
  const target = decodeURIComponent(location.hash.replace(/^#/, "")) || new URLSearchParams(location.search).get("goal");
  const forced = groupOfGoal(groups, target);
  const [forcedOff, setForcedOff] = useState(null); // the person closed the forced group by hand
  useEffect(() => { setForcedOff(null); }, [target]);
  useEffect(() => {
    if (loading || !forced) return;
    const id = requestAnimationFrame(() => document.querySelector(`[data-goal="${target}"]`)?.scrollIntoView({ block: "center" }));
    return () => cancelAnimationFrame(id);
  }, [loading, forced, target]);
  const toggle = (group) => {
    const isOpen = forced === group.key && forcedOff !== group.key ? true : isGroupOpen(choices, group.key);
    if (forced === group.key) setForcedOff(isOpen ? group.key : null);
    setChoices((c) => writeGroupChoices({ ...c, [group.key]: !isOpen }));
  };
  const unsnooze = (g) => { const next = unsnoozeGoal(seen, g); setSeen(next); writeSeen(next); };

  return (
    <Layout>
      <div className="space-y-4 pb-24">
        <div>
          <h1 className="text-2xl font-bold">Goal tracker</h1>
          {!loading && goals.length > 0 && <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">{summary.headline}{summary.counts.almost ? `, ${summary.counts.almost} almost` : ""}. {summary.sub}</p>}
          {!loading && goals.length > 0 && <GoalStatesSheet />}
        </div>
        {loading ? (
          <SkeletonRegion label="Loading your goals" className="space-y-3">
            {[0, 1, 2].map((i) => <div key={i} className="rounded-2xl bg-gray-50 p-3.5 dark:bg-gray-800/70"><Skeleton className="h-3 w-16" /><Skeleton className="mt-2.5 h-4 w-11/12" /><Skeleton className="mt-4 h-[38px] w-full" /></div>)}
          </SkeletonRegion>
        ) : unset ? <SetGoalsCard onStart={requestOnboarding} />
          : !goals.length ? <SetGoalsCard to={profile?.weight ? ROUTES.nutritionGoals : ROUTES.profile} />
          : groups.map((group) => (
            <GoalGroup key={group.key} group={group} open={(forced === group.key && forcedOff !== group.key) || isGroupOpen(choices, group.key)} onToggle={() => toggle(group)}>
              {group.rows.map(({ goal, snoozedUntil, fresh }, i) => (
                <li key={goal.id}><GoalCard list goal={goal} index={i} total={group.rows.length} isNew={fresh} snoozedUntil={snoozedUntil} onUnsnooze={unsnooze} onTake={(g) => takeDoses(sup, g)} /></li>
              ))}
            </GoalGroup>
          ))}
      </div>
    </Layout>
  );
}

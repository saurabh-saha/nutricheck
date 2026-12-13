import { useState } from "react";
import { Link } from "react-router-dom";
import { ChevronLeft } from "lucide-react";
import Layout from "../components/Layout";
import { GoalCard, SetGoalsCard } from "../components/GoalTrackerView";
import { Skeleton, SkeletonRegion } from "../components/ui/skeleton";
import { useGoalTracker, readSeen, writeSeen, takeDoses } from "../hooks/useGoalTracker";
import { groupGoalsForPage, unsnoozeGoal } from "../utils/goalTracker";
import { requestOnboarding } from "../utils/firstRun";
import { ROUTES } from "../routes";

/** Every goal at once, grouped by status. Home shows them one at a time; here nothing is hidden, and a snoozed goal can go back on Home. */
export default function GoalTracker() {
  const { loading, tracker, profile, unset, sup } = useGoalTracker();
  const [seen, setSeen] = useState(() => readSeen());
  const { goals, summary } = tracker;
  const groups = groupGoalsForPage(goals, seen, Date.now());
  const unsnooze = (g) => { const next = unsnoozeGoal(seen, g); setSeen(next); writeSeen(next); };

  return (
    <Layout>
      <div className="space-y-4 pb-24">
        <div>
          <Link to={ROUTES.home} className="mb-1 flex min-h-11 items-center gap-1 text-sm font-medium text-blue-600 dark:text-blue-400"><ChevronLeft size={16} /> Home</Link>
          <h1 className="text-2xl font-bold">Goal tracker</h1>
          {!loading && goals.length > 0 && <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">{summary.headline}. {summary.sub}</p>}
        </div>
        {loading ? (
          <SkeletonRegion label="Loading your goals" className="space-y-3">
            {[0, 1, 2].map((i) => <div key={i} className="rounded-2xl bg-gray-50 p-3.5 dark:bg-gray-800/70"><Skeleton className="h-3 w-16" /><Skeleton className="mt-2.5 h-4 w-11/12" /><Skeleton className="mt-4 h-[38px] w-full" /></div>)}
          </SkeletonRegion>
        ) : unset ? <SetGoalsCard onStart={requestOnboarding} />
          : !goals.length ? <SetGoalsCard to={profile?.weight ? ROUTES.nutritionGoals : ROUTES.profile} />
          : groups.map((group) => (
            <section key={group.key} aria-labelledby={`goals-${group.key}`} className="space-y-2">
              <h2 id={`goals-${group.key}`} className="text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">{group.label} · {group.rows.length}</h2>
              <ul className="space-y-2.5">
                {group.rows.map(({ goal, snoozedUntil }, i) => (
                  <li key={goal.id}><GoalCard list goal={goal} index={i} total={group.rows.length} isNew={group.key === "new"} snoozedUntil={snoozedUntil} onUnsnooze={unsnooze} onTake={(g) => takeDoses(sup, g)} /></li>
                ))}
              </ul>
            </section>
          ))}
      </div>
    </Layout>
  );
}

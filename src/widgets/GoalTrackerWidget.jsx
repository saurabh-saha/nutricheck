import { GoalTrackerSkeleton, SetGoalsCard } from "../components/GoalTrackerView";
import GoalHero from "../components/GoalHero";
import { useGoalTracker } from "../hooks/useGoalTracker";
import { requestOnboarding } from "../utils/firstRun";
import { ROUTES } from "../routes";

/** The "Goal tracker" heading Home shows above the widget. */
const Head = () => (
  <div className="flex min-h-11 items-center">
    <h2 id="home-goals" className="text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">Goal tracker</h2>
  </div>
);

/**
 * Goal tracker on Home (F-738, CTO decision after release): only the summary ring (the same card the Goals page opens with); the whole card is one
 * link to the Goals page (/goals), where every goal is. No carousel, no hiding, no "new" badge.
 */
export default function GoalTrackerWidget() {
  const { loading, tracker, profile, unset } = useGoalTracker();
  if (loading) return <><Head /><GoalTrackerSkeleton /></>;
  if (unset) return <><Head /><SetGoalsCard onStart={requestOnboarding} /></>; // not onboarded: the welcome sets real goals
  if (!tracker.goals.length) return <><Head /><SetGoalsCard to={profile?.weight ? ROUTES.nutritionGoals : ROUTES.profile} /></>;
  return <><Head /><GoalHero summary={tracker.summary} goals={tracker.goals} to={ROUTES.goals} /></>;
}

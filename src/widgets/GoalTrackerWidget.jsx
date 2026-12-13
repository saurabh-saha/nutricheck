import { useState } from "react";
import { Info, Stethoscope } from "lucide-react";
import AdviceSheet from "../components/AdviceSheet";
import GoalScoreSheet from "../components/GoalScoreSheet";
import { GoalTrackerSkeleton, SetGoalsCard } from "../components/GoalTrackerView";
import GoalHero from "../components/GoalHero";
import { useGoalTracker } from "../hooks/useGoalTracker";
import { requestOnboarding } from "../utils/firstRun";
import { ROUTES } from "../routes";

/** The "Goal tracker" heading Home shows above the widget (F-748): a plain row, the heading text (not a link) and, right after it, the info button that opens the score breakdown. */
export const Head = ({ goals }) => {
  const [why, setWhy] = useState(false);
  const [advice, setAdvice] = useState(false);
  return (
    <div className="flex min-h-11 items-center gap-2">
      <h2 id="home-goals" className="text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">Goal tracker</h2>
      {goals?.length > 0 && (
        <button type="button" onClick={() => setWhy(true)} aria-label="How this score is worked out" title="How this score is worked out" data-testid="score-info" className="-ml-1 grid h-11 w-11 shrink-0 place-items-center rounded-full text-blue-600 active:scale-90 motion-reduce:active:scale-100 dark:text-blue-300"><Info size={19} aria-hidden /></button>
      )}
      {goals?.length > 0 && (
        <button type="button" onClick={() => setAdvice(true)} aria-label="This week's advice" title="This week's advice" data-testid="advice-button" className="-ml-3 grid h-11 w-11 shrink-0 place-items-center rounded-full text-blue-600 active:scale-90 dark:text-blue-400"><Stethoscope size={18} aria-hidden /></button>
      )}
      {advice && <AdviceSheet goals={goals} onClose={() => setAdvice(false)} />}
      {why && <GoalScoreSheet goals={goals} onClose={() => setWhy(false)} />}
    </div>
  );
};

/**
 * Goal tracker on Home (F-738, CTO decision after release): only the summary ring (the same card the Goals page opens with); the whole card is one
 * link to the Goals page (/goals), where every goal is. No carousel, no hiding, no "new" badge.
 */
export default function GoalTrackerWidget() {
  const { loading, tracker, profile, unset } = useGoalTracker();
  if (loading) return <><Head /><GoalTrackerSkeleton /></>;
  if (unset) return <><Head /><SetGoalsCard onStart={requestOnboarding} /></>; // not onboarded: the welcome sets real goals
  if (!tracker.goals.length) return <><Head /><SetGoalsCard to={profile?.weight ? ROUTES.nutritionGoals : ROUTES.profile} /></>;
  return <><Head goals={tracker.goals} /><GoalHero summary={tracker.summary} goals={tracker.goals} to={ROUTES.goals} /></>;
}

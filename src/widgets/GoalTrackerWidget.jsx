import { useState } from "react";
import { GoalTrackerView, GoalTrackerSkeleton, SetGoalsCard, GoalHead } from "../components/GoalTrackerView";
import { useGoalTracker, readSeen, writeSeen } from "../hooks/useGoalTracker";
import { planDeck, nextCheck, markSeen, snoozeGoal } from "../utils/goalTracker";
import { requestOnboarding } from "../utils/firstRun";
import { ROUTES } from "../routes";
import { takeDoses } from "../hooks/useGoalTracker";

/** Goal tracker on Home: the goals one card at a time (new and slipping first). The full list is the Goal tracker page (/goals). */
export default function GoalTrackerWidget() {
  const { loading, tracker, profile, unset, sup } = useGoalTracker();
  const [seen, setSeen] = useState(() => readSeen());
  const [deck, setDeck] = useState(null); // the order is decided once per visit, so cards do not jump while you read them
  const [gone, setGone] = useState(() => new Set());

  if (!loading && deck === null) setDeck(planDeck(tracker.goals, seen, Date.now()));
  if (loading || deck === null) return <><GoalHead /><GoalTrackerSkeleton /></>;
  if (unset) return <><GoalHead /><SetGoalsCard onStart={requestOnboarding} /></>; // not onboarded: the welcome sets real goals
  if (!tracker.goals.length) return <><GoalHead /><SetGoalsCard to={profile?.weight ? ROUTES.nutritionGoals : ROUTES.profile} /></>;

  const byId = new Map(tracker.goals.map((g) => [g.id, g]));
  const goals = deck.ids.filter((id) => !gone.has(id) && byId.has(id)).map((id) => byId.get(id));
  const save = (next) => { setSeen(next); writeSeen(next); };
  return (
    <GoalTrackerView goals={goals} summary={tracker.summary} newIds={new Set(deck.newIds)} next={nextCheck(tracker.goals, seen, Date.now())}
      onTake={(g) => takeDoses(sup, g)}
      onSeen={(g) => save(markSeen(seen, g, Date.now()))}
      onSnooze={(g) => { save(snoozeGoal(seen, g, Date.now())); setGone((s) => new Set(s).add(g.id)); }} />
  );
}

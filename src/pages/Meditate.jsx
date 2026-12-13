import { useMemo, useState } from "react";
import { useSelectedDay } from "../hooks/useToday";
import { Link } from "react-router-dom";
import DateChip from "../components/DateChip";
import AreaMeta from "../components/AreaMeta";
import AreaBadge from "../components/AreaBadge";
import { getTodayDate } from "../utils/nutritionTracker";
import Layout from "../components/Layout";
import GuestBanner from "../components/GuestBanner";
import { useAuthState } from "react-firebase-hooks/auth";
import { auth } from "../utils/firebaseConfig";
import DayBars from "../components/DayBars";
import RingSummary from "../components/RingSummary";
import { daySeries } from "../utils/homeSummary";
import { MeditatePageSkeleton } from "../components/skeletons";
import { useMeditation } from "../hooks/useMeditation";
import SessionsCard from "../components/SessionsCard";
import { fmtMinutes, meditationPct, goalMet } from "../utils/meditationMath";
import { AddMinutesSheet } from "../components/SessionsCard";
import { ROUTES, historyPath } from "../routes";

export default function Meditate() {
  const [user, authLoading] = useAuthState(auth);
  const [date, setDate] = useSelectedDay();
  const { minutes, logs, goal, met, streak, add, days, loaded } = useMeditation(date);
  const isToday = date === getTodayDate();
  const [adding, setAdding] = useState(false);
  const series = useMemo(() => daySeries(days, "minutes", new Date()), [days]);
  const onGoal = series.filter((d) => d.value >= goal).length;
  const avg = Math.round(series.reduce((t, d) => t + d.value, 0) / series.length);

  return (
    <Layout>
      <div className="space-y-4 pb-8">
        {!authLoading && !user && <GuestBanner />}

        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2"><AreaBadge area="mind" /><h1 className="text-2xl font-bold">Mind</h1></div>
          <DateChip value={date} onChange={setDate} />
        </div>

        <div className="-mt-2"><AreaMeta streak={loaded ? streak : null} sheet={{ name: "Mind", dates: Object.keys(days || {}).filter((d) => goalMet(days[d], goal)), date, what: `Meditate at least ${fmtMinutes(goal)} each day (your goal) to keep the streak.`, start: `Meditate ${fmtMinutes(goal)} today (your goal) to start a streak.`, done: "goal reached", addLabel: "Add meditation", onToday: () => setDate(getTodayDate()), onAdd: () => setAdding(true) }} historyTo={historyPath("mind", date)} goalTo={`${ROUTES.nutritionGoals}#mind`} /></div>

        {!loaded ? <MeditatePageSkeleton /> : (
          <>
            <RingSummary label="Meditation today" big={fmtMinutes(Math.max(0, goal - minutes))} small={met ? "goal reached" : "to go"} pct={meditationPct(minutes, goal)} done={met} stroke="#8b5cf6"
              value={fmtMinutes(minutes)} of={fmtMinutes(goal)} bar="bg-violet-500"
              rows={[{ label: isToday ? "Today" : "That day", value: `${meditationPct(minutes, goal)}%`, pct: meditationPct(minutes, goal) }, { label: "Daily average", value: fmtMinutes(avg), pct: goal ? (avg / goal) * 100 : 0 }, { label: "Goal met", value: `${onGoal} of 7 days`, pct: (onGoal / 7) * 100 }]} />

            <SessionsCard minutes={minutes} logs={logs} goal={goal} onAdd={add} />

            <DayBars series={series} goal={goal} format={fmtMinutes} tone="bg-violet-500" selectedDate={date} onSelectDate={setDate} />

            <Link to={`${ROUTES.nutritionGoals}#mind`} className="block text-center text-xs font-medium text-gray-500 hover:text-blue-600 dark:text-gray-400">Change your daily meditation goal →</Link>
          </>
        )}
      </div>
      <AddMinutesSheet open={adding} onOpenChange={setAdding} defaultMinutes={goal} onAdd={add} />
    </Layout>
  );
}

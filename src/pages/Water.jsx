import { useMemo, useState } from "react";
import { useSelectedDay } from "../hooks/useToday";
import { Link } from "react-router-dom";
import Layout from "../components/Layout";
import GuestBanner from "../components/GuestBanner";
import { useAuthState } from "react-firebase-hooks/auth";
import { auth } from "../utils/firebaseConfig";
import DateChip from "../components/DateChip";
import AreaMeta from "../components/AreaMeta";
import AreaBadge from "../components/AreaBadge";
import DrinksCard from "../components/DrinksCard";
import DayBars from "../components/DayBars";
import RingSummary from "../components/RingSummary";
import { SummarySkeleton, WeekChartSkeleton, WaterCardSkeleton } from "../components/skeletons";
import { useWater } from "../hooks/useWater";
import { getTodayDate } from "../utils/nutritionTracker";
import { fmtWater, waterPct } from "../utils/waterMath";
import AddWaterSheet from "../components/AddWaterSheet";
import { daySeries, goalStreak } from "../utils/homeSummary";
import { ROUTES, historyPath } from "../routes";

// Water: like Track. The day's ring on top, the add card, the week as bars below, and that day's drinks.
export default function Water() {
  const [user, authLoading] = useAuthState(auth);
  const [date, setDate] = useSelectedDay();
  const water = useWater(date);
  const { ml, goal, loaded, days } = water;
  const series = useMemo(() => daySeries(days, "ml", new Date()), [days]);
  const met = series.filter((d) => d.value >= goal).length;
  const avg = Math.round(series.reduce((t, d) => t + d.value, 0) / series.length / 50) * 50;
  const left = Math.max(0, goal - ml);
  const isToday = date === getTodayDate();
  const [adding, setAdding] = useState(false);

  return (
    <Layout>
      <div className="space-y-4 pb-8">
        {!authLoading && !user && <GuestBanner />}

        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2"><AreaBadge area="hydration" /><h1 className="text-2xl font-bold">Hydration</h1></div>
          <DateChip value={date} onChange={setDate} />
        </div>

        <div className="-mt-2"><AreaMeta streak={loaded ? goalStreak(days, "ml", goal) : null} sheet={{ name: "Hydration", dates: Object.keys(days || {}).filter((d) => (goal > 0 ? (Number(days[d]?.ml) || 0) >= goal : (Number(days[d]?.ml) || 0) > 0)), date, what: `Reach your daily goal of ${fmtWater(goal)} to keep the streak.`, start: `Reach your daily goal of ${fmtWater(goal)} today to start a streak.`, done: "goal reached", addLabel: "Add water", onToday: () => setDate(getTodayDate()), onAdd: () => setAdding(true) }} historyTo={historyPath("hydration", date)} goalTo={`${ROUTES.nutritionGoals}#water`} /></div>

        {loaded
          ? <RingSummary label="Water today" big={fmtWater(left)} small={ml >= goal ? "goal reached" : "to go"} pct={waterPct(ml, goal)} done={ml >= goal} stroke="#0ea5e9"
              value={fmtWater(ml)} of={fmtWater(goal)} bar="bg-sky-500"
              rows={[{ label: isToday ? "Today" : "That day", value: `${waterPct(ml, goal)}%`, pct: waterPct(ml, goal) }, { label: "Daily average", value: `${fmtWater(avg)}`, pct: goal ? (avg / goal) * 100 : 0 }, { label: "Goal met", value: `${met} of 7 days`, pct: (met / 7) * 100 }]} />
          : <SummarySkeleton rows={3} label="Loading water" />}

        {loaded ? <DrinksCard water={water} date={date} /> : <WaterCardSkeleton />}

        {loaded
          ? <DayBars series={series} goal={goal} format={fmtWater} tone="bg-sky-500" selectedDate={date} onSelectDate={setDate} />
          : <WeekChartSkeleton chart={140} chips={0} />}

        <Link to={`${ROUTES.nutritionGoals}#water`} className="block text-center text-xs font-medium text-gray-500 hover:text-blue-600 dark:text-gray-400">Change your daily water goal →</Link>
      </div>
      <AddWaterSheet open={adding} onOpenChange={setAdding} onAdd={water.add} />
    </Layout>
  );
}

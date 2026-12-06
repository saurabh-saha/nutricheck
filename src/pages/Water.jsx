import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { History as HistoryIcon } from "lucide-react";
import Layout from "../components/Layout";
import DateChip from "../components/DateChip";
import { WaterCardView } from "../components/WaterCard";
import DayBars from "../components/DayBars";
import RingSummary from "../components/RingSummary";
import { SummarySkeleton, WeekChartSkeleton } from "../components/skeletons";
import { useWater } from "../hooks/useWater";
import { getTodayDate } from "../utils/nutritionTracker";
import { fmtWater, waterPct, fmtTime } from "../utils/waterMath";
import { daySeries } from "../utils/homeSummary";

// Water: like Track. The day's ring on top, the add card, the week as bars below, and that day's drinks.
export default function Water() {
  const [date, setDate] = useState(getTodayDate());
  const water = useWater(date);
  const { ml, goal, loaded, days } = water;
  const series = useMemo(() => daySeries(days, "ml", new Date()), [days]);
  const met = series.filter((d) => d.value >= goal).length;
  const left = Math.max(0, goal - ml);
  const logs = days[date]?.logs ?? [];
  const isToday = date === getTodayDate();

  return (
    <Layout>
      <div className="space-y-4 pb-8">
        <div className="flex items-center justify-between gap-3">
          <h1 className="text-2xl font-bold">Hydration</h1>
          <div className="flex items-center gap-3">
            <Link to="/history?type=water" className="flex items-center gap-1 text-sm font-medium text-blue-600 dark:text-blue-400"><HistoryIcon size={15} /> History</Link>
            <DateChip value={date} onChange={setDate} />
          </div>
        </div>

        {loaded
          ? <RingSummary label="Water today" big={fmtWater(left)} small={ml >= goal ? "goal reached" : "to go"} pct={waterPct(ml, goal)} done={ml >= goal} stroke="#0ea5e9"
              headline={`${fmtWater(ml)} / ${fmtWater(goal)}`}
              lines={[{ label: isToday ? "Today" : "That day", value: `${waterPct(ml, goal)}% of goal` }, { label: "Goal met", value: `${met} of 7 days` }, { label: "Drinks", value: `${logs.length}` }]} />
          : <SummarySkeleton rows={2} label="Loading water" />}

        <WaterCardView water={water} full />

        {loaded
          ? <DayBars series={series} goal={goal} format={fmtWater} tone="bg-sky-500" selectedDate={date} onSelectDate={setDate} />
          : <WeekChartSkeleton chart={140} chips={0} />}

        {loaded && logs.length > 0 && (
          <section className="rounded-3xl bg-gray-50 p-4 dark:bg-gray-800/70" aria-label="Drinks">
            <h2 className="font-semibold">{isToday ? "Today's drinks" : "Drinks that day"}</h2>
            <ul className="mt-2 divide-y divide-gray-200 text-sm dark:divide-gray-700">
              {[...logs].reverse().map((l) => (
                <li key={l.id} className="flex justify-between py-1.5"><span className="text-gray-500 dark:text-gray-400">{fmtTime(l.at)}</span><span className="font-medium">{fmtWater(l.ml)}</span></li>
              ))}
            </ul>
            <Link to="/history?type=water" className="mt-2 block text-center text-xs font-medium text-gray-500 hover:text-blue-600 dark:text-gray-400">Edit or delete in History →</Link>
          </section>
        )}

        <Link to="/profile/nutrition#water" className="block text-center text-xs font-medium text-gray-500 hover:text-blue-600 dark:text-gray-400">Change your daily water goal →</Link>
      </div>
    </Layout>
  );
}

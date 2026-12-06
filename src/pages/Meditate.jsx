import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import DateChip from "../components/DateChip";
import HistoryLink from "../components/HistoryLink";
import AreaBadge from "../components/AreaBadge";
import StreakBadge from "../components/StreakBadge";
import { getTodayDate } from "../utils/nutritionTracker";
import { Minus, Plus, Flame } from "lucide-react";
import Layout from "../components/Layout";
import { Card } from "../components/GoalParts";
import MeditationDaySheet from "../components/MeditationDaySheet";
import { WeekDots } from "../components/MeditationCard";
import DayBars from "../components/DayBars";
import RingSummary from "../components/RingSummary";
import { daySeries } from "../utils/homeSummary";
import { MeditatePageSkeleton } from "../components/skeletons";
import { useMeditation } from "../hooks/useMeditation";
import { MEDITATION_PRESETS, fmtMinutes, meditationPct, fmtTime } from "../utils/meditationMath";

const roundBtn = "grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white text-gray-800 shadow-sm active:scale-95 disabled:opacity-40 dark:bg-gray-700 dark:text-gray-100";

export default function Meditate() {
  const [date, setDate] = useState(getTodayDate());
  const { minutes, logs, goal, met, streak, week, add, addFor, removeFor, days, loaded } = useMeditation(date);
  const today = getTodayDate();
  const isToday = date === today;
  const [pick, setPick] = useState(null);
  const series = useMemo(() => daySeries(days, "minutes", new Date()), [days]);
  const onGoal = series.filter((d) => d.value >= goal).length;
  const avg = Math.round(series.reduce((t, d) => t + d.value, 0) / series.length);
  const [length, setLength] = useState(null); // minutes to add; starts at the goal
  const [justDone, setJustDone] = useState(null);
  const len = length ?? goal;
  const log = () => { add(len); setJustDone(len); };

  return (
    <Layout>
      <div className="space-y-4 pb-8">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2"><AreaBadge area="mind" /><h1 className="text-2xl font-bold">Mind</h1><HistoryLink to="/history?type=meditation" /></div>
          <DateChip value={date} onChange={setDate} />
        </div>

        {loaded && <div className="-mt-2"><StreakBadge days={streak} /></div>}

        {!loaded ? <MeditatePageSkeleton /> : (
          <>
            <RingSummary label="Meditation today" big={fmtMinutes(Math.max(0, goal - minutes))} small={met ? "goal reached" : "to go"} pct={meditationPct(minutes, goal)} done={met} stroke="#8b5cf6"
              value={fmtMinutes(minutes)} of={fmtMinutes(goal)} bar="bg-violet-500"
              rows={[{ label: isToday ? "Today" : "That day", value: `${meditationPct(minutes, goal)}%`, pct: meditationPct(minutes, goal) }, { label: "Daily average", value: fmtMinutes(avg), pct: goal ? (avg / goal) * 100 : 0 }, { label: "Goal met", value: `${onGoal} of 7 days`, pct: (onGoal / 7) * 100 }]} />

            <section className="rounded-3xl bg-gray-50 p-4 dark:bg-gray-800/70" aria-label="Today">
              <div className="flex items-center gap-3">
                <div className="min-w-0 flex-1">
                  <p className="flex items-baseline justify-between gap-2 text-sm">
                    <span className="font-semibold">{met ? (isToday ? "Done today" : "Goal met") : (isToday ? "Today" : "That day")}</span>
                    <span className="text-gray-500 dark:text-gray-400"><b className="text-gray-900 dark:text-white">{fmtMinutes(minutes)}</b> / {fmtMinutes(goal)}</span>
                  </p>
                  <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-gray-200 dark:bg-gray-700" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={meditationPct(minutes, goal)} aria-label="Meditation goal">
                    <div className={`h-full rounded-full transition-all ${met ? "bg-emerald-500" : "bg-violet-500"}`} style={{ width: `${meditationPct(minutes, goal)}%` }} />
                  </div>
                </div>
              </div>

              <div className="mt-4 space-y-3">
                {justDone && <p className="rounded-2xl bg-emerald-50 px-3 py-2 text-center text-sm font-medium text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-200">Nice. {fmtMinutes(justDone)} added.</p>}
                <div className="flex items-center justify-center gap-4">
                  <button type="button" onClick={() => setLength(Math.max(1, len - 1))} disabled={len <= 1} aria-label="Less" className={roundBtn}><Minus size={16} /></button>
                  <span className="min-w-[5rem] text-center text-3xl font-semibold tabular-nums" aria-live="polite">{len}<span className="text-base font-medium text-gray-500"> min</span></span>
                  <button type="button" onClick={() => setLength(Math.min(180, len + 1))} aria-label="More" className={roundBtn}><Plus size={16} /></button>
                </div>
                <div className="flex justify-center gap-1.5" role="radiogroup" aria-label="Length">
                  {MEDITATION_PRESETS.map((m) => (
                    <button key={m} type="button" role="radio" aria-checked={m === len} onClick={() => setLength(m)}
                      className={`rounded-full px-4 py-1.5 text-sm font-medium transition ${m === len ? "bg-violet-600 text-white" : "bg-white text-gray-600 dark:bg-gray-700 dark:text-gray-200"}`}>{m}</button>
                  ))}
                </div>
                <button type="button" onClick={log} className="h-12 w-full rounded-2xl bg-violet-600 font-semibold text-white active:scale-[0.98]">Add {fmtMinutes(len)}</button>
              </div>
            </section>

            <DayBars series={series} goal={goal} format={fmtMinutes} tone="bg-violet-500" selectedDate={date} onSelectDate={setDate} />

            <Card title="This week" Icon={Flame}
              right={<span className="text-xs text-gray-500 dark:text-gray-400">{streak > 0 ? `${streak} ${streak === 1 ? "day" : "days"} in a row` : "No streak yet"}</span>}>
              <WeekDots week={week} onPick={setPick} />
              {logs.length > 0 && (
                <ul className="mt-3 divide-y divide-gray-200 text-sm dark:divide-gray-700">
                  {[...logs].reverse().map((l) => (
                    <li key={l.id} className="flex justify-between py-1.5"><span className="text-gray-500 dark:text-gray-400">{fmtTime(l.at)}</span><span className="font-medium">{l.minutes} min</span></li>
                  ))}
                </ul>
              )}
            </Card>

            <MeditationDaySheet key={pick || "closed"} date={pick} today={today} days={days} goal={goal} defaultMinutes={goal} onAdd={addFor} onRemove={removeFor} onClose={() => setPick(null)} />

            <Link to="/profile/nutrition#mind" className="block text-center text-xs font-medium text-gray-500 hover:text-blue-600 dark:text-gray-400">Change your daily meditation goal →</Link>
          </>
        )}
      </div>
    </Layout>
  );
}

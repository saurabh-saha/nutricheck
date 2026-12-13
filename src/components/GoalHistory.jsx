import { Link } from "react-router-dom";
import { useEffect, useMemo, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { ChevronDown } from "lucide-react";
import Layout from "./Layout";
import { HistorySkeleton } from "./skeletons";
import GoalScoreChart from "./GoalScoreChart";
import { auth } from "../utils/firebaseConfig";
import { HistoryToolbar, HistoryDayCard, ShowMore, EmptyText, NoDay } from "./HistoryParts";
import { useHistoryDay, useHistoryQuery } from "../hooks/useHistoryDay";
import { matchesQuery } from "../utils/historyFilter";
import { getGoalScores, clearGoalScores, SCORES_EVENT } from "../utils/goalScoreStore";
import { scoreRows, scoreSeries, highlightGoals, lastWeekScore, weekRange } from "../utils/goalScoreLog";
import WeekCompare from "./WeekCompare";
import { outOf10Text, scoreOutOf10, STATE_LABEL } from "../utils/goalTracker";
import { ROUTES } from "../routes";

const PAGE_SIZE = 30;
const CHIP = { onTrack: "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300", done: "bg-teal-50 text-teal-700 dark:bg-teal-500/15 dark:text-teal-300", almost: "bg-yellow-50 text-yellow-800 dark:bg-yellow-500/10 dark:text-yellow-200", slipping: "bg-amber-50 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300", notStarted: "bg-gray-100 text-gray-600 dark:bg-gray-700/60 dark:text-gray-300", waiting: "bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300" };
const Chip = ({ state }) => <span className={`inline-flex shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${CHIP[state] || CHIP.notStarted}`}>{STATE_LABEL[state] || state}</span>;

/** One day: the score, the goals that slipped or changed, and the full list of goals when the day is opened (closed by default). */
function DayBody({ snap, prev, open, onToggle }) {
  const flagged = highlightGoals(snap, prev);
  const all = Object.entries(snap.perGoal);
  const id = `gs-${snap.date}`;
  return (
    <div>
      {flagged.length > 0 && (
        <ul className="space-y-1 px-3 pt-2 text-sm" aria-label="Goals to look at">
          {flagged.map((g) => <li key={g.id} className="flex items-center justify-between gap-2"><span>{g.label}</span><span className="flex items-center gap-1.5">{g.changed && <span className="text-[10px] text-gray-500 dark:text-gray-400">changed</span>}<Chip state={g.state} /></span></li>)}
        </ul>
      )}
      <button type="button" onClick={onToggle} aria-expanded={open} aria-controls={id} aria-label={`${open ? "Hide" : "Show"} every goal on ${snap.date}`}
        className="flex min-h-11 w-full items-center justify-between gap-2 px-3 text-left text-xs font-semibold text-blue-600 dark:text-blue-400">
        <span>{open ? "Hide all goals" : `All ${all.length} goals`}</span>
        <ChevronDown size={16} aria-hidden className={`transition-transform motion-reduce:transition-none ${open ? "rotate-180" : ""}`} />
      </button>
      <div id={id}>
        {open && <ul className="space-y-1 px-3 pb-3 text-sm" data-testid="goal-states">{all.map(([gid, st]) => <li key={gid} className="flex items-center justify-between gap-2"><span>{snap.labels?.[gid] || gid}</span><Chip state={st} /></li>)}</ul>}
      </div>
    </div>
  );
}

/** The daily goal score, newest first (F-740): a small chart, then one card per day. Snapshots are derived, so nothing is edited; "Clear goal history" removes them all. */
export default function GoalHistory({ switcher }) {
  const [map, setMap] = useState({});
  const [loading, setLoading] = useState(true);
  const [visible, setVisible] = useState(PAGE_SIZE);
  const [openDays, setOpenDays] = useState(() => new Set());
  const [day, setDay] = useHistoryDay();
  const [query, setQuery] = useHistoryQuery();

  useEffect(() => onAuthStateChanged(auth, async () => { setLoading(true); setMap(await getGoalScores()); setLoading(false); }), []);
  useEffect(() => { // the page recorded today's score while it was open
    const refresh = () => getGoalScores().then(setMap).catch(() => {});
    window.addEventListener(SCORES_EVENT, refresh);
    return () => window.removeEventListener(SCORES_EVENT, refresh);
  }, []);

  const rows = useMemo(() => scoreRows(map), [map]);
  const series = useMemo(() => scoreSeries(map, 30), [map]);
  // The weekly row (F-758): this week so far (average of its days) against last week.
  const week = useMemo(() => {
    const r = weekRange(new Date()), mine = rows.filter((x) => x.date >= r.start && x.date <= r.end && x.total > 0);
    return mine.length ? Math.floor((mine.reduce((t, x) => t + scoreOutOf10(x.score, x.total), 0) / mine.length) * 10 + 0.5 + 1e-9) / 10 : null;
  }, [rows]);
  const lastWeek = useMemo(() => lastWeekScore(map, new Date()), [map]);
  const list = useMemo(() => rows.filter((r) => (!day || r.date === day) && matchesQuery(query, r.date, [`${outOf10Text(r.score, r.total)}/10`, ...Object.values(r.labels || {})])), [rows, day, query]);
  const reset = (set) => (v) => { set(v); setVisible(PAGE_SIZE); };
  const toggle = (d) => setOpenDays((s) => { const n = new Set(s); if (n.has(d)) n.delete(d); else n.add(d); return n; });
  const clear = async () => {
    if (!window.confirm("Clear your goal history? The daily scores on this device and in your account are removed. Your goals and logs are not touched.")) return;
    await clearGoalScores(); setMap({});
  };
  const prevOf = (date) => rows.find((r) => r.date < date) || null;

  return (
    <Layout>
      <div className="space-y-4">
        <HistoryToolbar switcher={switcher} loading={loading} count={`${list.length} ${list.length === 1 ? "day" : "days"}`}
          day={day} onDay={reset(setDay)} query={query} onQuery={reset(setQuery)} placeholder="Search dates or goals (e.g. 2026-12, Water)" />
        {loading ? <HistorySkeleton rows={1} groups={4} />
          : rows.length === 0 ? <EmptyText>Your daily goal scores appear here. See <Link to={ROUTES.goals} className="font-medium text-blue-600 dark:text-blue-400">your goals</Link>.</EmptyText>
          : (
            <>
              <section className="rounded-2xl bg-gray-50 p-3 dark:bg-gray-800/70" aria-label="Weekly" data-testid="weekly-row">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">Weekly</h2>
                <p className="text-sm">This week <b className="font-semibold">{week === null ? "no data yet" : `${week}/10`}</b></p>
                <WeekCompare now={week} last={lastWeek} className="mt-1" />
              </section>
              <GoalScoreChart series={series} />
              {list.length === 0 ? (day && !query.trim() ? <NoDay text="No score on this day." onAll={() => setDay(null)} /> : <EmptyText>No days match your search.</EmptyText>)
                : list.slice(0, visible).map((r) => (
                  <HistoryDayCard key={r.date} date={r.date} label={`${r.date}: goal score ${outOf10Text(r.score, r.total)} out of 10`}
                    summary={<span><b className="font-semibold text-gray-800 dark:text-gray-100">{outOf10Text(r.score, r.total)}/10</b>{r.backfilled && <span className="ml-2 rounded bg-gray-200 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-gray-600 dark:bg-gray-700 dark:text-gray-300" data-testid="estimated">estimated</span>}</span>}>
                    <DayBody snap={r} prev={prevOf(r.date)} open={openDays.has(r.date)} onToggle={() => toggle(r.date)} />
                  </HistoryDayCard>
                ))}
              <ShowMore left={list.length - visible} onMore={() => setVisible((v) => v + PAGE_SIZE)} />
              <button type="button" onClick={clear} className="inline-flex min-h-11 items-center text-xs font-semibold text-red-600 dark:text-red-400">Clear goal history</button>
            </>
          )}
      </div>
    </Layout>
  );
}

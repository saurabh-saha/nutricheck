import { Link } from "react-router-dom";
import { useEffect, useMemo, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { Check, Circle, Clock, Minus, TrendingDown } from "lucide-react";
import Layout from "./Layout";
import { HistorySkeleton } from "./skeletons";
import WeekCompare from "./WeekCompare";
import { auth } from "../utils/firebaseConfig";
import { HistoryToolbar, HistoryDayCard, HistoryRow, RowIcon, ShowMore, EmptyText, NoDay } from "./HistoryParts";
import { useHistoryDay, useHistoryQuery } from "../hooks/useHistoryDay";
import { matchesQuery } from "../utils/historyFilter";
import { getGoalScores, SCORES_EVENT } from "../utils/goalScoreStore";
import { scoreRows, lastWeekScore, weekRange } from "../utils/goalScoreLog";
import { outOf10Text, scoreOutOf10, STATE_LABEL } from "../utils/goalTracker";
import { ROUTES } from "../routes";

const PAGE_SIZE = 30;
// The same row as every other History tab (HistoryRow + RowIcon): a round-cornered icon tile, the goal as the title, its state as the detail line.
const LOOK = { onTrack: [Check, "bg-emerald-500"], done: [Check, "bg-teal-500"], almost: [Minus, "bg-yellow-500"], slipping: [TrendingDown, "bg-rose-500"], waiting: [Clock, "bg-indigo-500"], notStarted: [Circle, "bg-gray-400"] };

/**
 * The daily goal score, newest first (F-740), dressed exactly like the other History tabs (F-760): the shared toolbar, one HistoryDayCard per day (date left, the score
 * out of 10 on the right) with one HistoryRow per goal, Show more, and the shared empty and no-day texts. Snapshots are derived, so nothing is edited here; the clear-history action
 * lives in Settings > Your data, because no other History tab has a destructive action on the page.
 */
export default function GoalHistory({ switcher }) {
  const [map, setMap] = useState({});
  const [loading, setLoading] = useState(true);
  const [visible, setVisible] = useState(PAGE_SIZE);
  const [day, setDay] = useHistoryDay();
  const [query, setQuery] = useHistoryQuery();

  useEffect(() => onAuthStateChanged(auth, async () => { setLoading(true); setMap(await getGoalScores()); setLoading(false); }), []);
  useEffect(() => { // the page recorded today's score while it was open
    const refresh = () => getGoalScores().then(setMap).catch(() => {});
    window.addEventListener(SCORES_EVENT, refresh);
    return () => window.removeEventListener(SCORES_EVENT, refresh);
  }, []);

  const rows = useMemo(() => scoreRows(map), [map]);
  const list = useMemo(() => rows.filter((r) => (!day || r.date === day) && matchesQuery(query, r.date, [`${outOf10Text(r.score, r.total)}/10`, ...Object.values(r.labels || {})])), [rows, day, query]);
  // This week so far against last week: one muted line in the toolbar's slot, no extra boxes (F-760).
  const week = useMemo(() => {
    const r = weekRange(new Date()), mine = rows.filter((x) => x.date >= r.start && x.date <= r.end && x.total > 0);
    return mine.length ? Math.floor((mine.reduce((t, x) => t + scoreOutOf10(x.score, x.total), 0) / mine.length) * 10 + 0.5 + 1e-9) / 10 : null;
  }, [rows]);
  const lastWeek = useMemo(() => lastWeekScore(map, new Date()), [map]);
  const reset = (set) => (v) => { set(v); setVisible(PAGE_SIZE); };

  return (
    <Layout>
      <div className="space-y-4">
        <HistoryToolbar switcher={switcher} loading={loading} count={`${list.length} ${list.length === 1 ? "day" : "days"}`}
          day={day} onDay={reset(setDay)} query={query} onQuery={reset(setQuery)} placeholder="Search goals or dates (e.g. 2026-11)">
          {!loading && rows.length > 0 && week !== null && <WeekCompare now={week} last={lastWeek} />}
        </HistoryToolbar>
        {loading ? <HistorySkeleton rows={1} groups={4} />
          : rows.length === 0 ? <EmptyText>No goal scores yet. Today's score is saved when you open <Link to={ROUTES.goals} className="font-medium text-blue-600 dark:text-blue-400">Goals</Link>.</EmptyText>
          : list.length === 0 ? (day && !query.trim() ? <NoDay text="No score on this day." onAll={() => setDay(null)} /> : <EmptyText>No scores match your search.</EmptyText>)
          : (
            <>
              {list.slice(0, visible).map((r) => (
                <HistoryDayCard key={r.date} date={r.date} summary={<b className="font-medium text-gray-800 dark:text-gray-100">{outOf10Text(r.score, r.total)}/10</b>}>
                  {Object.entries(r.perGoal).map(([id, state]) => {
                    const [icon, tone] = LOOK[state] || LOOK.notStarted;
                    return <HistoryRow key={id} icon={<RowIcon icon={icon} tone={tone} />} title={r.labels?.[id] || id} detail={STATE_LABEL[state] || state} />;
                  })}
                </HistoryDayCard>
              ))}
              <ShowMore left={list.length - visible} onMore={() => setVisible((v) => v + PAGE_SIZE)} />
            </>
          )}
      </div>
    </Layout>
  );
}

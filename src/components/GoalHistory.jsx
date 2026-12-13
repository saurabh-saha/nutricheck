import { Link } from "react-router-dom";
import { useEffect, useMemo, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { Target } from "lucide-react";
import Layout from "./Layout";
import { HistorySkeleton } from "./skeletons";
import WeekCompare from "./WeekCompare";
import GoalScoreRow from "./GoalScoreRow";
import { auth } from "../utils/firebaseConfig";
import { HistoryToolbar, HistoryDayCard, HistoryRow, RowIcon, ShowMore, EmptyText, NoDay } from "./HistoryParts";
import { useHistoryDay, useHistoryQuery } from "../hooks/useHistoryDay";
import { matchesQuery } from "../utils/historyFilter";
import { getGoalScores, SCORES_EVENT } from "../utils/goalScoreStore";
import { scoreRows, lastWeekScore, weekRange, changeLine } from "../utils/goalScoreLog";
import { outOf10Text, scoreOutOf10 } from "../utils/goalTracker";
import { GOAL_AREA } from "../utils/goalLook";
import { ROUTES } from "../routes";

const PAGE_SIZE = 30;
const ORDER = { slipping: 0, almost: 1, waiting: 2, notStarted: 3, onTrack: 4, done: 5 }; // what to fix first, like the breakdown sheet
const POINTS = { onTrack: 1, done: 1, almost: 0.5 };
/**
 * The daily goal score, newest first (F-740), dressed exactly like the other History tabs (F-760): the shared toolbar, one HistoryDayCard per day (date left, the score on the right) with ONE
 * HistoryRow like Weight's (icon tile, the score, a sub line with the change) whose chevron opens one row per goal with its state and points, Show more, and the shared empty and no-day texts. Snapshots are derived, so nothing is edited here; the clear-history action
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
  const [open, setOpen] = useState(() => new Set()); // days whose goals are shown; closed by default
  const toggle = (d) => setOpen((o) => { const n = new Set(o); if (n.has(d)) n.delete(d); else n.add(d); return n; });
  const reset = (set) => (v) => { set(v); setVisible(PAGE_SIZE); };

  return (
    <Layout>
      <div className="space-y-4">
        <HistoryToolbar switcher={switcher} loading={loading} count={`${list.length} ${list.length === 1 ? "day" : "days"}`}
          day={day} onDay={reset(setDay)} query={query} onQuery={reset(setQuery)} placeholder="Search scores or dates (e.g. 2026-12)" />
        {!loading && rows.length > 0 && week !== null && <WeekCompare now={week} last={lastWeek} />}
        {loading ? <HistorySkeleton rows={1} groups={4} />
          : rows.length === 0 ? <EmptyText>No goal scores yet. Today's score is saved when you open <Link to={ROUTES.goals} className="font-medium text-blue-600 dark:text-blue-400">Goals</Link>.</EmptyText>
          : list.length === 0 ? (day && !query.trim() ? <NoDay text="No score on this day." onAll={() => setDay(null)} /> : <EmptyText>No scores match your search.</EmptyText>)
          : (
            <>
              {list.slice(0, visible).map((r) => {
                const now = scoreOutOf10(r.score, r.total), text = `${outOf10Text(r.score, r.total)}/10`;
                const before = rows.find((x) => x.date < r.date);
                const goals = Object.entries(r.perGoal).sort(([, a], [, b]) => (ORDER[a] ?? 6) - (ORDER[b] ?? 6));
                return (
                  <HistoryDayCard key={r.date} date={r.date} summary={<b className="font-medium text-gray-800 dark:text-gray-100">{text}</b>}>
                    <HistoryRow icon={<RowIcon icon={Target} tone="bg-indigo-500" />} title={text} detail={changeLine(now, before ? scoreOutOf10(before.score, before.total) : null)}
                      expanded={open.has(r.date)} onToggle={() => toggle(r.date)} toggleLabel={`${open.has(r.date) ? "Hide" : "Show"} the goal scores on ${r.date}`}
                      panel={<ul className="space-y-1.5 p-3" aria-label="Points for each goal" data-testid="goal-scores">
                        {goals.map(([id, state]) => <GoalScoreRow key={id} area={GOAL_AREA[id] || "health"} label={r.labels?.[id] || id} state={state} points={POINTS[state] || 0} />)}
                      </ul>} />
                  </HistoryDayCard>
                );
              })}
              <ShowMore left={list.length - visible} onMore={() => setVisible((v) => v + PAGE_SIZE)} />
            </>
          )}
      </div>
    </Layout>
  );
}

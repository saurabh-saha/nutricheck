import { Link } from "react-router-dom";
import { useEffect, useMemo, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { Check, Scale, X } from "lucide-react";
import Layout from "./Layout";
import { HistorySkeleton } from "./skeletons";
import { auth } from "../utils/firebaseConfig";
import { HistoryToolbar, HistoryDayCard, HistoryRow, RowIcon, ShowMore, EmptyText, NoDay } from "./HistoryParts";
import { useHistoryDay, useHistoryQuery } from "../hooks/useHistoryDay";
import { matchesQuery } from "../utils/historyFilter";
import { getWeightLog, saveCheckIn, deleteCheckIn } from "../utils/weightStore";
import { logArray, changeSince, changeText, checkInProblem, dayKey } from "../utils/weightLog";
import { ROUTES } from "../routes";

const PAGE_SIZE = 30;

/** Weight check-ins, newest first: the value, the change since the previous check-in, edit and delete. One check-in a day. */
export default function WeightHistory({ switcher }) {
  const [log, setLog] = useState({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(null);
  const [editing, setEditing] = useState(null); // { date, text }
  const [problem, setProblem] = useState("");
  const [visible, setVisible] = useState(PAGE_SIZE);
  const [day, setDay] = useHistoryDay();
  const [query, setQuery] = useHistoryQuery();

  useEffect(() => onAuthStateChanged(auth, async () => { setLoading(true); setLog(await getWeightLog()); setLoading(false); }), []);

  const rows = useMemo(() => { const asc = logArray(log); return asc.map((r, i) => ({ ...r, change: changeSince(asc, i) })).reverse(); }, [log]);
  const list = useMemo(() => rows.filter((r) => (!day || r.date === day) && matchesQuery(query, r.date, [`${r.kg} kg`, changeText(r.change)])), [rows, day, query]);
  const reset = (set) => (v) => { set(v); setVisible(PAGE_SIZE); };

  const save = async (date) => {
    const bad = checkInProblem(date, editing.text, dayKey(new Date()));
    if (bad) { setProblem(bad); return; }
    setBusy(date); setProblem("");
    setLog(await saveCheckIn(date, Number(editing.text)));
    setEditing(null); setBusy(null);
  };
  const remove = async (r) => {
    if (!window.confirm(`Remove the ${r.kg} kg check-in from ${r.date}? Your current weight becomes your latest remaining check-in.`)) return;
    setBusy(r.date); setLog(await deleteCheckIn(r.date)); setBusy(null);
  };

  return (
    <Layout>
      <div className="space-y-4">
        <HistoryToolbar switcher={switcher} loading={loading} count={`${list.length} ${list.length === 1 ? "check-in" : "check-ins"}`}
          day={day} onDay={reset(setDay)} query={query} onQuery={reset(setQuery)} placeholder="Search weights or dates (e.g. 2026-11)" />
        {loading ? <HistorySkeleton rows={1} groups={4} />
          : rows.length === 0 ? <EmptyText>No weight check-ins yet. Add your first from <Link to={ROUTES.profile} className="font-medium text-blue-600 dark:text-blue-400">Your goals</Link>.</EmptyText>
          : list.length === 0 ? (day && !query.trim() ? <NoDay text="No check-in on this day." onAll={() => setDay(null)} /> : <EmptyText>No check-ins match your search.</EmptyText>)
          : (
            <>
              {list.slice(0, visible).map((r) => (
                <HistoryDayCard key={r.date} date={r.date} summary={<b className="font-medium text-gray-800 dark:text-gray-100">{r.kg} kg</b>}>
                  {editing?.date === r.date ? (
                    <form className="flex flex-wrap items-center gap-2 bg-gray-50 px-3 py-2 dark:bg-gray-800/60" onSubmit={(e) => { e.preventDefault(); save(r.date); }}>
                      <label className="flex items-center gap-1 rounded border bg-white px-2 py-1 dark:border-gray-600 dark:bg-gray-800">
                        <input type="number" step="0.1" inputMode="decimal" value={editing.text} onChange={(e) => setEditing({ date: r.date, text: e.target.value })} aria-label="Weight in kg" className="w-20 bg-transparent text-right focus:outline-none" />
                        <span className="text-xs text-gray-500">kg</span>
                      </label>
                      <button type="button" onClick={() => { setEditing(null); setProblem(""); }} aria-label="Cancel" className="rounded p-1.5 hover:bg-gray-100 dark:hover:bg-gray-700"><X size={16} /></button>
                      <button type="submit" aria-label="Save" className="rounded bg-blue-600 p-1.5 text-white hover:bg-blue-700"><Check size={16} /></button>
                      {problem && <p role="alert" className="basis-full text-xs text-rose-600 dark:text-rose-400">{problem}</p>}
                    </form>
                  ) : (
                    <HistoryRow icon={<RowIcon icon={Scale} tone="bg-orange-500" />} title={`${r.kg} kg`} detail={changeText(r.change)} busy={busy === r.date}
                      onEdit={() => { setEditing({ date: r.date, text: String(r.kg) }); setProblem(""); }} editLabel={`Edit the ${r.kg} kg check-in from ${r.date}`}
                      onDelete={() => remove(r)} deleteLabel={`Remove the ${r.kg} kg check-in from ${r.date}`} />
                  )}
                </HistoryDayCard>
              ))}
              <ShowMore left={list.length - visible} onMore={() => setVisible((v) => v + PAGE_SIZE)} />
            </>
          )}
      </div>
    </Layout>
  );
}

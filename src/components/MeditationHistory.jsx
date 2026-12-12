import { useEffect, useMemo, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { Pencil, Trash2, Check, X, Flower2 } from "lucide-react";
import Layout from "./Layout";
import { Skeleton } from "./ui/skeleton";
import { HistorySkeleton } from "./skeletons";
import { auth } from "../utils/firebaseConfig";
import { getMeditationDays, saveMeditationDay, getMeditationGoal } from "../utils/meditation";
import { meditationGoalOf, fmtMinutes, meditationPct, editLog, removeLog, fmtTime, goalMet } from "../utils/meditationMath";
import AreaBadge from "./AreaBadge";

const PAGE_SIZE = 30;

const formatDay = (date) => {
  const d = new Date(`${date}T00:00:00`);
  return Number.isNaN(d.getTime()) ? date : d.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short", year: "numeric" });
};

// One session: the time and the minutes; edit the minutes or remove it.
function LogRow({ log, busy, onEdit, onRemove }) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(log.minutes);

  if (editing) {
    return (
      <form className="flex items-center gap-2 bg-gray-50 px-3 py-2 dark:bg-gray-800/60"
        onSubmit={(e) => { e.preventDefault(); onEdit(Math.max(0, Math.round(Number(value) || 0))); setEditing(false); }}>
        <span className="flex-1 text-sm text-gray-500">{fmtTime(log.at)}</span>
        <label className="flex items-center gap-1 rounded border bg-white px-2 py-1 dark:border-gray-600 dark:bg-gray-800">
          <input type="number" min="0" step="1" inputMode="numeric" value={value} onChange={(e) => setValue(e.target.value)} aria-label="Minutes"
            className="w-16 bg-transparent text-right focus:outline-none" />
          <span className="text-xs text-gray-500">min</span>
        </label>
        <button type="button" onClick={() => { setValue(log.minutes); setEditing(false); }} aria-label="Cancel" className="rounded p-1.5 hover:bg-gray-100 dark:hover:bg-gray-700"><X size={16} /></button>
        <button type="submit" aria-label="Save" className="rounded bg-blue-600 p-1.5 text-white hover:bg-blue-700"><Check size={16} /></button>
      </form>
    );
  }
  return (
    <div className="flex items-center gap-2 px-3 py-2 text-sm">
      <span className="w-20 shrink-0 text-gray-500 dark:text-gray-400">{fmtTime(log.at)}</span>
      <span className="flex-1 font-medium">{log.minutes} min</span>
      <button onClick={() => { setValue(log.minutes); setEditing(true); }} disabled={busy} aria-label={`Edit ${log.minutes} min at ${fmtTime(log.at)}`}
        className="rounded p-1.5 text-gray-600 hover:bg-gray-100 disabled:opacity-50 dark:text-gray-300 dark:hover:bg-gray-700"><Pencil size={15} /></button>
      <button onClick={onRemove} disabled={busy} aria-label={`Remove ${log.minutes} min at ${fmtTime(log.at)}`}
        className="rounded p-1.5 text-red-600 hover:bg-red-50 disabled:opacity-50 dark:hover:bg-red-900/30"><Trash2 size={15} /></button>
    </div>
  );
}

function DayCard({ date, day, goal, busy, onChange }) {
  const done = goalMet(day, goal);
  return (
    <section className="overflow-hidden rounded-lg border border-gray-200 dark:border-gray-700">
      <header className="flex items-center gap-3 bg-gray-100 p-3 dark:bg-gray-800">
        <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-lg text-white ${done ? "bg-emerald-500" : "bg-violet-500"}`} aria-hidden><Flower2 size={18} /></span>
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-2">
            <span className="font-medium">{formatDay(date)}</span>
            <span className="text-sm text-gray-500 dark:text-gray-400"><b className="text-gray-800 dark:text-gray-100">{fmtMinutes(day.minutes)}</b> / {fmtMinutes(goal)}</span>
          </div>
          <div className="mt-1.5 flex items-center gap-2">
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-gray-200 dark:bg-gray-700">
              <div className={`h-full rounded-full ${done ? "bg-emerald-500" : "bg-violet-500"}`} style={{ width: `${meditationPct(day.minutes, goal)}%` }} />
            </div>
            <span className={`text-xs font-medium ${done ? "text-emerald-600 dark:text-emerald-400" : "text-gray-500 dark:text-gray-400"}`}>{done ? "Done" : "Not met"}</span>
          </div>
        </div>
      </header>
      <div className="divide-y divide-gray-200 dark:divide-gray-700">
        {[...day.logs].reverse().map((log) => (
          <LogRow key={`${log.id}-${log.minutes}`} log={log} busy={busy}
            onEdit={(m) => {
              if (m <= 0 && !window.confirm(`Remove ${log.minutes} min logged at ${fmtTime(log.at)}?`)) return;
              onChange(editLog(day, log.id, m));
            }}
            onRemove={() => { if (window.confirm(`Remove ${log.minutes} min logged at ${fmtTime(log.at)}?`)) onChange(removeLog(day, log.id)); }} />
        ))}
      </div>
    </section>
  );
}

/** Meditation by day, newest first: minutes against the goal, done or not, each session with its time. */
export default function MeditationHistory({ switcher }) {
  const [days, setDays] = useState({});
  const [goal, setGoal] = useState(meditationGoalOf(null));
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(null);
  const [visible, setVisible] = useState(PAGE_SIZE);

  useEffect(() => onAuthStateChanged(auth, async () => {
    setLoading(true);
    getMeditationGoal().then(setGoal).catch(() => {});
    setDays(await getMeditationDays());
    setLoading(false);
  }), []);

  const list = useMemo(() => Object.entries(days).filter(([, day]) => day.minutes > 0).sort(([a], [b]) => b.localeCompare(a)), [days]);

  const save = async (date, day) => {
    setBusy(date);
    setDays((d) => ({ ...d, [date]: day }));
    await saveMeditationDay(date, day);
    setBusy(null);
  };

  return (
    <Layout>
      <div className="space-y-4">
        <div>
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <AreaBadge area="history" />
              <h1 className="text-2xl font-bold">History</h1>
            </div>
          </div>
          <div className="mt-2 flex items-center gap-3">
            {switcher}
            {loading ? <Skeleton className="h-3 w-16" /> : <span className="text-sm text-gray-500 dark:text-gray-400">{list.length} {list.length === 1 ? "day" : "days"}</span>}
          </div>
        </div>

        {loading ? <HistorySkeleton rows={1} groups={4} />
          : list.length === 0 ? <p className="text-gray-500 dark:text-gray-400">No meditation yet. Log a session from Meditate.</p>
          : (
            <>
              <div className="space-y-3">
                {list.slice(0, visible).map(([date, day]) => <DayCard key={date} date={date} day={day} goal={goal} busy={busy === date} onChange={(d) => save(date, d)} />)}
              </div>
              {visible < list.length && (
                <button onClick={() => setVisible((v) => v + PAGE_SIZE)} className="w-full rounded border border-gray-300 py-2 hover:bg-gray-100 dark:border-gray-600 dark:hover:bg-gray-800">
                  Show more ({list.length - visible} left)
                </button>
              )}
            </>
          )}
      </div>
    </Layout>
  );
}

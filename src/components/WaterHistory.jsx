import { Link } from "react-router-dom";
import { useEffect, useMemo, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { Pencil, Trash2, Check, X, Droplet } from "lucide-react";
import Layout from "./Layout";
import { Skeleton } from "./ui/skeleton";
import { HistorySkeleton } from "./skeletons";
import { auth } from "../utils/firebaseConfig";
import { loadProfile } from "../utils/profile";
import { getWaterDays, saveWaterDay } from "../utils/water";
import { waterGoalOf, fmtWater, waterPct, editLog, removeLog, fmtTime } from "../utils/waterMath";
import HistoryHeader from "./HistoryHeader";
import DayChip from "./DayChip";

const PAGE_SIZE = 30;

const formatDay = (date) => {
  const d = new Date(`${date}T00:00:00`);
  return Number.isNaN(d.getTime()) ? date : d.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short", year: "numeric" });
};

// One drink: the time it was added and how much; edit the amount or remove it.
function LogRow({ log, busy, onEdit, onRemove }) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(log.ml);

  if (editing) {
    return (
      <form className="flex items-center gap-2 bg-gray-50 px-3 py-2 dark:bg-gray-800/60"
        onSubmit={(e) => { e.preventDefault(); onEdit(Math.max(0, Math.round(Number(value) || 0))); setEditing(false); }}>
        <span className="flex-1 text-sm text-gray-500">{fmtTime(log.at)}</span>
        <label className="flex items-center gap-1 rounded border bg-white px-2 py-1 dark:border-gray-600 dark:bg-gray-800">
          <input type="number" min="0" step="50" inputMode="numeric" value={value} onChange={(e) => setValue(e.target.value)} aria-label="Water in ml"
            className="w-20 bg-transparent text-right focus:outline-none" />
          <span className="text-xs text-gray-500">ml</span>
        </label>
        <button type="button" onClick={() => { setValue(log.ml); setEditing(false); }} aria-label="Cancel" className="rounded p-1.5 hover:bg-gray-100 dark:hover:bg-gray-700"><X size={16} /></button>
        <button type="submit" aria-label="Save" className="rounded bg-blue-600 p-1.5 text-white hover:bg-blue-700"><Check size={16} /></button>
      </form>
    );
  }
  return (
    <div className="flex items-center gap-2 px-3 py-2 text-sm">
      <span className="w-20 shrink-0 text-gray-500 dark:text-gray-400">{fmtTime(log.at)}</span>
      <span className="flex-1 font-medium">{log.ml} ml</span>
      <button onClick={() => { setValue(log.ml); setEditing(true); }} disabled={busy} aria-label={`Edit ${log.ml} ml at ${fmtTime(log.at)}`}
        className="rounded p-1.5 text-gray-600 hover:bg-gray-100 disabled:opacity-50 dark:text-gray-300 dark:hover:bg-gray-700"><Pencil size={15} /></button>
      <button onClick={onRemove} disabled={busy} aria-label={`Remove ${log.ml} ml at ${fmtTime(log.at)}`}
        className="rounded p-1.5 text-red-600 hover:bg-red-50 disabled:opacity-50 dark:hover:bg-red-900/30"><Trash2 size={15} /></button>
    </div>
  );
}

// One day: the total against the goal, then each drink with its time (newest first).
function DayCard({ date, day, goal, busy, onChange }) {
  const done = day.ml >= goal;
  const logs = [...day.logs].reverse();
  return (
    <section className="overflow-hidden rounded-lg border border-gray-200 dark:border-gray-700">
      <header className="flex items-center gap-3 bg-gray-100 p-3 dark:bg-gray-800">
        <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-lg text-white ${done ? "bg-emerald-500" : "bg-sky-500"}`} aria-hidden><Droplet size={18} /></span>
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-2">
            <span className="font-medium">{formatDay(date)}</span>
            <span className="text-sm text-gray-500 dark:text-gray-400"><b className="text-gray-800 dark:text-gray-100">{fmtWater(day.ml)}</b> / {fmtWater(goal)}</span>
          </div>
          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-gray-200 dark:bg-gray-700">
            <div className={`h-full rounded-full ${done ? "bg-emerald-500" : "bg-sky-500"}`} style={{ width: `${waterPct(day.ml, goal)}%` }} />
          </div>
        </div>
      </header>
      <div className="divide-y divide-gray-200 dark:divide-gray-700">
        {logs.map((log) => (
          <LogRow key={`${log.id}-${log.ml}`} log={log} busy={busy}
            onEdit={(ml) => {
              // 0 removes the drink, so it asks like the bin does (and Cancel keeps it).
              if (ml <= 0 && !window.confirm(`Remove ${log.ml} ml logged at ${fmtTime(log.at)}?`)) return;
              onChange(editLog(day, log.id, ml));
            }}
            onRemove={() => { if (window.confirm(`Remove ${log.ml} ml logged at ${fmtTime(log.at)}?`)) onChange(removeLog(day, log.id)); }} />
        ))}
      </div>
    </section>
  );
}

/** Water by day, newest first: what was drunk against the goal, with edit and clear. */
export default function WaterHistory({ switcher }) {
  const [days, setDays] = useState({});
  const [goal, setGoal] = useState(waterGoalOf(null));
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(null);
  const [visible, setVisible] = useState(PAGE_SIZE);
  const [day, setDay] = useState(null); // one day, or all

  useEffect(() => onAuthStateChanged(auth, async () => {
    setLoading(true);
    loadProfile().then((p) => setGoal(waterGoalOf(p))).catch(() => {});
    setDays(await getWaterDays());
    setLoading(false);
  }), []);

  const all = useMemo(() => Object.entries(days).filter(([, d]) => d.ml > 0).sort(([a], [b]) => b.localeCompare(a)), [days]);
  const list = useMemo(() => (day ? all.filter(([date]) => date === day) : all), [all, day]);

  const save = async (date, day) => {
    setBusy(date);
    setDays((d) => ({ ...d, [date]: day }));
    await saveWaterDay(date, day);
    setBusy(null);
  };

  return (
    <Layout>
      <div className="space-y-4">
        <HistoryHeader switcher={switcher} right={<DayChip value={day} onChange={(v) => { setDay(v); setVisible(PAGE_SIZE); }} />} summary={loading ? <Skeleton className="h-3 w-16" /> : <span className="text-sm text-gray-500 dark:text-gray-400">{list.length} {list.length === 1 ? "day" : "days"}</span>} />

        {loading ? <HistorySkeleton rows={1} groups={4} />
          : all.length === 0 ? <p className="text-gray-500 dark:text-gray-400">No water logged yet. Add some from <Link to="/hydration" className="font-medium text-blue-600 dark:text-blue-400">Hydration</Link>.</p>
          : list.length === 0 ? <p className="text-gray-500 dark:text-gray-400">Nothing logged on this day.</p>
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

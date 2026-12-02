import { useEffect, useMemo, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { Pencil, Trash2, Check, X, Droplet } from "lucide-react";
import Layout from "./Layout";
import { auth } from "../utils/firebaseConfig";
import { loadProfile } from "../utils/profile";
import { getWaterDays, setWater } from "../utils/water";
import { waterGoalOf, fmtWater, waterPct } from "../utils/waterMath";

const PAGE_SIZE = 30;

const formatDay = (date) => {
  const d = new Date(`${date}T00:00:00`);
  return Number.isNaN(d.getTime()) ? date : d.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short", year: "numeric" });
};

function Row({ date, ml, goal, busy, onSave }) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(ml);
  const done = ml >= goal;

  if (editing) {
    return (
      <form className="flex items-center gap-2 bg-gray-50 p-3 dark:bg-gray-800/60"
        onSubmit={(e) => { e.preventDefault(); onSave(Math.max(0, Math.round(Number(value) || 0))); setEditing(false); }}>
        <span className="flex-1 text-sm font-medium">{formatDay(date)}</span>
        <label className="flex items-center gap-1 rounded border bg-white px-2 py-1 dark:border-gray-600 dark:bg-gray-800">
          <input type="number" min="0" step="50" inputMode="numeric" value={value} onChange={(e) => setValue(e.target.value)} aria-label="Water in ml"
            className="w-20 bg-transparent text-right focus:outline-none" />
          <span className="text-xs text-gray-500">ml</span>
        </label>
        <button type="button" onClick={() => { setValue(ml); setEditing(false); }} aria-label="Cancel" className="rounded p-2 hover:bg-gray-100 dark:hover:bg-gray-700"><X size={16} /></button>
        <button type="submit" aria-label="Save" className="rounded bg-blue-600 p-2 text-white hover:bg-blue-700"><Check size={16} /></button>
      </form>
    );
  }

  return (
    <div className="flex items-center gap-2 p-3">
      <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-lg text-white ${done ? "bg-emerald-500" : "bg-sky-500"}`} aria-hidden><Droplet size={18} /></span>
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-2">
          <span className="font-medium">{formatDay(date)}</span>
          <span className="text-sm text-gray-500 dark:text-gray-400"><b className="text-gray-800 dark:text-gray-100">{fmtWater(ml)}</b> / {fmtWater(goal)}</span>
        </div>
        <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-gray-200 dark:bg-gray-700">
          <div className={`h-full rounded-full ${done ? "bg-emerald-500" : "bg-sky-500"}`} style={{ width: `${waterPct(ml, goal)}%` }} />
        </div>
      </div>
      <button onClick={() => { setValue(ml); setEditing(true); }} disabled={busy} aria-label={`Edit water on ${formatDay(date)}`}
        className="rounded p-2 text-gray-600 hover:bg-gray-100 disabled:opacity-50 dark:text-gray-300 dark:hover:bg-gray-700"><Pencil size={16} /></button>
      <button onClick={() => { if (window.confirm(`Clear the water logged on ${formatDay(date)}?`)) onSave(0); }} disabled={busy} aria-label={`Clear water on ${formatDay(date)}`}
        className="rounded p-2 text-red-600 hover:bg-red-50 disabled:opacity-50 dark:hover:bg-red-900/30"><Trash2 size={16} /></button>
    </div>
  );
}

/** Water by day, newest first: what was drunk against the goal, with edit and clear. */
export default function WaterHistory({ switcher }) {
  const [days, setDays] = useState({});
  const [goal, setGoal] = useState(waterGoalOf(null));
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(null);
  const [visible, setVisible] = useState(PAGE_SIZE);

  useEffect(() => onAuthStateChanged(auth, async () => {
    setLoading(true);
    loadProfile().then((p) => setGoal(waterGoalOf(p))).catch(() => {});
    setDays(await getWaterDays());
    setLoading(false);
  }), []);

  const list = useMemo(() => Object.entries(days).filter(([, ml]) => ml > 0).sort(([a], [b]) => b.localeCompare(a)), [days]);

  const save = async (date, ml) => {
    setBusy(date);
    setDays((d) => ({ ...d, [date]: ml }));
    await setWater(date, ml);
    setBusy(null);
  };

  return (
    <Layout>
      <div className="space-y-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-semibold">History</h1>
            {switcher}
          </div>
          {!loading && <span className="text-sm text-gray-500 dark:text-gray-400">{list.length} {list.length === 1 ? "day" : "days"}</span>}
        </div>

        {loading ? <p className="text-gray-500 dark:text-gray-400">Loading your water…</p>
          : list.length === 0 ? <p className="text-gray-500 dark:text-gray-400">No water logged yet. Add some from the Nutrition Tracker.</p>
          : (
            <>
              <section className="divide-y divide-gray-200 overflow-hidden rounded-lg border border-gray-200 dark:divide-gray-700 dark:border-gray-700">
                {list.slice(0, visible).map(([date, ml]) => <Row key={`${date}-${ml}`} date={date} ml={ml} goal={goal} busy={busy === date} onSave={(v) => save(date, v)} />)}
              </section>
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

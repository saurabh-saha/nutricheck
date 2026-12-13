import { Link } from "react-router-dom";
import { useEffect, useMemo, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { Check, X } from "lucide-react";
import Layout from "./Layout";
import { HistorySkeleton } from "./skeletons";
import { auth } from "../utils/firebaseConfig";
import { HistoryToolbar, HistoryDayCard, HistoryRow, RowIcon, ShowMore, EmptyText, NoDay } from "./HistoryParts";
import { useHistoryDay, useHistoryQuery } from "../hooks/useHistoryDay";
import { matchesQuery } from "../utils/historyFilter";

const PAGE_SIZE = 30;

// One logged amount: edit it in place or remove it. cfg says what the amount is (ml, min).
function LogLine({ cfg, log, busy, onEdit, onRemove }) {
  const [editing, setEditing] = useState(false);
  const amount = log[cfg.field];
  const [value, setValue] = useState(amount);
  const what = `${amount} ${cfg.unit} at ${cfg.fmtTime(log.at)}`;
  if (editing) {
    return (
      <form className="flex items-center gap-2 bg-gray-50 px-3 py-2 dark:bg-gray-800/60"
        onSubmit={(e) => { e.preventDefault(); onEdit(Math.max(0, Math.round(Number(value) || 0))); setEditing(false); }}>
        <span className="flex-1 text-sm text-gray-500">{cfg.fmtTime(log.at)}</span>
        <label className="flex items-center gap-1 rounded border bg-white px-2 py-1 dark:border-gray-600 dark:bg-gray-800">
          <input type="number" min="0" step={cfg.step} inputMode="numeric" value={value} onChange={(e) => setValue(e.target.value)} aria-label={cfg.inputLabel} className="w-20 bg-transparent text-right focus:outline-none" />
          <span className="text-xs text-gray-500">{cfg.unit}</span>
        </label>
        <button type="button" onClick={() => { setValue(amount); setEditing(false); }} aria-label="Cancel" className="rounded p-1.5 hover:bg-gray-100 dark:hover:bg-gray-700"><X size={16} /></button>
        <button type="submit" aria-label="Save" className="rounded bg-blue-600 p-1.5 text-white hover:bg-blue-700"><Check size={16} /></button>
      </form>
    );
  }
  return (
    <HistoryRow icon={<RowIcon icon={cfg.icon} tone={cfg.tone} />} title={`${amount} ${cfg.unit}`} detail={cfg.fmtTime(log.at)} busy={busy}
      onEdit={() => { setValue(amount); setEditing(true); }} editLabel={`Edit ${what}`} onDelete={onRemove} deleteLabel={`Remove ${what}`} />
  );
}

/**
 * Water and meditation History: one shared list. `cfg` = { area, noun/nouns, unit, field, step, inputLabel, icon, tone, load(): {days, goal}, save, goalOf,
 * fmtTotal, editLog, removeLog, fmtTime, empty: [text, linkTo, linkText], placeholder }.
 */
export default function HabitHistory({ switcher, cfg }) {
  const [days, setDays] = useState({});
  const [goal, setGoal] = useState(cfg.defaultGoal);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(null);
  const [visible, setVisible] = useState(PAGE_SIZE);
  const [day, setDay] = useHistoryDay();
  const [query, setQuery] = useHistoryQuery();

  useEffect(() => onAuthStateChanged(auth, async () => {
    setLoading(true);
    cfg.loadGoal().then(setGoal).catch(() => {});
    setDays(await cfg.loadDays());
    setLoading(false);
  }), []); // eslint-disable-line react-hooks/exhaustive-deps

  const all = useMemo(() => Object.entries(days).filter(([, d]) => d[cfg.field] > 0).sort(([a], [b]) => b.localeCompare(a)), [days, cfg.field]);
  const list = useMemo(() => all.filter(([date, d]) => (!day || date === day) && matchesQuery(query, date, d.logs.flatMap((l) => [`${l[cfg.field]} ${cfg.unit}`, cfg.fmtTime(l.at)]))), [all, day, query, cfg]);
  const logCount = list.reduce((n, [, d]) => n + d.logs.length, 0);

  const save = async (date, d) => {
    setBusy(date);
    setDays((x) => ({ ...x, [date]: d }));
    await cfg.saveDay(date, d);
    setBusy(null);
  };
  const reset = (set) => (v) => { set(v); setVisible(PAGE_SIZE); };

  return (
    <Layout>
      <div className="space-y-4">
        <HistoryToolbar switcher={switcher} loading={loading} count={`${logCount} ${logCount === 1 ? cfg.noun : cfg.nouns}`}
          day={day} onDay={reset(setDay)} query={query} onQuery={reset(setQuery)} placeholder={cfg.placeholder} />
        {loading ? <HistorySkeleton rows={1} groups={4} />
          : all.length === 0 ? <EmptyText>{cfg.empty[0]} <Link to={cfg.empty[1]} className="font-medium text-blue-600 dark:text-blue-400">{cfg.empty[2]}</Link>.</EmptyText>
          : list.length === 0 ? (day && !query.trim() ? <NoDay text="Nothing logged on this day." onAll={() => setDay(null)} /> : <EmptyText>{`No ${cfg.nouns} match your search.`}</EmptyText>)
          : (
            <>
              {list.slice(0, visible).map(([date, d]) => (
                <HistoryDayCard key={date} date={date} summary={<><b className="font-medium text-gray-800 dark:text-gray-100">{cfg.fmtTotal(d[cfg.field])}</b> / {cfg.fmtTotal(goal)}</>}>
                  {[...d.logs].reverse().map((log) => (
                    <LogLine key={`${log.id}-${log[cfg.field]}`} cfg={cfg} log={log} busy={busy === date}
                      onEdit={(n) => {
                        // 0 removes the log, so it asks like the bin does (and Cancel keeps it).
                        if (n <= 0 && !window.confirm(`Remove ${log[cfg.field]} ${cfg.unit} logged at ${cfg.fmtTime(log.at)}?`)) return;
                        save(date, cfg.editLog(d, log.id, n));
                      }}
                      onRemove={() => { if (window.confirm(`Remove ${log[cfg.field]} ${cfg.unit} logged at ${cfg.fmtTime(log.at)}?`)) save(date, cfg.removeLog(d, log.id)); }} />
                  ))}
                </HistoryDayCard>
              ))}
              <ShowMore left={list.length - visible} onMore={() => setVisible((v) => v + PAGE_SIZE)} />
            </>
          )}
      </div>
    </Layout>
  );
}

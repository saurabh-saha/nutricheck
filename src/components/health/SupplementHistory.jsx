import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Search, Trash2 } from "lucide-react";
import Layout from "../Layout";
import AreaBadge from "../AreaBadge";
import GuestBanner from "../GuestBanner";
import { HistorySkeleton } from "../skeletons";
import { useSupplements } from "../../hooks/useSupplements";
import { auth } from "../../utils/firebaseConfig";
import { toast } from "../../hooks/use-toast";
import { fmtAmount } from "../../utils/health/supplements";
import { doseHistory, groupByDay } from "../../utils/health/supplementTracker";
import { FOOD_SUPPLEMENTS_PATH } from "../../utils/health/routes";
import { COPY } from "../../utils/health/copy";

const dayLabel = (d) => new Date(`${d}T00:00:00`).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short", year: "numeric" });
const clock = (hhmm) => (hhmm ? `${Number(hhmm.slice(0, 2))}:${hhmm.slice(3)}` : "Time not recorded");

/** History > Supplements: every dose taken, newest first, grouped by day. Name, dose, time, a "Scheduled" or "Extra" tag; delete a dose with a confirm. */
export default function SupplementHistory({ switcher }) {
  const sup = useSupplements(true);
  const [query, setQuery] = useState("");
  const signedIn = Boolean(auth.currentUser);
  const all = useMemo(() => doseHistory(sup.list), [sup.list]);
  const days = useMemo(() => groupByDay(doseHistory(sup.list, query)), [sup.list, query]);

  const remove = async (d) => {
    if (!window.confirm(`Delete the ${d.name} dose from ${dayLabel(d.date)}? This can't be undone.`)) return;
    try { await sup.tick(d.supp, d.date, false); } catch { toast({ title: "Couldn't delete the dose", description: "Please try again.", variant: "destructive" }); }
  };

  let body;
  if (!sup.loaded) body = <HistorySkeleton />;
  else if (!signedIn) body = <><GuestBanner /><p className="text-sm text-gray-600 dark:text-gray-300">Supplements are kept in your account, so sign in to see them.</p></>;
  else if (sup.failed) body = <p className="rounded-3xl bg-gray-50 p-4 text-sm dark:bg-gray-800/70">Couldn't load your supplements. Check your connection and refresh.</p>;
  else if (all.length === 0) body = <p className="rounded-3xl bg-gray-50 p-4 text-sm text-gray-600 dark:bg-gray-800/70 dark:text-gray-300">{COPY.history.empty} <Link to={FOOD_SUPPLEMENTS_PATH} className="font-semibold text-blue-600 underline dark:text-blue-400">{COPY.history.setUp}</Link></p>;
  else body = (
    <>
      <div className="relative">
        <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" aria-hidden />
        <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search by name" aria-label="Search by name" className="min-h-11 w-full rounded-2xl border border-gray-200 bg-white pl-9 pr-3 text-sm dark:border-gray-700 dark:bg-gray-900" />
      </div>
      {days.length === 0 && <p className="text-sm text-gray-500 dark:text-gray-400">Nothing matches.</p>}
      {days.map(({ date, doses }) => (
        <section key={date} aria-label={dayLabel(date)} className="space-y-1">
          <h2 className="px-1 text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">{dayLabel(date)}</h2>
          <ul className="divide-y divide-gray-100 overflow-hidden rounded-3xl bg-gray-50 dark:divide-gray-800 dark:bg-gray-800/70">
            {doses.map((d) => (
              <li key={d.id} className="flex items-center">
                <span className="min-w-0 flex-1 p-3">
                  <span className="flex items-center gap-2"><span className="min-w-0 break-words text-sm font-semibold">{d.name}</span>
                    <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${d.scheduled ? "bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-200" : "bg-teal-100 text-teal-800 dark:bg-teal-900/40 dark:text-teal-200"}`}>{d.scheduled ? COPY.history.scheduled : COPY.history.extra}</span></span>
                  <span className="block text-xs tabular-nums text-gray-500 dark:text-gray-400">{fmtAmount(d.supp.dose.amount)} {d.supp.dose.unit} · {clock(d.at)}</span>
                </span>
                <button type="button" aria-label={`Delete ${d.name} dose from ${d.date}`} onClick={() => remove(d)} className="grid h-12 w-12 shrink-0 place-items-center text-rose-600"><Trash2 size={16} /></button>
              </li>
            ))}
          </ul>
        </section>
      ))}
      <p className="text-xs text-gray-500 dark:text-gray-400">{COPY.history.window}</p>
    </>
  );

  return (
    <Layout>
      <div className="space-y-4 pb-24">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2"><AreaBadge area="supplements" /><h1 className="text-2xl font-bold">History</h1></div>
          {switcher}
        </div>
        {body}
      </div>
    </Layout>
  );
}

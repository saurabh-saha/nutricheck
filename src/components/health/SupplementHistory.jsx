import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Pill } from "lucide-react";
import Layout from "../Layout";
import { HistoryToolbar, HistoryDayCard, HistoryRow, RowIcon, ShowMore, EmptyText, NoDay } from "../HistoryParts";
import { useHistoryDay, useHistoryQuery } from "../../hooks/useHistoryDay";
import { matchesQuery } from "../../utils/historyFilter";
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
  const [query, setQuery] = useHistoryQuery();
  const [day, setDay] = useHistoryDay();
  const [visible, setVisible] = useState(30);
  const signedIn = Boolean(auth.currentUser);
  const all = useMemo(() => doseHistory(sup.list), [sup.list]);
  const filtered = useMemo(() => doseHistory(sup.list).filter((d) => (!day || d.date === day) && matchesQuery(query, d.date, [d.name, d.scheduled ? COPY.history.scheduled : COPY.history.extra])), [sup.list, query, day]);
  const days = useMemo(() => groupByDay(filtered), [filtered]);
  const pageDays = days.slice(0, visible);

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
      {days.length === 0 && (day && !query.trim() ? <NoDay text="Nothing logged on this day." onAll={() => setDay(null)} /> : <EmptyText>No doses match your search.</EmptyText>)}
      {pageDays.map(({ date, doses }) => (
        <HistoryDayCard key={date} date={date} summary={`${doses.length} ${doses.length === 1 ? "dose" : "doses"}`}>
          {doses.map((d) => (
            <HistoryRow key={d.id} icon={<RowIcon icon={Pill} tone="bg-teal-500" />} title={d.name} tag={d.scheduled ? COPY.history.scheduled : COPY.history.extra}
              detail={`${fmtAmount(d.supp.dose.amount)} ${d.supp.dose.unit} · ${clock(d.at)}`} onDelete={() => remove(d)} deleteLabel={`Delete ${d.name} dose from ${d.date}`} />
          ))}
        </HistoryDayCard>
      ))}
      <ShowMore left={days.length - visible} onMore={() => setVisible((v) => v + 30)} />
      <p className="text-xs text-gray-500 dark:text-gray-400">{COPY.history.window}</p>
    </>
  );

  return (
    <Layout>
      <div className="space-y-4 pb-24">
        <HistoryToolbar switcher={switcher} loading={!sup.loaded} count={`${filtered.length} ${filtered.length === 1 ? "dose" : "doses"}`}
          day={day} onDay={(v) => { setDay(v); setVisible(30); }} query={query} onQuery={(v) => { setQuery(v); setVisible(30); }} placeholder="Search supplements or dates (e.g. 2026-11)" />
        {body}
      </div>
    </Layout>
  );
}

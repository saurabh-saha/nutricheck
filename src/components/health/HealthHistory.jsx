import { Link } from "react-router-dom";
import { useMemo, useState } from "react";
import { HeartPulse } from "lucide-react";
import Layout from "../Layout";
import { HistoryToolbar, HistoryDayCard, HistoryRow, RowIcon, ShowMore, NoDay } from "../HistoryParts";
import { useHistoryDay, useHistoryQuery } from "../../hooks/useHistoryDay";
import { matchesQuery } from "../../utils/historyFilter";
import GuestBanner from "../GuestBanner";
import { HistorySkeleton } from "../skeletons";
import ReportReview from "./ReportReview";
import { useHealth } from "../../hooks/useHealth";
import { toast } from "../../hooks/use-toast";
import { saveReport, deleteReport } from "../../utils/health/store";
import { HEALTH_PATH } from "../../utils/health/routes";

const fmt = (d) => new Date(`${d}T00:00:00`).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short", year: "numeric" });

/** History > Health: just the saved reports, newest first. Tap one to see (and correct) its results, delete one with a confirm. */
export default function HealthHistory({ switcher }) {
  const health = useHealth();
  const { loaded, signedIn, consented, reports, failed } = health;
  const [open, setOpen] = useState(null);
  const [saving, setSaving] = useState(false);
  const [day, setDay] = useHistoryDay();
  const [query, setQuery] = useHistoryQuery();
  const [visible, setVisible] = useState(30);
  const shown = useMemo(() => (reports || []).filter((r) => (!day || r.date === day) && matchesQuery(query, r.date, [r.lab || "", `${r.markers.length} results`])), [reports, day, query]);
  const days = useMemo(() => {
    const m = new Map();
    shown.slice(0, visible).forEach((r) => { if (!m.has(r.date)) m.set(r.date, []); m.get(r.date).push(r); });
    return [...m.entries()];
  }, [shown, visible]);

  const guard = async (fn, fail) => { try { await fn(); } catch { toast({ title: fail, description: "Please try again.", variant: "destructive" }); } };
  const remove = (r) => {
    if (!window.confirm(`Delete the report from ${fmt(r.date)} (${r.markers.length} results)? This can't be undone.`)) return;
    guard(async () => { await deleteReport(r.id); await health.reload(); }, "Couldn't delete the report");
  };
  const save = async (report) => {
    setSaving(true);
    await guard(async () => { await saveReport({ ...report, id: open.id, createdAt: open.createdAt }); setOpen(null); await health.reload(); toast({ title: "Report saved" }); }, "Couldn't save the report");
    setSaving(false);
  };

  let body;
  if (!loaded) body = <HistorySkeleton />;
  else if (!signedIn) body = <><GuestBanner /><p className="text-sm text-gray-600 dark:text-gray-300">Health reports are kept in your account, so sign in to see them.</p></>;
  else if (failed) body = <p className="rounded-3xl bg-gray-50 p-4 text-sm dark:bg-gray-800/70">Couldn't load your reports. Check your connection and refresh.</p>;
  else if (!consented || reports.length === 0) body = <p className="rounded-3xl bg-gray-50 p-4 text-sm text-gray-600 dark:bg-gray-800/70 dark:text-gray-300">No saved reports yet. Add a report in <Link to={HEALTH_PATH} className="font-semibold text-blue-600 underline dark:text-blue-400">Health</Link>.</p>;
  else if (shown.length === 0) body = day && !query.trim() ? <NoDay text="Nothing saved on this day." onAll={() => setDay(null)} /> : <p className="text-gray-500 dark:text-gray-400">No reports match your search.</p>;
  else body = (
    <>
      {days.map(([date, rs]) => (
        <HistoryDayCard key={date} date={date} summary={`${rs.length} ${rs.length === 1 ? "report" : "reports"}`}>
          {rs.map((r) => {
            const out = r.markers.filter((m) => m.flag === "low" || m.flag === "high").length;
            return <HistoryRow key={r.id} icon={<RowIcon icon={HeartPulse} tone="bg-rose-500" />} title={r.lab || "Lab report"} tag="Report"
              detail={`${r.markers.length} results · ${out} out of range`} onEdit={() => setOpen(r)} editLabel={`Open report from ${r.date}`} onDelete={() => remove(r)} deleteLabel={`Delete report from ${r.date}`} />;
          })}
        </HistoryDayCard>
      ))}
      <ShowMore left={shown.length - visible} onMore={() => setVisible((v) => v + 30)} />
    </>
  );

  return (
    <Layout>
      <div className="space-y-4 pb-24">
        <HistoryToolbar switcher={switcher} loading={!loaded} count={`${shown.length} ${shown.length === 1 ? "report" : "reports"}`}
          day={day} onDay={(v) => { setDay(v); setVisible(30); }} query={query} onQuery={(v) => { setQuery(v); setVisible(30); }} placeholder="Search reports or dates (e.g. 2026-11)" />
        {body}
      </div>
      {open && <ReportReview key={open.id} open draft={open} saving={saving} onClose={() => setOpen(null)} onSave={save} />}
    </Layout>
  );
}

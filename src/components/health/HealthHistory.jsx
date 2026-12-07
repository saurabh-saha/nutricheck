import { Link } from "react-router-dom";
import { useState } from "react";
import { Trash2, ChevronRight } from "lucide-react";
import Layout from "../Layout";
import AreaBadge from "../AreaBadge";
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
  else if (!consented || reports.length === 0) body = <p className="rounded-3xl bg-gray-50 p-4 text-sm text-gray-600 dark:bg-gray-800/70 dark:text-gray-300">No saved reports yet. Add results in <Link to={HEALTH_PATH} className="font-semibold text-blue-600 underline dark:text-blue-400">Profile, Health</Link>.</p>;
  else body = (
    <ul className="divide-y divide-gray-100 overflow-hidden rounded-3xl bg-gray-50 dark:divide-gray-800 dark:bg-gray-800/70">
      {reports.map((r) => {
        const out = r.markers.filter((m) => m.flag === "low" || m.flag === "high").length;
        return (
          <li key={r.id} className="flex items-center">
            <button type="button" onClick={() => setOpen(r)} className="flex min-h-14 min-w-0 flex-1 items-center gap-2 p-3 text-left">
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold">{fmt(r.date)}</span>
                <span className="block text-xs text-gray-500 tabular-nums dark:text-gray-400">{r.lab ? `${r.lab} · ` : ""}{r.markers.length} results · {out} out of range</span>
              </span>
              <ChevronRight size={16} className="shrink-0 text-gray-400" aria-hidden />
            </button>
            <button type="button" aria-label={`Delete report from ${r.date}`} onClick={() => remove(r)} className="grid h-12 w-12 shrink-0 place-items-center text-rose-600"><Trash2 size={16} /></button>
          </li>
        );
      })}
    </ul>
  );

  return (
    <Layout>
      <div className="space-y-4 pb-24">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2"><AreaBadge area="health" /><h1 className="text-2xl font-bold">History</h1></div>
          {switcher}
        </div>
        {body}
      </div>
      {open && <ReportReview key={open.id} open draft={open} saving={saving} onClose={() => setOpen(null)} onSave={save} />}
    </Layout>
  );
}

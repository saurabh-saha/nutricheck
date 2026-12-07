import { useEffect, useState } from "react";
import { useSearchParams, useNavigate, Link } from "react-router-dom";
import { Plus } from "lucide-react";
import Layout from "../components/Layout";
import AreaBadge from "../components/AreaBadge";
import AreaMeta from "../components/AreaMeta";
import GuestBanner from "../components/GuestBanner";
import ConsentCard from "../components/health/ConsentCard";
import ReportReview from "../components/health/ReportReview";
import PasteResults from "../components/health/PasteResults";
import MarkerSheet from "../components/health/MarkerSheet";
import ReportStreakPill from "../components/health/ReportStreakPill";
import StreakSheet from "../components/health/StreakSheet";
import { useHealthGoals } from "../hooks/useHealthGoals";
import DoctorQuestions from "../components/health/DoctorQuestions";
import Disclaimer from "../components/health/Disclaimer";
import { SevereLines } from "../components/health/FoodFocus";
import { EmptyHealth, ResultsTab } from "../components/health/HealthViews";
import { Skeleton, SkeletonRegion } from "../components/ui/skeleton";
import { useHealth } from "../hooks/useHealth";
import { toast } from "../hooks/use-toast";
import { getTodayDate } from "../utils/nutritionTracker";
import { cycleStatus, cleanInterval } from "../utils/health/reportCycle";
import { HISTORY_HEALTH_PATH, HEALTH_GOALS_PATH, foodLink } from "../utils/health/routes";
import { giveConsent, saveReport } from "../utils/health/store";

const sheetCard = "rounded-3xl bg-gray-50 p-4 dark:bg-gray-800/70";
const fmtDate = (d) => new Date(`${d}T00:00:00`).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });

/**
 * Health, as its own area: the numbers only. Out-of-range results first, grouped, with a plain explainer for each; a severe result stays on top;
 * questions to bring to the doctor. Food guidance and supplements live in the Food tab of Goals.
 */
export default function Health() {
  const health = useHealth();
  const { loaded, signedIn, consented, reports, markers, guidance, failed } = health;
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const [pasting, setPasting] = useState(false);
  const [draft, setDraft] = useState(null); // { id?, date, lab, markers } being reviewed
  const [saving, setSaving] = useState(false);
  const [explain, setExplain] = useState(null); // the result whose explainer is open
  const [streakOpen, setStreakOpen] = useState(false);
  const goals = useHealthGoals(loaded && signedIn && consented && reports.length > 0); // holds the reminder interval
  const months = cleanInterval(goals.saved.intervalMonths);
  const today = getTodayDate();

  const guard = async (fn, fail) => { try { await fn(); } catch { toast({ title: fail, description: "Please try again.", variant: "destructive" }); } };

  // "Edit this value": open the report that value came from (also reached from other pages as ?edit=<report id>).
  const editReport = (id) => { const r = reports.find((x) => x.id === id); if (r) setDraft(r); };
  const editMarker = (m) => editReport(m.reportId);
  const wanted = params.get("edit");
  useEffect(() => {
    if (wanted && reports.length) { editReport(wanted); setParams((p) => { const n = new URLSearchParams(p); n.delete("edit"); return n; }, { replace: true }); }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wanted, reports]);

  const review = (r) => { setPasting(false); setDraft({ date: r.date || today, lab: r.lab, markers: r.markers }); };
  const manual = () => { setPasting(false); setDraft({ date: today, lab: null, markers: [] }); };
  const onSave = async (report) => {
    setSaving(true);
    await guard(async () => {
      await saveReport({ ...report, id: draft?.id, createdAt: draft?.createdAt });
      setDraft(null);
      await health.reload();
      toast({ title: "Report saved" });
    }, "Couldn't save the report");
    setSaving(false);
  };

  const dates = reports.map((r) => r.date);
  const cycle = cycleStatus(dates, today, months);
  const outN = markers.filter((m) => m.flag === "low" || m.flag === "high").length;

  let body, ready = false;
  if (!loaded) body = <SkeletonRegion as="section" label="Loading health" className={`${sheetCard} space-y-3`}><Skeleton className="h-5 w-40" /><Skeleton className="h-24 w-full rounded-2xl" /></SkeletonRegion>;
  else if (!signedIn) body = <><GuestBanner /><p className="text-sm text-gray-600 dark:text-gray-300">Health reports are kept in your account, never on this device, so sign in to use them.</p></>;
  else if (failed) body = <p className={sheetCard}>Couldn't load your health data. Check your connection and refresh.</p>;
  else if (!consented) body = <ConsentCard onAgree={async () => { await guard(giveConsent, "Couldn't save your choice"); await health.reload(); }} />;
  else if (reports.length === 0) body = <EmptyHealth onAdd={() => setPasting(true)} />;
  else {
    ready = true;
    body = (
      <>
        <SevereLines notices={guidance.notices} onEdit={editMarker} />
        <section className={`${sheetCard} space-y-2`}>
          <p className="text-sm"><b className="text-2xl tabular-nums">{outN}</b> <span className="text-gray-600 dark:text-gray-300">out of range · {markers.length - outN} other results</span></p>
          <p className="text-xs text-gray-500 dark:text-gray-400">Latest report {fmtDate(reports[0].date)}. Next report {cycle.label}{cycle.due ? ` (${fmtDate(cycle.due)})` : ""}.</p>
          <button type="button" onClick={() => setPasting(true)} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-rose-500 px-4 text-sm font-semibold text-white active:scale-[0.98]"><Plus size={16} aria-hidden /> Add report</button>
        </section>
        <ResultsTab markers={markers} notices={guidance.notices} onOpen={setExplain} />
        <DoctorQuestions guidance={guidance} markers={markers} lastDate={reports[0].date} />
        <Link to={foodLink()} className="flex min-h-11 items-center justify-between rounded-2xl bg-gray-50 px-4 text-sm font-semibold dark:bg-gray-800/70">Food ideas from your results <span className="text-blue-600 dark:text-blue-400">Open →</span></Link>
      </>
    );
  }

  return (
    <Layout>
      <div className="space-y-3 pb-24">
        <div className="flex items-center gap-2"><AreaBadge area="health" /><h1 className="text-2xl font-bold">Health</h1></div>
        {ready && <div className="-mt-1"><AreaMeta historyTo={HISTORY_HEALTH_PATH} goalTo={HEALTH_GOALS_PATH} streakNode={<ReportStreakPill dates={dates} today={today} months={months} onOpen={() => setStreakOpen(true)} />} /></div>}
        {body}
        <Disclaimer />
      </div>
      {streakOpen && <StreakSheet dates={dates} today={today} months={months} onMonths={(n) => guard(() => goals.update((s) => ({ ...s, intervalMonths: n })), "Couldn't save that")} onAdd={() => setPasting(true)} onClose={() => setStreakOpen(false)} />}
      {explain && <MarkerSheet row={explain} reports={reports} guidance={guidance} onClose={() => setExplain(null)} onEdit={(m) => { setExplain(null); editMarker(m); }} onGoFood={() => { setExplain(null); navigate(foodLink()); }} />}
      {pasting && <PasteResults open onClose={() => setPasting(false)} onParsed={review} onManual={manual} />}
      {draft && <ReportReview key={draft.id || "new"} open draft={draft} saving={saving} onClose={() => setDraft(null)} onSave={onSave} />}
    </Layout>
  );
}

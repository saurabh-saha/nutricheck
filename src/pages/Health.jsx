import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useNavigate, useLocation, useSearchParams, Link } from "react-router-dom";
import { Plus, ChevronLeft } from "lucide-react";
import Layout from "../components/Layout";
import AreaBadge from "../components/AreaBadge";
import GuestBanner from "../components/GuestBanner";
import ConsentCard from "../components/health/ConsentCard";
import ReportReview from "../components/health/ReportReview";
import PasteResults from "../components/health/PasteResults";
import MarkerSheet from "../components/health/MarkerSheet";
import Disclaimer from "../components/health/Disclaimer";
import { EmptyHealth, DeleteAllLink, ResultsTab, FoodTab, DoctorTab } from "../components/health/HealthViews";
import { Skeleton, SkeletonRegion } from "../components/ui/skeleton";
import { useHealth } from "../hooks/useHealth";
import { useFoodLog } from "../hooks/useFoodLog";
import { getTodayDate, getDefaultIntake } from "../utils/nutritionTracker";
import { useIntake } from "../context/ProfileContext";
import { dayExtras, extraTargets } from "../utils/nutrientExtras";
import { inSentence } from "../utils/health/markers";
import { toast } from "../hooks/use-toast";
import { TABS, pickTab, tabFromUrl, rememberTab, NUTRITION_PATH, HISTORY_HEALTH_PATH } from "../utils/health/routes";
import { healthStatus } from "../utils/health/summary";
import { giveConsent, saveReport, deleteAllHealthData } from "../utils/health/store";

const today = () => new Date().toISOString().slice(0, 10);
const sheetCard = "rounded-3xl bg-gray-50 p-4 dark:bg-gray-800/70";

export default function Health() {
  const health = useHealth();
  const { loaded, signedIn, consented, reports, markers, guidance, failed } = health;
  const navigate = useNavigate();
  // Today's sugar, saturated fat and omega-3 (from the food log) for the food focus rows about them.
  const { history: log } = useFoodLog();
  const { recommendedIntake } = useIntake();
  const todayLog = { day: dayExtras(log.filter((e) => e.date === getTodayDate())), targets: extraTargets({ calories: (recommendedIntake || getDefaultIntake()).calories, sex: health.person?.sex, markers: health.markers, nameOf: (m) => inSentence(m.name) }) };
  const location = useLocation();
  const [params, setParams] = useSearchParams();
  const [tab, setTab] = useState(() => pickTab(location));
  const [highlight, setHighlight] = useState(null);
  const [explain, setExplain] = useState(null); // the result whose explainer is open
  const [openFocus, setOpenFocus] = useState(null);
  const [pasting, setPasting] = useState(false);
  const [draft, setDraft] = useState(null); // { id?, date, lab, markers } being reviewed
  const [saving, setSaving] = useState(false);
  const [top, setTop] = useState(64); // the app header's height, so the tab bar sticks right under it
  const scrolls = useRef({}); // tab id -> scroll position, kept per tab

  const guard = async (fn, fail) => { try { await fn(); } catch { toast({ title: fail, description: "Please try again.", variant: "destructive" }); } };
  useLayoutEffect(() => { setTop(document.querySelector("header")?.offsetHeight || 64); }, []);

  // Switch tab: remember where this one was scrolled to, keep the choice in the URL and for next time, restore the new one's position.
  const go = useCallback((id, { keepScroll = false } = {}) => {
    scrolls.current[tab] = window.scrollY;
    setTab(id);
    rememberTab(id);
    setParams((p) => { const n = new URLSearchParams(p); n.set("tab", id); return n; }, { replace: true });
    if (!keepScroll) requestAnimationFrame(() => window.scrollTo(0, scrolls.current[id] || 0));
  }, [tab, setParams]);

  // A link from elsewhere (?tab=… or #food-focus / #doctor-notes) opens its tab and highlights its section.
  const hash = location.hash.replace(/^#/, "");
  useEffect(() => {
    const want = tabFromUrl({ search: location.search, hash: location.hash });
    if (want && want !== tab) { setTab(want); rememberTab(want); }
    if (!hash) return;
    const t = setTimeout(() => {
      const el = document.getElementById(hash);
      if (el) { el.scrollIntoView({ block: "start", behavior: "smooth" }); setHighlight(hash); setTimeout(() => setHighlight(null), 2200); }
    }, 60);
    return () => clearTimeout(t);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hash, location.search]);
  useEffect(() => { rememberTab(tab); }, [tab]);

  // "Edit this value": open the report that value came from (also reached from Nutrition as ?edit=<report id>).
  const editReport = (id) => { const r = reports.find((x) => x.id === id); if (r) setDraft(r); };
  const editMarker = (m) => editReport(m.reportId);
  const wanted = params.get("edit");
  useEffect(() => {
    if (wanted && reports.length) { editReport(wanted); setParams((p) => { const n = new URLSearchParams(p); n.delete("edit"); return n; }, { replace: true }); }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wanted, reports]);

  const review = (r) => { setPasting(false); setDraft({ date: r.date || today(), lab: r.lab, markers: r.markers }); };
  const manual = () => { setPasting(false); setDraft({ date: today(), lab: null, markers: [] }); };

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
  const wipe = () => {
    if (!window.confirm("Delete ALL your health data: every report and your consent? This can't be undone.")) return;
    guard(async () => { await deleteAllHealthData(); await health.reload(); toast({ title: "Health data deleted" }); }, "Couldn't delete your health data");
  };
  // Add a suggested food: the Nutrition page opens its add sheet pre-filled (the same flow as its suggested fixes).
  const addFood = (fix) => navigate(NUTRITION_PATH, { state: { healthAdd: fix } });

  let body, showTabs = false;
  if (!loaded) {
    body = <SkeletonRegion as="section" label="Loading health" className={`${sheetCard} space-y-3`}><Skeleton className="h-5 w-40" /><Skeleton className="h-24 w-full rounded-2xl" /></SkeletonRegion>;
  } else if (!signedIn) {
    body = <><GuestBanner /><p className="text-sm text-gray-600 dark:text-gray-300">Health reports are kept in your account, never on this device, so sign in to use them.</p></>;
  } else if (failed) {
    body = <p className={sheetCard}>Couldn't load your health data. Check your connection and refresh.</p>;
  } else if (!consented) {
    body = <ConsentCard onAgree={async () => { await guard(giveConsent, "Couldn't save your choice"); await health.reload(); }} />;
  } else if (reports.length === 0) {
    body = <EmptyHealth onAdd={() => setPasting(true)} onDeleteAll={wipe} />;
  } else {
    showTabs = true;
    body = (
      <>
        {tab === "results" && <ResultsTab markers={markers} notices={guidance.notices} onOpen={setExplain} />}
        {tab === "food" && <FoodTab guidance={guidance} onAdd={addFood} openId={openFocus} today={todayLog} />}
        {tab === "doctor" && <DoctorTab guidance={guidance} onEdit={editMarker} onOpen={setExplain} highlight={highlight} />}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
          <Link to={HISTORY_HEALTH_PATH} className="flex min-h-10 items-center text-sm font-medium text-blue-600 dark:text-blue-400">Saved reports ({reports.length}) in History</Link>
          <DeleteAllLink onClick={wipe} />
        </div>
      </>
    );
  }

  return (
    <Layout>
      <div className="space-y-3 pb-24">
        <div>
          <Link to="/profile" className="mb-1 flex items-center gap-1 text-sm font-medium text-blue-600 dark:text-blue-400"><ChevronLeft size={16} /> Your goals</Link>
          <div className="flex items-center gap-2"><AreaBadge area="health" /><h1 className="text-2xl font-bold">Health</h1></div>
          {showTabs && <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">{healthStatus(reports, guidance)}</p>}
        </div>
        {showTabs && (
          <nav aria-label="Health sections" className="sticky z-30 -mx-4 border-b border-gray-200 bg-white/95 px-4 backdrop-blur dark:border-gray-700 dark:bg-gray-900/95" style={{ top }}>
            <div role="tablist" className="flex gap-1 overflow-x-auto py-1.5 [scrollbar-width:none]">
              {TABS.map((t) => (
                <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} onClick={() => go(t.id)}
                  className={`min-h-11 shrink-0 rounded-full px-3.5 text-sm font-medium ${tab === t.id ? "bg-rose-500 text-white" : "text-gray-600 dark:text-gray-300"}`}>{t.label}</button>
              ))}
            </div>
          </nav>
        )}
        {body}
        <Disclaimer />
      </div>

      {showTabs && (
        <button type="button" onClick={() => setPasting(true)}
          className="fixed bottom-[calc(4.5rem+env(safe-area-inset-bottom))] right-4 z-30 flex min-h-12 items-center gap-2 rounded-full bg-rose-500 py-3 pl-4 pr-5 text-base font-semibold text-white shadow-xl shadow-rose-500/30 active:scale-95 sm:right-8"><Plus size={20} aria-hidden /> Add results</button>
      )}
      {explain && <MarkerSheet row={explain} reports={reports} guidance={guidance} onClose={() => setExplain(null)} onEdit={(m) => { setExplain(null); editMarker(m); }} onGoFood={(id) => { setExplain(null); setOpenFocus(id); go("food"); }} />}
      {pasting && <PasteResults open onClose={() => setPasting(false)} onParsed={review} onManual={manual} />}
      {draft && <ReportReview key={draft.id || "new"} open draft={draft} saving={saving} onClose={() => setDraft(null)} onSave={onSave} />}
    </Layout>
  );
}

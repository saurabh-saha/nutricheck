import { useEffect, useState } from "react";
import { useSearchParams, useLocation } from "react-router-dom";
import { ClipboardPaste, PencilLine, Trash2, UserPlus, ArrowUp, ArrowDown, Minus } from "lucide-react";
import Layout from "../components/Layout";
import AreaBadge from "../components/AreaBadge";
import GuestBanner from "../components/GuestBanner";
import Sparkline from "../components/Sparkline";
import ConsentCard from "../components/health/ConsentCard";
import ReportReview from "../components/health/ReportReview";
import Disclaimer from "../components/health/Disclaimer";
import FoodFocus from "../components/health/FoodFocus";
import { FOOD_FOCUS_ID, DOCTOR_NOTES_ID } from "../utils/health/routes";
import { Skeleton, SkeletonRegion } from "../components/ui/skeleton";
import { useHealth } from "../hooks/useHealth";
import { toast } from "../hooks/use-toast";
import PasteResults from "../components/health/PasteResults";
import { trendOf } from "../utils/health/markers";
import { giveConsent, saveReport, deleteReport, savePerson, deletePerson, deleteAllHealthData } from "../utils/health/store";

const FLAG = { low: "text-amber-600 dark:text-amber-400", high: "text-rose-600 dark:text-rose-400", normal: "text-emerald-600 dark:text-emerald-400", unknown: "text-gray-500" };
const today = () => new Date().toISOString().slice(0, 10);
const sheetCard = "rounded-3xl bg-gray-50 p-4 dark:bg-gray-800/70";

function Trend({ reports, marker, notice }) {
  const t = trendOf(reports, marker.key);
  const Arrow = t.direction === "up" ? ArrowUp : t.direction === "down" ? ArrowDown : Minus;
  return (
    <li className="flex items-center gap-3 rounded-2xl bg-white p-2.5 dark:bg-gray-900/60">
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium">{marker.name}</span>
        <span className="block text-xs text-gray-500 dark:text-gray-400">
          {marker.low != null || marker.high != null ? `Usual ${marker.low ?? "…"} to ${marker.high ?? "…"} ${marker.unit}` : "No range given"}
        </span>
        {notice && <span className={`mt-0.5 inline-block rounded-full px-2 py-0.5 text-[11px] font-medium ${notice.level === "severe" ? "bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-200" : "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200"}`}>{notice.level === "severe" ? "Talk to a doctor soon" : notice.level === "check" ? "Check this value" : "Worth mentioning to your doctor"}</span>}
      </span>
      {t.points.length > 1 && <Sparkline values={t.points.map((p) => p.value)} verdict="none" width={64} height={26} />}
      <span className="text-right">
        <span className={`block text-sm font-semibold ${FLAG[marker.flag]}`}>{marker.value} <span className="text-xs font-normal">{marker.unit}</span></span>
        <span className="flex items-center justify-end gap-0.5 text-xs capitalize text-gray-500 dark:text-gray-400">
          {t.direction && <Arrow size={11} aria-label={t.direction === "same" ? "no change" : t.direction} />}{marker.flag === "unknown" ? "" : marker.flag}
        </span>
      </span>
    </li>
  );
}

export default function Health() {
  const health = useHealth();
  const { loaded, signedIn, consented, people, person, reports, markers, guidance, failed } = health;
  const [pasting, setPasting] = useState(false);
  const [draft, setDraft] = useState(null); // { id?, date, lab, markers } being reviewed
  const [saving, setSaving] = useState(false);
  const [newName, setNewName] = useState(null); // null = closed

  const guard = async (fn, fail) => { try { await fn(); } catch { toast({ title: fail, description: "Please try again.", variant: "destructive" }); } };

  // "Edit this value": open the report that value came from (also reached from Nutrition as /health?edit=<report id>).
  const [params, setParams] = useSearchParams();
  // Arriving with #food-focus or #doctor-notes (from the Nutrition card): open that section, scroll to it, and highlight it for a moment.
  const { hash } = useLocation();
  const arrived = hash ? hash.slice(1) : null;
  const [highlight, setHighlight] = useState(null);
  const ready = loaded && consented && (guidance.cards.length > 0 || guidance.notices.length > 0);
  useEffect(() => {
    if (!ready || !arrived) return;
    const el = document.getElementById(arrived);
    if (!el) return;
    el.scrollIntoView({ block: "start", behavior: "smooth" });
    setHighlight(arrived);
    const t = setTimeout(() => setHighlight(null), 2200);
    return () => clearTimeout(t);
  }, [ready, arrived]);
  const editReport = (id) => { const r = reports.find((x) => x.id === id); if (r) setDraft(r); };
  const editMarker = (m) => editReport(m.reportId);
  const wanted = params.get("edit");
  useEffect(() => {
    if (wanted && reports.length) { editReport(wanted); setParams({}, { replace: true }); }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wanted, reports]);
  const review = (r) => { setPasting(false); setDraft({ date: r.date || today(), lab: r.lab, markers: r.markers }); };

  const onSave = async (report) => {
    setSaving(true);
    await guard(async () => {
      await saveReport(person.id, { ...report, id: draft?.id, createdAt: draft?.createdAt });
      setDraft(null);
      await health.reload();
      toast({ title: "Report saved" });
    }, "Couldn't save the report");
    setSaving(false);
  };

  const removeReport = (r) => {
    if (!window.confirm(`Delete the report from ${r.date}? This can't be undone.`)) return;
    guard(async () => { await deleteReport(person.id, r.id); await health.reload(); }, "Couldn't delete the report");
  };
  const removePerson = () => {
    if (!window.confirm(`Delete ${person.name}'s reports${person.id === "me" ? "" : " and remove them from your list"}? This can't be undone.`)) return;
    guard(async () => { await deletePerson(person.id); health.choose("me"); }, "Couldn't delete that");
  };
  const wipe = () => {
    if (!window.confirm("Delete ALL your health data: every report, every person and your consent? This can't be undone.")) return;
    guard(async () => { await deleteAllHealthData(); await health.reload(); toast({ title: "Health data deleted" }); }, "Couldn't delete your health data");
  };
  const addPerson = () => guard(async () => {
    const p = await savePerson({ name: newName });
    setNewName(null);
    health.choose(p.id);
  }, "Couldn't add that person");

  let body;
  if (!loaded) {
    body = <SkeletonRegion as="section" label="Loading health" className={`${sheetCard} space-y-3`}><Skeleton className="h-5 w-40" /><Skeleton className="h-24 w-full rounded-2xl" /></SkeletonRegion>;
  } else if (!signedIn) {
    body = <><GuestBanner /><p className="text-sm text-gray-600 dark:text-gray-300">Health reports are kept in your account, never on this device, so sign in to use them.</p></>;
  } else if (failed) {
    body = <p className={sheetCard}>Couldn't load your health data. Check your connection and refresh.</p>;
  } else if (!consented) {
    body = <ConsentCard onAgree={async () => { await guard(giveConsent, "Couldn't save your choice"); await health.reload(); }} />;
  } else {
    body = (
      <>
        <div className="flex flex-wrap items-center gap-1.5" role="radiogroup" aria-label="Person">
          {people.map((p) => (
            <button key={p.id} type="button" role="radio" aria-checked={p.id === person?.id} onClick={() => health.choose(p.id)}
              className={`min-h-10 rounded-full px-4 text-sm font-medium ${p.id === person?.id ? "bg-rose-500 text-white" : "bg-gray-100 dark:bg-gray-800"}`}>{p.name}</button>
          ))}
          {newName === null
            ? <button type="button" onClick={() => setNewName("")} className="flex min-h-10 items-center gap-1 rounded-full px-3 text-sm text-gray-600 dark:text-gray-300"><UserPlus size={16} /> Add person</button>
            : <form onSubmit={(e) => { e.preventDefault(); if (newName.trim()) addPerson(); }} className="flex gap-1">
                <input autoFocus aria-label="Name" value={newName} maxLength={30} onChange={(e) => setNewName(e.target.value)} placeholder="Name" className="min-h-10 w-32 rounded-full border border-gray-200 bg-white px-3 text-sm dark:border-gray-700 dark:bg-gray-900" />
                <button type="submit" disabled={!newName.trim()} className="min-h-10 rounded-full bg-rose-500 px-3 text-sm font-medium text-white disabled:opacity-50">Add</button>
              </form>}
        </div>

        <section className={`${sheetCard} space-y-2`}>
          <h2 className="font-semibold">Add lab results{person ? ` for ${person.name}` : ""}</h2>
          <p className="text-xs text-gray-500 dark:text-gray-400">Paste your results (best in the standard format from ChatGPT or any assistant), or type them in. You review every value before it is saved. Pasted text is read on your device; only if you choose "Send to our AI" is it sent to our AI model.</p>
          <button type="button" onClick={() => setPasting(true)} className="flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl bg-rose-500 px-4 text-sm font-semibold text-white">
            <ClipboardPaste size={16} /> Paste results
          </button>
          <button type="button" onClick={() => setDraft({ date: today(), lab: null, markers: [] })} className="flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl text-sm font-medium text-gray-700 dark:text-gray-200"><PencilLine size={16} /> Add results by hand</button>
        </section>


        {(guidance.cards.length > 0 || guidance.notices.length > 0) && <section id={FOOD_FOCUS_ID} style={{ scrollMarginTop: "5rem" }} className={`${sheetCard} space-y-2 transition ${highlight === FOOD_FOCUS_ID ? "ring-2 ring-amber-400" : ""}`}><h2 className="font-semibold">Food focus</h2><FoodFocus guidance={guidance} onEdit={editMarker} arrived={arrived} highlight={highlight} /></section>}

        {markers.length > 0 && (
          <section className={`${sheetCard} space-y-2`}>
            <h2 className="font-semibold">Latest results</h2>
            <ul className="space-y-1.5">{markers.map((m) => <Trend key={m.key + m.name} reports={reports} marker={m} notice={guidance.notices.find((n) => n.marker === m) || null} />)}</ul>
          </section>
        )}

        <section className={`${sheetCard} space-y-2`}>
          <h2 className="font-semibold">Saved reports</h2>
          {reports.length === 0 && <p className="text-sm text-gray-500 dark:text-gray-400">None yet. Upload one above.</p>}
          <ul className="space-y-1.5">
            {reports.map((r) => (
              <li key={r.id} className="flex items-center gap-2 rounded-2xl bg-white p-2.5 dark:bg-gray-900/60">
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium">{new Date(`${r.date}T00:00:00`).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}</span>
                  <span className="block text-xs text-gray-500 dark:text-gray-400">{r.markers.length} results · {r.markers.filter((m) => m.flag === "low" || m.flag === "high").length} outside range{r.lab ? ` · ${r.lab}` : ""}</span>
                </span>
                <button type="button" aria-label={`Edit report from ${r.date}`} onClick={() => setDraft(r)} className="grid h-10 w-10 place-items-center rounded-full active:bg-gray-100 dark:active:bg-gray-800"><PencilLine size={16} /></button>
                <button type="button" aria-label={`Delete report from ${r.date}`} onClick={() => removeReport(r)} className="grid h-10 w-10 place-items-center rounded-full text-rose-600 active:bg-gray-100 dark:active:bg-gray-800"><Trash2 size={16} /></button>
              </li>
            ))}
          </ul>
        </section>

        <section className={`${sheetCard} space-y-2`}>
          <h2 className="font-semibold">Your data</h2>
          {person && (
            <label className="flex items-center justify-between gap-2 text-sm">Sex (sets reference food targets)
              <select value={person.sex || ""} onChange={(e) => guard(async () => { await savePerson({ ...person, sex: e.target.value || null }); await health.reload(); }, "Couldn't save that")}
                className="min-h-10 rounded-xl border border-gray-200 bg-white px-2 dark:border-gray-700 dark:bg-gray-900"><option value="">Not set</option><option value="male">Male</option><option value="female">Female</option></select>
            </label>
          )}
          {person && <button type="button" onClick={removePerson} className="min-h-10 w-full rounded-2xl text-sm font-medium text-rose-600">Delete {person.name}'s reports{person.id === "me" ? "" : " and remove"}</button>}
          <button type="button" onClick={wipe} className="min-h-11 w-full rounded-2xl border border-rose-300 text-sm font-semibold text-rose-700 dark:border-rose-800 dark:text-rose-300">Delete all my health data</button>
        </section>
      </>
    );
  }

  return (
    <Layout>
      <div className="space-y-4 pb-24">
        <div className="flex items-center gap-2"><AreaBadge area="health" /><h1 className="text-2xl font-bold">Health reports</h1></div>
        {body}
        <Disclaimer />
      </div>
      {pasting && <PasteResults open onClose={() => setPasting(false)} onParsed={review} />}
      {draft && <ReportReview key={draft.id || "new"} open draft={draft} saving={saving} onClose={() => setDraft(null)} onSave={onSave} />}
    </Layout>
  );
}

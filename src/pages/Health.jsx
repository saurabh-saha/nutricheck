import { useRef, useState } from "react";
import { Upload, PencilLine, Trash2, UserPlus, ArrowUp, ArrowDown, Minus } from "lucide-react";
import Layout from "../components/Layout";
import AreaBadge from "../components/AreaBadge";
import GuestBanner from "../components/GuestBanner";
import Sparkline from "../components/Sparkline";
import ConsentCard from "../components/health/ConsentCard";
import ReportReview from "../components/health/ReportReview";
import Disclaimer from "../components/health/Disclaimer";
import { GuidanceList } from "../components/health/ForYouCard";
import { Skeleton, SkeletonRegion } from "../components/ui/skeleton";
import { useHealth } from "../hooks/useHealth";
import { toast } from "../hooks/use-toast";
import { ACCEPT, checkUpload } from "../utils/health/api";
import { useExtractionJobs } from "../hooks/useExtractionJobs";
import ExtractionJobs from "../components/health/ExtractionJobs";
import { trendOf } from "../utils/health/markers";
import { giveConsent, saveReport, deleteReport, savePerson, deletePerson, deleteAllHealthData } from "../utils/health/store";

const FLAG = { low: "text-amber-600 dark:text-amber-400", high: "text-rose-600 dark:text-rose-400", normal: "text-emerald-600 dark:text-emerald-400", unknown: "text-gray-500" };
const today = () => new Date().toISOString().slice(0, 10);
const sheetCard = "rounded-3xl bg-gray-50 p-4 dark:bg-gray-800/70";

function Trend({ reports, marker }) {
  const t = trendOf(reports, marker.key);
  const Arrow = t.direction === "up" ? ArrowUp : t.direction === "down" ? ArrowDown : Minus;
  return (
    <li className="flex items-center gap-3 rounded-2xl bg-white p-2.5 dark:bg-gray-900/60">
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium">{marker.name}</span>
        <span className="block text-xs text-gray-500 dark:text-gray-400">
          {marker.low != null || marker.high != null ? `Usual ${marker.low ?? "…"} to ${marker.high ?? "…"} ${marker.unit}` : "No range given"}
        </span>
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
  const fileRef = useRef(null);
  const jobs = useExtractionJobs();
  const [error, setError] = useState("");
  const [draft, setDraft] = useState(null); // { id?, date, lab, markers } being reviewed
  const [saving, setSaving] = useState(false);
  const [newName, setNewName] = useState(null); // null = closed

  const guard = async (fn, fail) => { try { await fn(); } catch { toast({ title: fail, description: "Please try again.", variant: "destructive" }); } };

  const onFile = (e) => {
    const files = [...(e.target.files || [])];
    e.target.value = "";
    setError("");
    for (const file of files) {
      const bad = checkUpload(file);
      if (bad) setError(bad); else jobs.start(file);
    }
  };
  const review = (job) => setDraft({ date: job.result.date || today(), lab: job.result.lab, markers: job.result.markers, jobId: job.id });
  const manual = (id) => { jobs.dismiss(id); setDraft({ date: today(), lab: null, markers: [] }); };

  const onSave = async (report) => {
    setSaving(true);
    await guard(async () => {
      await saveReport(person.id, { ...report, id: draft?.id, createdAt: draft?.createdAt });
      if (draft?.jobId) jobs.dismiss(draft.jobId);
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
          <h2 className="font-semibold">Add a lab report{person ? ` for ${person.name}` : ""}</h2>
          <p className="text-xs text-gray-500 dark:text-gray-400">PDF or photo. A PDF is read on your device and only its text goes to the AI. You review every value before it is saved.</p>
          <input ref={fileRef} type="file" multiple accept={ACCEPT} onChange={onFile} className="hidden" aria-label="Choose a lab report" />
          <button type="button" onClick={() => fileRef.current?.click()} className="flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl bg-rose-500 px-4 text-sm font-semibold text-white">
            <Upload size={16} /> Upload a report
          </button>
          <button type="button" onClick={() => setDraft({ date: today(), lab: null, markers: [] })} className="flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl text-sm font-medium text-gray-700 dark:text-gray-200"><PencilLine size={16} /> Add results by hand</button>
          {error && <p role="alert" className="rounded-2xl bg-rose-50 p-3 text-sm text-rose-900 dark:bg-rose-900/20 dark:text-rose-100">{error}</p>}
        </section>

        <ExtractionJobs jobs={jobs.jobs} onReview={review} onRetry={jobs.retry} onCancel={jobs.cancel} onDismiss={jobs.dismiss} onManual={manual} />

        {guidance.items.length > 0 && <section className={`${sheetCard} space-y-2`}><h2 className="font-semibold">Food focus</h2><GuidanceList guidance={guidance} /></section>}

        {markers.length > 0 && (
          <section className={`${sheetCard} space-y-2`}>
            <h2 className="font-semibold">Latest results</h2>
            <ul className="space-y-1.5">{markers.map((m) => <Trend key={m.key + m.name} reports={reports} marker={m} />)}</ul>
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
      {draft && <ReportReview key={draft.id || "new"} open draft={draft} saving={saving} onClose={() => setDraft(null)} onSave={onSave} />}
    </Layout>
  );
}

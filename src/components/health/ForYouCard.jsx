import { Link } from "react-router-dom";
import { HeartPulse, Stethoscope, ChevronRight } from "lucide-react";
import { TAGS } from "../../utils/health/foodTags";
import Disclaimer from "./Disclaimer";
import { Skeleton, SkeletonRegion } from "../ui/skeleton";

const chip = (tone) => `rounded-full px-2 py-0.5 text-xs font-medium ${tone}`;

// "Edit this value": opens that marker's report for editing (on the Health page directly, from Nutrition through a link).
function EditValue({ marker, onEdit }) {
  const cls = "mt-1 inline-flex min-h-9 items-center text-xs font-semibold underline";
  if (onEdit) return <button type="button" onClick={() => onEdit(marker)} className={cls}>Edit this value</button>;
  return marker.reportId ? <Link to={`/health?edit=${marker.reportId}`} className={cls}>Edit this value</Link> : null;
}

/** Notices that name the marker: red only for clearly severe values, amber and gentler for moderate ones, and "check this value" for results that do not add up. */
export function Notices({ notices, onEdit }) {
  const severe = notices.filter((n) => n.level === "severe");
  const rest = notices.filter((n) => n.level !== "severe");
  return (
    <>
      {severe.map((n) => (
        <div key={n.marker.key + n.marker.name} role="alert" className="rounded-2xl bg-rose-50 p-3 text-sm text-rose-900 dark:bg-rose-900/20 dark:text-rose-100">
          <p className="flex gap-2"><Stethoscope size={18} className="mt-0.5 shrink-0" aria-hidden />{n.text}</p>
          <EditValue marker={n.marker} onEdit={onEdit} />
        </div>
      ))}
      {rest.length > 0 && (
        <ul className="space-y-1.5 rounded-2xl bg-amber-50 p-3 text-xs text-amber-900 dark:bg-amber-900/20 dark:text-amber-100" aria-label="Worth a look">
          {rest.map((n) => <li key={n.marker.key + n.marker.name}>{n.text}{n.level === "check" && <><br /><EditValue marker={n.marker} onEdit={onEdit} /></>}</li>)}
        </ul>
      )}
    </>
  );
}

/** One card per food focus, with every reason that asked for it listed once. */
export function GuidanceList({ guidance, onEdit }) {
  return (
    <div className="space-y-2">
      <Notices notices={guidance.notices} onEdit={onEdit} />
      {guidance.cards.map((c) => (
        <article key={c.id} className="rounded-2xl bg-white p-3 dark:bg-gray-900/60">
          <h3 className="text-sm font-semibold">{c.title}</h3>
          <ul className="mt-0.5 space-y-0.5 text-xs text-gray-600 dark:text-gray-300">{c.reasons.map((r) => <li key={r.why}>{r.why}</li>)}</ul>
          {(c.focus.length > 0 || c.easeOff.length > 0) && (
            <div className="mt-1.5 flex flex-wrap gap-1">
              {c.focus.map((t) => <span key={t} className={chip("bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200")}>More: {TAGS[t]}</span>)}
              {c.easeOff.map((t) => <span key={t} className={chip("bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200")}>Go easy: {TAGS[t]}</span>)}
            </div>
          )}
          {c.notes.map((n) => <p key={n} className="mt-1.5 text-xs text-gray-500 dark:text-gray-400">{n}</p>)}
        </article>
      ))}
    </div>
  );
}

/** "For you" on Nutrition: food focus from the latest report, or a way in when there is none. */
export default function ForYouCard({ health }) {
  const { loaded, signedIn, consented, reports, guidance, person, failed } = health;
  if (!loaded) return (
    <SkeletonRegion as="section" label="Loading food tips" className="space-y-2 rounded-3xl bg-gray-50 p-4 dark:bg-gray-800/70">
      <Skeleton className="h-4 w-28" /><Skeleton className="h-12 w-full rounded-2xl" />
    </SkeletonRegion>
  );
  if (failed) return null; // a card that cannot load stays out of the way
  const link = (text) => (
    <Link to="/health" className="flex min-h-11 items-center gap-3 rounded-3xl bg-gray-50 p-4 dark:bg-gray-800/70">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-rose-500 text-white"><HeartPulse size={20} /></span>
      <span className="min-w-0 flex-1"><span className="block font-semibold">For you</span><span className="block text-xs text-gray-500 dark:text-gray-400">{text}</span></span>
      <ChevronRight size={18} className="shrink-0 text-gray-400" />
    </Link>
  );
  if (!signedIn || !consented || reports.length === 0) return link("Add a lab report to get food tips made for you");
  if (guidance.cards.length === 0 && guidance.notices.length === 0) return link(`Latest report${person?.name && person.id !== "me" ? ` for ${person.name}` : ""}: nothing needs a food change from the checks we do`);
  return (
    <section className="space-y-2 rounded-3xl bg-gray-50 p-4 dark:bg-gray-800/70" aria-label="For you">
      <div className="flex items-center gap-2"><HeartPulse size={18} className="text-rose-500" aria-hidden /><h2 className="font-semibold">For you{person?.id !== "me" && person?.name ? ` · ${person.name}` : ""}</h2>
        <Link to="/health" className="ml-auto flex min-h-9 items-center text-xs font-medium text-blue-600 dark:text-blue-400">Reports</Link></div>
      <GuidanceList guidance={guidance} />
      <Disclaimer />
    </section>
  );
}

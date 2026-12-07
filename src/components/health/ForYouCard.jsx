import { useState } from "react";
import { Link } from "react-router-dom";
import { HeartPulse, Stethoscope, ChevronRight, ChevronDown } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "../ui/dialog";
import { TAGS } from "../../utils/health/foodTags";
import { compactRows, doctorLine, focusCount } from "../../utils/health/summary";
import Disclaimer from "./Disclaimer";
import { Skeleton, SkeletonRegion } from "../ui/skeleton";

const chip = (tone) => `rounded-full px-2 py-0.5 text-xs font-medium ${tone}`;
const MORE = "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200";
const LESS = "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200";

/** Short chips for one focus: what to eat more of (green) and go easy on (amber). */
export function Chips({ chips }) {
  return (
    <span className="flex flex-wrap gap-1">
      {chips.map((c) => <span key={c.kind + c.tag} aria-label={`${c.kind === "more" ? "More" : "Go easy"}: ${TAGS[c.tag]}`} className={chip(c.kind === "more" ? MORE : LESS)}>{c.kind === "less" ? "Less " : ""}{TAGS[c.tag]}</span>)}
    </span>
  );
}

// "Edit this value": opens that marker's report for editing (on the Health page directly, from Nutrition through a link).
function EditValue({ marker, onEdit }) {
  const cls = "mt-1 inline-flex min-h-9 items-center text-xs font-semibold underline";
  if (onEdit) return <button type="button" onClick={() => onEdit(marker)} className={cls}>Edit this value</button>;
  return marker.reportId ? <Link to={`/health?edit=${marker.reportId}`} className={cls}>Edit this value</Link> : null;
}

/**
 * Notices that name the marker. Red ones (clearly severe) always show, one line each. Everything else (worth mentioning, check this
 * value) sits in ONE collapsible group, collapsed unless `defaultOpen`.
 */
export function Notices({ notices, onEdit, defaultOpen = false }) {
  const [open, setOpen] = useState(defaultOpen);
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
        <div className="rounded-2xl bg-amber-50 text-amber-900 dark:bg-amber-900/20 dark:text-amber-100">
          <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex min-h-11 w-full items-center justify-between gap-2 px-3 text-left text-sm font-medium">
            Worth mentioning to your doctor ({rest.length}) <ChevronDown size={16} className={`shrink-0 transition ${open ? "rotate-180" : ""}`} aria-hidden />
          </button>
          {open && (
            <ul className="space-y-2 px-3 pb-3 text-xs">
              {rest.map((n) => <li key={n.marker.key + n.marker.name}>{n.text}{n.level === "check" && <><br /><EditValue marker={n.marker} onEdit={onEdit} /></>}</li>)}
            </ul>
          )}
        </div>
      )}
    </>
  );
}

/** The whole card for one food focus: title, every reason, tags and advice. Used in the "see all" sheet. */
function FullCard({ c }) {
  return (
    <article className="rounded-2xl bg-white p-3 dark:bg-gray-900/60">
      <h3 className="text-sm font-semibold">{c.title}</h3>
      <ul className="mt-0.5 space-y-0.5 text-xs text-gray-600 dark:text-gray-300">{c.reasons.map((r) => <li key={r.why}>{r.why}</li>)}</ul>
      <div className="mt-1.5"><Chips chips={compactRows([c], { rows: 1, chips: 99 })[0].chips} /></div>
      {c.notes.map((n) => <p key={n} className="mt-1.5 text-xs text-gray-500 dark:text-gray-400">{n}</p>)}
    </article>
  );
}

/** Everything, in full: for the sheet. */
export function GuidanceFull({ guidance, onEdit }) {
  return (
    <div className="space-y-2">
      <Notices notices={guidance.notices} onEdit={onEdit} defaultOpen />
      {guidance.cards.map((c) => <FullCard key={c.id} c={c} />)}
    </div>
  );
}

/** Compact list for the Health page: one row per food focus (title and chips) that opens in place, one open at a time. */
export function GuidanceList({ guidance, onEdit }) {
  const [openId, setOpenId] = useState(null);
  return (
    <div className="space-y-2">
      <Notices notices={guidance.notices} onEdit={onEdit} />
      <ul className="space-y-1.5">
        {guidance.cards.map((c) => {
          const open = openId === c.id;
          return (
            <li key={c.id} className="rounded-2xl bg-white dark:bg-gray-900/60">
              <button type="button" onClick={() => setOpenId(open ? null : c.id)} aria-expanded={open} className="flex min-h-12 w-full items-start gap-2 p-3 text-left">
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold">{c.title}</span>
                  <span className="mt-1 block"><Chips chips={compactRows([c], { rows: 1 })[0].chips} /></span>
                </span>
                <ChevronDown size={16} className={`mt-1 shrink-0 text-gray-400 transition ${open ? "rotate-180" : ""}`} aria-hidden />
              </button>
              {open && (
                <div className="space-y-1.5 px-3 pb-3 text-xs">
                  <ul className="space-y-0.5 text-gray-600 dark:text-gray-300">{c.reasons.map((r) => <li key={r.why}>{r.why}</li>)}</ul>
                  {c.notes.map((n) => <p key={n} className="text-gray-500 dark:text-gray-400">{n}</p>)}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** "For you" on Nutrition: a slim card (header, two short rows, one doctor line) and a sheet with the full detail. */
export default function ForYouCard({ health }) {
  const { loaded, signedIn, consented, reports, guidance, person, failed } = health;
  const [more, setMore] = useState(false); // the chevron: show every row instead of two
  const [sheet, setSheet] = useState(false);
  if (!loaded) return (
    // Same height as the loaded card (header, two rows, one line) so nothing jumps.
    <SkeletonRegion as="section" label="Loading food tips" className="space-y-2 rounded-3xl bg-gray-50 p-3 dark:bg-gray-800/70">
      <div className="flex h-8 items-center"><Skeleton className="h-4 w-44" /></div>
      <Skeleton className="h-12 w-full rounded-2xl" /><Skeleton className="h-12 w-full rounded-2xl" />
      <div className="flex h-9 items-center"><Skeleton className="h-3 w-24" /></div>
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

  const n = focusCount(guidance);
  const rows = compactRows(guidance.cards, more ? { rows: n } : {});
  const line = doctorLine(guidance.notices);
  const who = person?.id !== "me" && person?.name ? ` · ${person.name}` : "";
  return (
    <section className="rounded-3xl bg-gray-50 p-3 dark:bg-gray-800/70" aria-label="For you">
      <button type="button" onClick={() => setMore((o) => !o)} aria-expanded={more} disabled={n <= 2} className="flex min-h-10 w-full items-center gap-2 text-left disabled:cursor-default">
        <HeartPulse size={18} className="shrink-0 text-rose-500" aria-hidden />
        <h2 className="min-w-0 flex-1 truncate text-sm font-semibold">For you, from your lab report{who}</h2>
        {n > 0 && <span className="rounded-full bg-rose-100 px-2 py-0.5 text-xs font-semibold text-rose-800 dark:bg-rose-900/40 dark:text-rose-200">{n}</span>}
        {n > 2 && <ChevronDown size={16} className={`shrink-0 text-gray-400 transition ${more ? "rotate-180" : ""}`} aria-hidden />}
      </button>
      {rows.length > 0 && (
        <ul className="mt-1 space-y-1.5">
          {rows.map((r) => (
            <li key={r.id} className="rounded-2xl bg-white p-2.5 dark:bg-gray-900/60">
              <span className="block text-sm font-medium">{r.title}</span>
              <span className="mt-1 block"><Chips chips={r.chips} /></span>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-1 flex min-h-10 items-center justify-between gap-2 text-xs">
        {line ? <button type="button" onClick={() => setSheet(true)} className={`min-h-10 text-left font-medium ${line.level === "severe" ? "text-rose-700 dark:text-rose-300" : "text-amber-800 dark:text-amber-200"}`}>{line.text}</button> : <span />}
        <button type="button" onClick={() => setSheet(true)} className="min-h-10 shrink-0 px-1 font-semibold text-blue-600 dark:text-blue-400">See all{n ? ` ${n}` : ""}</button>
      </div>
      <p className="px-0.5 text-[11px] text-gray-500 dark:text-gray-400">Not medical advice. Talk to your doctor.</p>

      <Dialog open={sheet} onOpenChange={setSheet}>
        <DialogContent onOpenAutoFocus={(e) => e.preventDefault()}
          className="mobile-sheet flex max-h-[88dvh] w-full max-w-lg grid-cols-[minmax(0,1fr)] flex-col gap-3 overflow-y-auto p-4 pb-[max(1rem,env(safe-area-inset-bottom))] top-auto bottom-0 translate-y-0 rounded-t-3xl border-0 bg-gray-50 dark:bg-gray-900 sm:top-[50%] sm:bottom-auto sm:translate-y-[-50%] sm:rounded-2xl sm:p-6">
          <DialogHeader>
            <div className="mx-auto mb-1 h-1.5 w-10 rounded-full bg-gray-300 dark:bg-gray-700 sm:hidden" aria-hidden />
            <DialogTitle className="pr-9 text-left text-lg">For you{who}</DialogTitle>
          </DialogHeader>
          <GuidanceFull guidance={guidance} />
          <Disclaimer />
          <Link to="/health" className="flex min-h-11 items-center justify-center rounded-2xl text-sm font-semibold text-blue-600 dark:text-blue-400">Open health reports</Link>
        </DialogContent>
      </Dialog>
    </section>
  );
}

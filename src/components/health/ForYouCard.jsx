import { useState } from "react";
import { Link } from "react-router-dom";
import { HeartPulse, ChevronRight, ChevronDown } from "lucide-react";
import { compactRows, doctorLine, focusSummary } from "../../utils/health/summary";
import { healthLink, FOOD_FOCUS_ID, DOCTOR_NOTES_ID, HEALTH_PATH } from "../../utils/health/routes";
import { Chips } from "./FoodFocus";
import Suggestions from "./Suggestions";
import { Skeleton, SkeletonRegion } from "../ui/skeleton";

/**
 * "For you" on Nutrition: a slim card (header with a count, two short rows, a doctor line). The details live on the Health page:
 * "See all" and the doctor line are links there (to #food-focus and #doctor-notes).
 */
export default function ForYouCard({ health, onAddFix, today }) {
  const { loaded, signedIn, consented, reports, guidance, failed } = health;
  const [more, setMore] = useState(false); // the chevron: show every row instead of two
  const [openId, setOpenId] = useState(null); // the focus whose foods are showing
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
    <Link to={HEALTH_PATH} className="flex min-h-11 items-center gap-3 rounded-3xl bg-gray-50 p-4 dark:bg-gray-800/70">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-rose-500 text-white"><HeartPulse size={20} /></span>
      <span className="min-w-0 flex-1"><span className="block font-semibold">For you</span><span className="block text-xs text-gray-500 dark:text-gray-400">{text}</span></span>
      <ChevronRight size={18} className="shrink-0 text-gray-400" />
    </Link>
  );
  if (!signedIn || !consented || reports.length === 0) return link("Add a lab report to get food tips made for you");
  if (guidance.cards.length === 0 && guidance.notices.length === 0) return link("Your latest report: nothing needs a food change from the checks we do");

  const { total, shown, hidden } = focusSummary(guidance.cards, more ? { rows: guidance.cards.length } : {});
  const rows = compactRows(guidance.cards, { rows: shown });
  const line = doctorLine(guidance.foodNotices);
  
  return (
    <section className="rounded-3xl bg-gray-50 p-3 dark:bg-gray-800/70" aria-label="For you">
      <button type="button" onClick={() => setMore((o) => !o)} aria-expanded={more} disabled={total <= 2} className="flex min-h-10 w-full items-center gap-2 text-left disabled:cursor-default">
        <HeartPulse size={18} className="shrink-0 text-rose-500" aria-hidden />
        <h2 className="min-w-0 flex-1 truncate text-sm font-semibold">For you, from your lab report</h2>
        {total > 0 && <span className="rounded-full bg-rose-100 px-2 py-0.5 text-xs font-semibold text-rose-800 dark:bg-rose-900/40 dark:text-rose-200" aria-label={`${total} food focus areas`}>{total}</span>}
        {total > 2 && <ChevronDown size={16} className={`shrink-0 text-gray-400 transition ${more ? "rotate-180" : ""}`} aria-hidden />}
      </button>
      {rows.length > 0 && (
        <ul className="mt-1 space-y-1.5">
          {rows.map((r) => {
            const open = openId === r.id;
            const card = guidance.cards.find((c) => c.id === r.id);
            return (
              <li key={r.id} className="rounded-2xl bg-white dark:bg-gray-900/60">
                <button type="button" onClick={() => setOpenId(open ? null : r.id)} aria-expanded={open} aria-label={`${r.title}: show foods`}
                  className="flex min-h-12 w-full items-center gap-2 rounded-2xl p-2.5 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-500">
                  <span className="min-w-0 flex-1"><span className="block text-sm font-medium">{r.title}</span><span className="mt-1 block"><Chips chips={r.chips} /></span></span>
                  <ChevronDown size={16} className={`shrink-0 text-gray-400 transition ${open ? "rotate-180" : ""}`} aria-hidden />
                </button>
                {open && card && <div className="px-2.5 pb-2.5"><Suggestions card={card} onAdd={(fix) => onAddFix?.(fix)} today={today} /></div>}
              </li>
            );
          })}
        </ul>
      )}
      <div className="mt-1 flex min-h-10 items-center justify-between gap-2 text-xs">
        {hidden > 0 ? <span className="text-gray-500 dark:text-gray-400">Showing {shown} of {total}</span> : <span />}
        <Link to={healthLink(FOOD_FOCUS_ID)} className="flex min-h-10 shrink-0 items-center px-1 font-semibold text-blue-600 dark:text-blue-400">See all {total}</Link>
      </div>
      {line && <Link to={healthLink(DOCTOR_NOTES_ID)} className={`flex min-h-10 items-center text-xs font-medium ${line.level === "severe" ? "text-rose-700 dark:text-rose-300" : "text-amber-800 dark:text-amber-200"}`}>{line.text}</Link>}
      <p className="px-0.5 text-[11px] text-gray-500 dark:text-gray-400">Not medical advice. Talk to your doctor.</p>
    </section>
  );
}

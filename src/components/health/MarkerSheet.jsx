import { Dialog, DialogContent, DialogHeader, DialogTitle } from "../ui/dialog";
import Sparkline from "../Sparkline";
import { ICONS, IMPACT_TONE } from "../../utils/health/markerIcons";
import { EXPLAINER_DISCLAIMER } from "../../utils/health/markerInfo";
import { trendOf } from "../../utils/health/markers";
import { noticeFor } from "../../utils/health/rules";
import { rangeBar } from "../../utils/health/results";
import { EditValue } from "./ResultsBlock";

const fmtDate = (d) => (d ? new Date(`${d}T00:00:00`).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) : "");

/**
 * What a result means, in plain words, for this person's value: what it measures, what high or low can mean, why it matters, and what
 * it means for food. Static, reviewed text (markerInfo.js). General education only. A severe value keeps its doctor notice.
 */
export default function MarkerSheet({ row, reports, guidance, onClose, onEdit, onGoFood }) {
  if (!row) return null;
  const m = row.marker, info = row.info;
  const Icon = ICONS[info.icon] || ICONS.CircleHelp;
  const t = trendOf(reports, row.key);
  const notice = noticeFor(m, (guidance.notices.find((n) => n.marker === m)?.issues) || []);
  const card = guidance.cards.find((c) => c.reasons.some((r) => r.marker.key === row.key));
  const bar = rangeBar(m);
  const out = m.flag === "low" || m.flag === "high";
  const means = out ? (m.flag === "high" ? info.high : info.low) : null;
  const sect = "text-[11px] font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400";
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent onOpenAutoFocus={(e) => e.preventDefault()}
        className="mobile-sheet flex max-h-[90dvh] w-full max-w-lg grid-cols-[minmax(0,1fr)] flex-col gap-3 overflow-y-auto p-4 pb-[max(1rem,env(safe-area-inset-bottom))] top-auto bottom-0 translate-y-0 rounded-t-3xl border-0 bg-gray-50 dark:bg-gray-900 sm:top-[50%] sm:bottom-auto sm:translate-y-[-50%] sm:rounded-2xl sm:p-6">
        <DialogHeader>
          <div className="mx-auto mb-1 h-1.5 w-10 rounded-full bg-gray-300 dark:bg-gray-700 sm:hidden" aria-hidden />
          <DialogTitle className="flex items-center gap-2 pr-9 text-left text-lg">
            <Icon size={20} className={IMPACT_TONE[info.impact]} aria-label={info.impact} role="img" />{row.name}
          </DialogTitle>
        </DialogHeader>

        <div className="rounded-2xl bg-white p-3 dark:bg-gray-800">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-2xl font-bold tabular-nums">{row.value.toLocaleString()} <span className="text-sm font-normal text-gray-500 dark:text-gray-400">{row.unit}</span></span>
            {row.dir && <span className="text-sm font-semibold capitalize">{row.dir}</span>}
          </div>
          {bar && (
            <div className="relative mt-2 h-1.5 rounded-full bg-gray-200 dark:bg-gray-700" aria-hidden>
              <div className="absolute inset-y-0 rounded-full bg-emerald-300/70 dark:bg-emerald-700/60" style={{ left: `${bar.bandStart}%`, width: `${bar.bandEnd - bar.bandStart}%` }} />
              <div className={`absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-white dark:ring-gray-800 ${out ? "bg-amber-500" : "bg-emerald-600"}`} style={{ left: `${bar.dot}%` }} />
            </div>
          )}
          <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">{row.usual ? `Usual ${row.usual} ${row.unit}` : "No range given"}{m.date ? ` · ${fmtDate(m.date)}` : ""}</p>
          {t.points.length > 1 && (
            <p className="mt-2 flex items-center gap-2 text-xs text-gray-600 tabular-nums dark:text-gray-300"><Sparkline values={t.points.map((p) => p.value)} verdict="none" width={72} height={26} />
              {t.direction === "same" ? "no change" : `${t.change > 0 ? "+" : ""}${Math.round(t.change * 100) / 100} since the last report`}</p>
          )}
        </div>

        {notice && notice.level === "severe" && <p role="alert" className="rounded-2xl bg-rose-50 p-3 text-sm text-rose-900 dark:bg-rose-900/20 dark:text-rose-100">{notice.text}</p>}
        {notice && notice.level === "check" && <p className="rounded-2xl bg-amber-50 p-3 text-xs text-amber-900 dark:bg-amber-900/20 dark:text-amber-100">{notice.text}</p>}

        <div className="space-y-3 text-sm">
          <section><h3 className={sect}>What it measures</h3><p>{info.measures}</p></section>
          {info.unknown ? (
            <p className="text-gray-600 dark:text-gray-300">We don't have a plain-language note for this test yet. The range bar still shows where your value sits.</p>
          ) : (
            <>
              {means && <section><h3 className={sect}>What {m.flag} can mean</h3><p>{means}</p></section>}
              {!out && <section><h3 className={sect}>If it were high or low</h3><p><b className="font-medium">High:</b> {info.high}</p><p className="mt-1"><b className="font-medium">Low:</b> {info.low}</p></section>}
              <section><h3 className={sect}>Why it matters</h3><p>{info.why}</p></section>
              <section>
                <h3 className={sect}>What this means for your food</h3>
                <p>{info.food}</p>
                {card && onGoFood && <button type="button" onClick={() => onGoFood(card.id)} className="mt-1 min-h-10 text-sm font-semibold text-blue-600 underline dark:text-blue-400">See foods for: {card.title}</button>}
              </section>
            </>
          )}
        </div>

        <div className="flex items-center justify-between gap-2"><EditValue marker={m} onEdit={onEdit} /></div>
        <p className="rounded-2xl bg-amber-50 p-3 text-xs text-amber-900 dark:bg-amber-900/20 dark:text-amber-100">{EXPLAINER_DISCLAIMER}</p>
      </DialogContent>
    </Dialog>
  );
}

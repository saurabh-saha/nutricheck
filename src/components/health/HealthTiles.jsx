import { useState } from "react";
import { Bot, Plus, Check, Trash2, Pencil } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "../ui/dialog";
import { tilesFor, tileCard, tileText, contributions, sourcesToday, TILE_TITLE } from "../../utils/health/tiles";
import { forTile, supplementLine, needsTick, takenOn, averagePerDay, NUTRIENTS, fmtAmount } from "../../utils/health/supplements";
import { useSupplements } from "../../hooks/useSupplements";
import { getTodayDate } from "../../utils/nutritionTracker";
import { cleanDishLabel } from "../../utils/units";
import Suggestions from "./Suggestions";
import SupplementSheet from "./SupplementSheet";
import Disclaimer from "./Disclaimer";
import { COPY } from "../../utils/health/copy";

const BAR = { ok: "bg-emerald-500", near: "bg-amber-400", over: "bg-rose-500", under: "bg-lime-500", met: "bg-emerald-500" };
const fmt = (n) => (Math.round(n * 10) / 10).toLocaleString();

function Tile({ t, supps, date, onOpen }) {
  const none = t.state === "none" || t.micro;
  const due = supps.some((s) => needsTick(s, date));
  return (
    <button type="button" onClick={() => onOpen(t)} aria-label={`${t.label}, ${tileText(t)}${due ? ", supplement due today" : ""}. Details`}
      className={`min-h-16 rounded-2xl bg-gray-50 p-2.5 text-left active:scale-[0.98] dark:bg-gray-800/70 ${none ? "opacity-80" : ""}`}>
      <span className="flex items-center justify-between gap-1 text-xs font-medium">
        <span className="truncate">{t.label} <span className="font-normal text-gray-500 dark:text-gray-400">({t.kind})</span></span>
        <Bot size={13} className="shrink-0 text-gray-400" role="img" aria-label={TILE_TITLE}><title>{TILE_TITLE}</title></Bot>
      </span>
      <span className={`mt-0.5 block text-xs tabular-nums ${none ? "text-gray-500 dark:text-gray-400" : ""}`}>{tileText(t)}</span>
      <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-gray-200 dark:bg-gray-700">
        {!none && <span className={`block h-full rounded-full ${BAR[t.level]} transition-all`} style={{ width: `${t.pct}%` }} />}
      </span>
      {t.epa && t.epa.known > 0 && <span className="mt-1 block truncate text-[11px] text-gray-500 tabular-nums dark:text-gray-400">Fish omega-3 (EPA+DHA): {Math.round(t.epa.value)} mg from food</span>}
      {supps.length > 0 && <span className="mt-1 block truncate text-[11px] text-gray-500 dark:text-gray-400">Supplement: {supps.map((s) => supplementLine(s, date)).join("; ")}</span>}
    </button>
  );
}

// A supplement for this nutrient: shown apart from food, with a tick for a scheduled day. No comparison with the food target.
export function SupplementRows({ supps, date, onTick, onEdit, onRemove }) {
  return (
    <ul className="space-y-1.5">
      {supps.map((s) => (
        <li key={s.id} className="rounded-2xl bg-white p-2.5 text-sm dark:bg-gray-800">
          <div className="flex items-start gap-2">
            <span className="min-w-0 flex-1"><b className="font-medium">{s.name}</b><span className="block text-xs text-gray-600 dark:text-gray-300">{supplementLine(s, date)}</span>
              <span className="block text-[11px] text-gray-500 dark:text-gray-400">On average about {fmtAmount(averagePerDay(s))} {s.dose.unit} a day over a week</span></span>
            <button type="button" aria-label={`Edit ${s.name}`} onClick={() => onEdit(s)} className="grid h-10 w-10 place-items-center rounded-full text-gray-500"><Pencil size={14} /></button>
            <button type="button" aria-label={`Delete ${s.name}`} onClick={() => onRemove(s)} className="grid h-10 w-10 place-items-center rounded-full text-rose-600"><Trash2 size={14} /></button>
          </div>
          {(needsTick(s, date) || takenOn(s, date)) && (
            <button type="button" onClick={() => onTick(s, date, !takenOn(s, date))} aria-pressed={takenOn(s, date)}
              className={`mt-1 flex min-h-10 items-center gap-1.5 rounded-full px-3 text-xs font-semibold ${takenOn(s, date) ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200" : "bg-amber-100 text-amber-900 dark:bg-amber-900/40 dark:text-amber-100"}`}>
              <Check size={14} aria-hidden /> {takenOn(s, date) ? "Taken today" : "Scheduled today. Taken?"}
            </button>
          )}
        </li>
      ))}
    </ul>
  );
}

function TileSheet({ tile, entries, supps, date, onClose, onAddFix, onEstimate, onTick, onAddSupp, onEditSupp, onRemoveSupp }) {
  const c = tile.extraKey ? contributions(entries, tile.extraKey) : null;
  const sources = tile.micro ? sourcesToday(entries, tile.tag) : [];
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [tab, setTab] = useState("ala"); // omega-3 only: plants (ALA) or fish (EPA + DHA)
  const isOmega = tile.id === "omega3";
  const fish = isOmega && tab === "fish";
  const fishFood = fish ? contributions(entries, "epaDha") : null;
  const missing = tile.extraKey ? tile.missing : 0;
  const nutrient = Object.keys(NUTRIENTS).find((k) => NUTRIENTS[k].tile === tile.id);
  const estimate = async () => {
    setBusy(true); setMsg("");
    try { const r = await onEstimate(); setMsg(r.filled ? `Estimated ${r.filled} of ${r.asked} foods. They are AI estimates.` : "The AI could not estimate these foods. You can try again later."); }
    catch (err) { setMsg(err?.message || "Couldn't estimate right now. Please try again."); }
    setBusy(false);
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent onOpenAutoFocus={(e) => e.preventDefault()}
        className="mobile-sheet flex max-h-[90dvh] w-full max-w-md grid-cols-[minmax(0,1fr)] flex-col gap-3 overflow-y-auto p-4 pb-[max(1rem,env(safe-area-inset-bottom))] top-auto bottom-0 translate-y-0 rounded-t-3xl border-0 bg-gray-50 dark:bg-gray-900 sm:top-[50%] sm:bottom-auto sm:translate-y-[-50%] sm:rounded-2xl sm:p-6">
        <DialogHeader>
          <div className="mx-auto mb-1 h-1.5 w-10 rounded-full bg-gray-300 dark:bg-gray-700 sm:hidden" aria-hidden />
          <DialogTitle className="flex items-center gap-2 pr-9 text-left text-lg">{tile.label} <Bot size={16} className="text-gray-400" aria-hidden /></DialogTitle>
        </DialogHeader>
        <p className="text-sm"><b className="text-2xl tabular-nums">{tile.micro ? "Not tracked yet" : tile.state === "none" ? `${tile.missing} not estimated` : fmt(tile.value)}</b>{tile.micro || tile.state === "none" ? "" : ` ${tile.unit}`} <span className="text-gray-500 dark:text-gray-400">· food {tile.kind === "limit" ? "limit under " : "goal "}{fmt(tile.target)} {tile.unit}</span></p>
        {COPY.what[tile.id] && <p className="text-sm"><b className="font-medium">What is this?</b> {COPY.what[tile.id]}</p>}
        {isOmega && (
          <div className="flex gap-1.5" role="tablist" aria-label="Kind of omega-3">
            {[["ala", COPY.omega3Tabs.ala], ["fish", COPY.omega3Tabs.fish]].map(([id, label]) => (
              <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)} className={`min-h-10 flex-1 rounded-full px-3 text-sm font-medium ${tab === id ? "bg-rose-500 text-white" : "bg-gray-100 dark:bg-gray-800"}`}>{label}</button>
            ))}
          </div>
        )}
        {isOmega && <p className="text-sm text-gray-700 dark:text-gray-200">{fish ? COPY.omega3Tabs.fishIntro : COPY.omega3Tabs.alaIntro}</p>}
        {fish ? (
          <section className="space-y-1.5">
            <p className="text-sm"><b className="text-2xl tabular-nums">{fishFood.known.length ? fmt(fishFood.known.reduce((a, k) => a + k.grams, 0)) : tile.epa?.total === 0 ? "0" : "—"}</b> mg <span className="text-gray-500 dark:text-gray-400">from food today</span></p>
            <p className="text-xs text-gray-600 dark:text-gray-300">{COPY.omega3Tabs.fishGuide}</p>
            {fishFood.known.length > 0 ? <ul className="divide-y divide-gray-100 dark:divide-gray-800">{fishFood.known.map((k, i) => <li key={i} className="flex justify-between gap-2 py-1.5 text-sm"><span className="min-w-0 truncate">{cleanDishLabel(k.dish)}</span><span className="shrink-0 tabular-nums">{fmt(k.grams)} mg</span></li>)}</ul> : entries.length > 0 && <p className="text-sm text-gray-600 dark:text-gray-300">{COPY.omega3Tabs.fishNone}</p>}
          </section>
        ) : (
          <p className="rounded-2xl bg-white p-3 text-sm dark:bg-gray-800"><b className="font-medium">Why this target:</b> {tile.reason}</p>
        )}
        <p className="text-xs text-gray-600 dark:text-gray-300">Suggested from your lab report. {COPY.estimate}</p>

        {c && !fish && (
          <section className="space-y-1.5">
            <h3 className="text-[11px] font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">Today's foods</h3>
            {c.known.length === 0 && entries.length === 0 && <p className="text-sm text-gray-600 dark:text-gray-300">Nothing logged yet today, so 0 so far.</p>}
            {c.known.length > 0 && <ul className="divide-y divide-gray-100 dark:divide-gray-800">{c.known.map((k, i) => <li key={i} className="flex justify-between gap-2 py-1.5 text-sm"><span className="min-w-0 truncate">{cleanDishLabel(k.dish)}</span><span className="shrink-0 tabular-nums">{fmt(k.grams)} {tile.unit}</span></li>)}</ul>}
            {missing > 0 && (
              <div className="rounded-2xl bg-amber-50 p-3 text-sm dark:bg-amber-900/20">
                <p className="text-amber-900 dark:text-amber-100">{missing} food{missing > 1 ? "s" : ""} logged today {missing > 1 ? "have" : "has"} no estimate yet, so the total may be low.</p>
                <button type="button" onClick={estimate} disabled={busy} className="mt-1.5 min-h-10 rounded-full bg-rose-500 px-4 text-xs font-semibold text-white disabled:opacity-60">{busy ? "Estimating…" : "Estimate now"}</button>
                <p className="mt-1 text-[11px] text-amber-900/80 dark:text-amber-100/80">One AI lookup for today's foods; it counts toward your daily AI limit. New foods are estimated when you log them.</p>
              </div>
            )}
            {msg && <p role="status" className="text-xs text-gray-700 dark:text-gray-200">{msg}</p>}
          </section>
        )}
        {tile.micro && (
          <section className="text-sm">
            <p className="text-gray-600 dark:text-gray-300">We don't count {tile.label.toLowerCase()} in your foods yet, so there is no total. The goal is a general daily goal for adults.</p>
            {sources.length > 0 && <p className="mt-1 text-emerald-700 dark:text-emerald-400">Good sources you logged today: {sources.slice(0, 4).map(cleanDishLabel).join(", ")}</p>}
          </section>
        )}

        <section className="space-y-1.5">
          <h3 className="text-[11px] font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">{tile.kind === "limit" ? "Lower choices" : "Foods that help"}</h3>
          <Suggestions key={fish ? "fish" : "ala"} card={tileCard(tile, fish ? "fish" : "ala")} onAdd={(fix) => { onClose(); onAddFix(fix); }} />
        </section>

        {nutrient && (!isOmega || fish) && (
          <section className="space-y-1.5">
            <h3 className="text-[11px] font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">{isOmega ? "Capsules (EPA + DHA, separate from food)" : "Supplements (separate from food)"}</h3>
            {supps.length > 0 && <SupplementRows supps={supps} date={date} onTick={onTick} onEdit={onEditSupp} onRemove={onRemoveSupp} />}
            <button type="button" onClick={() => onAddSupp(nutrient)} className="flex min-h-10 items-center gap-1.5 text-sm font-semibold text-blue-600 dark:text-blue-400"><Plus size={14} aria-hidden /> Add supplement</button>
            <p className="text-xs text-gray-600 dark:text-gray-300">{COPY.supplements.note}</p>
          </section>
        )}
        <Disclaimer />
      </DialogContent>
    </Dialog>
  );
}

/**
 * Compact tiles under the calorie ring: Sugar, Saturated fat, Omega-3 and one vitamin goal the report points to. Only with a saved report.
 * A tile can show supplements below the food figure (kept separate, never compared with the food target).
 */
export default function HealthTiles({ health, entries, calories, onAddFix, onEstimate }) {
  const [open, setOpen] = useState(null);
  const [form, setForm] = useState(null); // { supp?, nutrient? }
  const enabled = health.loaded && health.signedIn && health.consented && health.reports.length > 0 && !health.failed;
  const sup = useSupplements(enabled);
  if (!enabled) return null;
  const date = getTodayDate();
  const tiles = tilesFor({ entries, calories, sex: health.person?.sex, markers: health.markers });
  const current = open && tiles.find((t) => t.id === open);
  const remove = (s) => { if (window.confirm(`Delete ${s.name}? Its taken days go too.`)) sup.remove(s.id); };
  return (
    <>
      <div className="grid grid-cols-2 gap-2" role="group" aria-label="Health trackers suggested from your lab report">
        {tiles.map((t) => <Tile key={t.id} t={t} supps={forTile(sup.list, t.id)} date={date} onOpen={(x) => setOpen(x.id)} />)}
      </div>
      {current && !form && (
        <TileSheet tile={current} entries={entries} supps={forTile(sup.list, current.id)} date={date} onClose={() => setOpen(null)} onAddFix={onAddFix} onEstimate={onEstimate}
          onTick={sup.tick} onAddSupp={(nutrient) => setForm({ nutrient })} onEditSupp={(supp) => setForm({ supp })} onRemoveSupp={remove} />
      )}
      {form && <SupplementSheet supp={form.supp} nutrient={form.nutrient} onClose={() => setForm(null)} onSave={sup.save} />}
    </>
  );
}

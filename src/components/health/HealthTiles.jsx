import { useState } from "react";
import { Bot, Plus, Check, Trash2, Pencil, ChevronDown } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "../ui/dialog";
import { tilesFor, tileCard, tileText, contributions, sourcesToday, TILE_TITLE } from "../../utils/health/tiles";
import { forTile, supplementLine, needsTick, takenOn, averagePerDay, NUTRIENTS, fmtAmount } from "../../utils/health/supplements";
import { microRings, ringSummary } from "../../utils/health/micros";
import SupplementTracker from "./SupplementTracker";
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
          <details className="rounded-2xl bg-white p-3 text-sm dark:bg-gray-800">
            <summary className="flex min-h-9 cursor-pointer items-center gap-1.5 font-medium">About this target</summary>
            <p className="mt-1">{tile.reason}</p>
            <p className="mt-1 text-xs text-gray-600 dark:text-gray-300">{COPY.estimate}</p>
            <p className="mt-1 text-xs text-gray-600 dark:text-gray-300">{COPY.notMedicalAdvice}</p>
          </details>
        )}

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

        {tile.id !== "sodium" && (
        <section className="space-y-1.5">
          <h3 className="text-[11px] font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">{tile.kind === "limit" ? "Lower choices" : "Foods that help"}</h3>
          <Suggestions key={fish ? "fish" : "ala"} card={tileCard(tile, fish ? "fish" : "ala")} onAdd={(fix) => { onClose(); onAddFix(fix); }} />
        </section>
        )}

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

const RING = { ok: "stroke-emerald-500", near: "stroke-amber-400", over: "stroke-rose-500", under: "stroke-lime-500", met: "stroke-emerald-500" };

// One small progress ring: the nutrient's short name in the middle, the percentage below. Empty (grey) when there is no estimate.
function Ring({ r, onOpen }) {
  const size = 48, stroke = 5, rad = (size - stroke) / 2, c = 2 * Math.PI * rad;
  const none = r.state === "none" || (r.total === 0);
  return (
    <button type="button" onClick={() => onOpen(r.id)} aria-label={`${r.label}: ${none ? (r.total === 0 ? "log food to start" : "not estimated yet") : `${r.pct}% of ${r.kind === "limit" ? "limit" : "goal"}`}${r.supp > 0 ? `, plus ${r.suppPct}% from supplements` : ""}. Details`}
      className="flex min-h-[4.5rem] flex-col items-center justify-center gap-0.5 rounded-2xl p-1 active:scale-95">
      <span className="relative block">
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden>
          <circle cx={size / 2} cy={size / 2} r={rad} fill="none" strokeWidth={stroke} className="stroke-gray-200 dark:stroke-gray-700" />
          {!none && <circle cx={size / 2} cy={size / 2} r={rad} fill="none" strokeWidth={stroke} strokeLinecap="round" className={RING[r.level]} strokeDasharray={c} strokeDashoffset={c * (1 - r.pct / 100)} transform={`rotate(-90 ${size / 2} ${size / 2})`} />}
          {r.suppPct > 0 && <circle cx={size / 2} cy={size / 2} r={rad} fill="none" strokeWidth={stroke} strokeLinecap="butt" className="stroke-sky-300 dark:stroke-sky-400/70" strokeDasharray={`${(c * r.suppPct) / 100} ${c}`} transform={`rotate(${-90 + 3.6 * (none ? 0 : r.pct)} ${size / 2} ${size / 2})`} />}
        </svg>
        <span className="absolute inset-0 grid place-items-center text-[11px] font-bold">{r.abbr}</span>
        {r.raised && <Bot size={11} className="absolute -right-1 -top-1 rounded-full bg-white text-gray-500 dark:bg-gray-900" role="img" aria-label={TILE_TITLE}><title>{TILE_TITLE}</title></Bot>}
      </span>
      <span className="text-[11px] tabular-nums text-gray-500 dark:text-gray-400">{none ? (r.suppPct > 0 ? `+${r.suppPct}%` : "—") : `${r.pct}%${r.suppPct > 0 ? ` +${r.suppPct}` : ""}`}</span>
    </button>
  );
}

const OPEN_KEY = "nutricheck-vitamins-open"; // this device only: whether the card is open (no health data)
const readOpen = () => { try { return localStorage.getItem(OPEN_KEY) === "1"; } catch { return false; } };

/** "Vitamins & minerals": a collapsible card of small rings, report-driven ones first; collapsed by default so it does not push the meals down. */
function VitaminsCard({ rings, entryCount, onOpen }) {
  const [open, setOpen] = useState(readOpen);
  const toggle = () => setOpen((o) => { try { localStorage.setItem(OPEN_KEY, o ? "0" : "1"); } catch { /* private mode */ } return !o; });
  return (
    <section className="rounded-2xl bg-gray-50 dark:bg-gray-800/70" aria-label="Vitamins and minerals">
      <button type="button" onClick={toggle} aria-expanded={open} className="flex min-h-12 w-full items-center justify-between gap-2 px-3 text-left">
        <span className="min-w-0"><span className="block text-sm font-semibold">Vitamins &amp; minerals</span><span className="block truncate text-xs text-gray-500 dark:text-gray-400">{ringSummary(rings, entryCount)}</span></span>
        <ChevronDown size={16} className={`shrink-0 text-gray-400 transition ${open ? "rotate-180" : ""}`} aria-hidden />
      </button>
      {open && <div className="grid grid-cols-3 gap-1 px-2 pb-2">{rings.map((r) => <Ring key={r.id} r={r} onOpen={onOpen} />)}</div>}
    </section>
  );
}

/**
 * Compact tiles under the calorie ring: Sugar, Saturated fat, Omega-3 and one vitamin goal the report points to. Only with a saved report.
 * A tile can show supplements below the food figure (kept separate, never compared with the food target).
 */
export default function HealthTiles({ health, entries, calories, sup, onAddFix, onEstimate }) {
  const [open, setOpen] = useState(null);
  const [form, setForm] = useState(null); // { supp?, nutrient? }
  const enabled = health.loaded && health.signedIn && health.consented && health.reports.length > 0 && !health.failed;
  if (!enabled) return null;
  const date = getTodayDate();
  const tiles = tilesFor({ entries, calories, sex: health.person?.sex, markers: health.markers });
  const rings = microRings({ entries, sex: health.person?.sex, markers: health.markers, supplements: sup.list, date });
  const current = open && [...tiles, ...rings].find((t) => t.id === open);
  const remove = (s) => { if (window.confirm(`Delete ${s.name}? Its taken days go too.`)) sup.remove(s.id); };
  return (
    <>
      <div className="grid grid-cols-2 gap-2" role="group" aria-label="Health trackers suggested from your lab report">
        {tiles.map((t) => <Tile key={t.id} t={t} supps={forTile(sup.list, t.id)} date={date} onOpen={(x) => setOpen(x.id)} />)}
      </div>
      <VitaminsCard rings={rings} entryCount={entries.length} onOpen={setOpen} />
      {sup.loaded && !sup.failed && <SupplementTracker supps={sup.list} date={date} onTick={sup.tick} onAdd={() => setForm({})} />}
      {current && !form && (
        <TileSheet tile={current} entries={entries} supps={forTile(sup.list, current.id)} date={date} onClose={() => setOpen(null)} onAddFix={onAddFix} onEstimate={onEstimate}
          onTick={sup.tick} onAddSupp={(nutrient) => setForm({ nutrient })} onEditSupp={(supp) => setForm({ supp })} onRemoveSupp={remove} />
      )}
      {form && <SupplementSheet supp={form.supp} nutrient={form.nutrient} onClose={() => setForm(null)} onSave={sup.save} />}
    </>
  );
}

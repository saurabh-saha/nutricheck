import { useState } from "react";
import { Bot, Plus, Check, Trash2, Pencil, ChevronDown } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "../ui/dialog";
import { tilesFor, tileCard, tileText, contributions, sourcesToday, TILE_TITLE } from "../../utils/health/tiles";
import { forTile, supplementLine, needsTick, takenOn, averagePerDay, NUTRIENTS, fmtAmount } from "../../utils/health/supplements";
import { microRings, ringSummary, vitaminTiles } from "../../utils/health/micros";
import { supplementBreakdown } from "../../utils/health/supplementTracker";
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
  const none = (t.state === "none" && !(t.supp > 0)) || t.micro;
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
        <span className="flex h-full" aria-hidden>
          {!none && <span className={`block h-full ${BAR[t.level]} transition-all`} style={{ width: `${t.pct}%` }} />}
          {t.suppPct > 0 && <span className="block h-full bg-sky-300 dark:bg-sky-400/70" style={{ width: `${t.suppPct}%` }} />}
        </span>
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

// Food plus supplements for one nutrient today: the food figure, each supplement (taken and what it covers, or due and not taken), and the total
// against the target. A unit that cannot be converted is listed but not counted. No upper limit is shown or implied.
export function Breakdown({ tile, nutrient, supps, date, foodAmount, unit, showTarget }) {
  const b = supplementBreakdown(supps, nutrient, unit, date);
  const food = foodAmount ?? 0, total = food + b.share, target = showTarget ? tile.target : 0;
  const foodPct = target > 0 ? Math.min(100, Math.round((food / target) * 100)) : 0;
  const suppPct = target > 0 ? Math.max(0, Math.min(100 - foodPct, Math.round((b.share / target) * 100))) : 0;
  const covered = showTarget && target > 0 && b.share >= target;
  return (
    <section className="space-y-1.5 rounded-2xl bg-white p-3 text-sm dark:bg-gray-800" aria-label="Breakdown today">
      <h3 className="text-[11px] font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">Breakdown today</h3>
      <ul className="space-y-1">
        <li className="flex justify-between gap-2"><span>Food</span><span className="tabular-nums">{foodAmount === null ? "Not estimated" : `${fmt(food)} ${unit}`}</span></li>
        {b.rows.map((r) => (
          <li key={r.supp.id} className="min-w-0">
            <span className="block break-words">Supplement: {r.line}</span>
            <span className="block break-words text-xs text-gray-600 dark:text-gray-300">{r.status}</span>
          </li>
        ))}
        {b.rows.length === 0 && <li className="text-xs text-gray-600 dark:text-gray-300">No supplement for this nutrient yet.</li>}
      </ul>
      {showTarget && target > 0 && (
        <>
          <div className="h-2 overflow-hidden rounded-full bg-gray-200 dark:bg-gray-700" role="img" aria-label={`Food ${foodPct}%, supplements ${suppPct}% of the goal`}>
            <div className="flex h-full"><span className="block h-full bg-emerald-500" style={{ width: `${foodPct}%` }} /><span className="block h-full bg-sky-300 dark:bg-sky-400/70" style={{ width: `${covered && foodPct === 0 ? 100 : suppPct}%` }} /></div>
          </div>
          <p className="flex justify-between gap-2 text-xs tabular-nums"><span>Total {fmt(total)} of {fmt(target)} {unit}</span><span>{covered ? "Covered by supplement" : `${Math.min(100, Math.round((total / target) * 100))}% covered`}</span></p>
        </>
      )}
      <p className="text-[11px] text-gray-500 dark:text-gray-400">Lighter segment: supplements, shared over the days a dose covers.</p>
    </section>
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

        {nutrient && (!isOmega || fish) && <Breakdown tile={tile} nutrient={nutrient} supps={supps} date={date} foodAmount={fish ? (fishFood.known.length ? fishFood.known.reduce((a, k) => a + k.grams, 0) : null) : (tile.state === "none" ? null : tile.value)} unit={fish ? "mg" : tile.unit} showTarget={!fish} />}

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

const STATUS_BAR = { ontrack: "bg-emerald-500", ok: "bg-emerald-500", low: "bg-amber-400", over: "bg-rose-500", none: "bg-gray-300 dark:bg-gray-600" };

// One vitamin or mineral, in the same tile language as the four above: full name (a small badge after it when the report raised it), a value line,
// a thin bar with the food segment and a lighter supplement segment. Neutral when nothing is logged; sodium is a limit and only turns red over it.
function VitaminTile({ r, onOpen }) {
  const value = r.covered ? "Covered by supplement" : !r.hasData ? "Not logged yet" : `${fmt(r.sum)} / ${r.kind === "limit" ? "limit " : ""}${fmt(r.target)} ${r.unit}`;
  return (
    <button type="button" onClick={() => onOpen(r.id)} aria-label={`${r.label}, ${value}${r.supp > 0 && !r.covered ? ", including supplements" : ""}. Details`}
      className="min-h-16 min-w-0 rounded-2xl bg-white p-2.5 text-left focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-500 active:scale-[0.98] dark:bg-gray-900/60">
      <span className="flex items-center gap-1 text-xs font-medium">
        <span className="truncate">{r.label}</span>
        {r.raised && <Bot size={12} className="shrink-0 text-gray-400" role="img" aria-label={TILE_TITLE}><title>{TILE_TITLE}</title></Bot>}
      </span>
      <span className={`mt-0.5 block break-words text-xs tabular-nums ${r.hasData ? "" : "text-gray-500 dark:text-gray-400"}`}>{value}</span>
      <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-gray-200 dark:bg-gray-700" aria-hidden>
        <span className="flex h-full">
          {r.state !== "none" && <span className={`block h-full ${STATUS_BAR[r.kind === "limit" ? r.status : r.status === "none" ? "none" : r.pct >= 100 ? "ontrack" : r.status]} transition-all`} style={{ width: `${r.pct}%` }} />}
          {r.suppPct > 0 && <span className="block h-full bg-sky-300 dark:bg-sky-400/70" style={{ width: `${r.suppPct}%` }} />}
          {r.covered && r.suppPct === 0 && <span className="block h-full w-full bg-sky-300 dark:bg-sky-400/70" />}
        </span>
      </span>
    </button>
  );
}

const OPEN_KEY = "nutricheck-vitamins-open"; // this device only: whether the card is open (no health data)
const readOpen = () => { try { return localStorage.getItem(OPEN_KEY) === "1"; } catch { return false; } };

/**
 * "Vitamins & minerals": collapsed by default (the choice is remembered on this device). Nothing logged: one line and a button, no empty tiles.
 * With data: two columns of tiles for what has data or was raised by the report, the furthest from target first, the rest behind "Show all".
 */
export function VitaminsCard({ rings, entryCount, hideVitaminD, onOpen, onLogFood }) {
  const [open, setOpen] = useState(readOpen);
  const [all, setAll] = useState(false);
  const toggle = () => setOpen((o) => { try { localStorage.setItem(OPEN_KEY, o ? "0" : "1"); } catch { /* private mode */ } return !o; });
  const { shown, rest, empty } = vitaminTiles(rings, { entryCount, hideVitaminD });
  return (
    <section className="rounded-2xl bg-gray-50 dark:bg-gray-800/70" aria-label="Vitamins and minerals">
      <button type="button" onClick={toggle} aria-expanded={open} className="flex min-h-12 w-full items-center justify-between gap-2 rounded-2xl px-3 text-left focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-500">
        <span className="min-w-0"><span className="block text-sm font-semibold">Vitamins &amp; minerals</span><span className="block text-xs text-gray-500 dark:text-gray-400">{ringSummary(rings, entryCount)}</span></span>
        <ChevronDown size={16} className={`shrink-0 text-gray-400 transition ${open ? "rotate-180" : ""}`} aria-hidden />
      </button>
      {open && (
        <div className="space-y-2 px-2 pb-2">
          {empty ? (
            <div className="flex flex-wrap items-center justify-between gap-2 px-1 pb-1">
              <p className="min-w-0 text-sm text-gray-600 dark:text-gray-300">Log food to see your vitamins and minerals.</p>
              {onLogFood && <button type="button" onClick={onLogFood} className="min-h-10 shrink-0 rounded-full bg-rose-500 px-4 text-xs font-semibold text-white active:scale-95">Log food</button>}
            </div>
          ) : (
            <>
              {shown.length > 0 && <div className="grid grid-cols-2 gap-2">{shown.map((r) => <VitaminTile key={r.id} r={r} onOpen={onOpen} />)}</div>}
              {rest.length > 0 && (
                <>
                  <button type="button" onClick={() => setAll((a) => !a)} aria-expanded={all} className="flex min-h-10 w-full items-center justify-center gap-1 text-xs font-semibold text-blue-600 focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-500 dark:text-blue-400">{all ? "Show fewer" : `Show all ${rest.length}`}</button>
                  {all && <div className="grid grid-cols-2 gap-2">{rest.map((r) => <VitaminTile key={r.id} r={r} onOpen={onOpen} />)}</div>}
                </>
              )}
            </>
          )}
        </div>
      )}
    </section>
  );
}

/**
 * Compact tiles under the calorie ring: Sugar, Saturated fat, Omega-3 and one vitamin goal the report points to. Only with a saved report.
 * A tile can show supplements below the food figure (kept separate, never compared with the food target).
 */
export default function HealthTiles({ health, entries, calories, sup, onAddFix, onEstimate, onLogFood }) {
  const [open, setOpen] = useState(null);
  const [form, setForm] = useState(null); // { supp?, nutrient? }
  const enabled = health.loaded && health.signedIn && health.consented && health.reports.length > 0 && !health.failed;
  if (!enabled) return null;
  const date = getTodayDate();
  const tiles = tilesFor({ entries, calories, sex: health.person?.sex, markers: health.markers, supplements: sup.list, date });
  const rings = microRings({ entries, sex: health.person?.sex, markers: health.markers, supplements: sup.list, date });
  const current = open && [...tiles, ...rings].find((t) => t.id === open);
  const remove = (s) => { if (window.confirm(`Delete ${s.name}? Its taken days go too.`)) sup.remove(s.id); };
  return (
    <>
      <div className="grid grid-cols-2 gap-2" role="group" aria-label="Health trackers suggested from your lab report">
        {tiles.map((t) => <Tile key={t.id} t={t} supps={forTile(sup.list, t.id)} date={date} onOpen={(x) => setOpen(x.id)} />)}
      </div>
      <VitaminsCard rings={rings} entryCount={entries.length} hideVitaminD={tiles.some((t) => t.id === "vitaminD")} onOpen={setOpen} onLogFood={onLogFood} />
      {sup.loaded && !sup.failed && <SupplementTracker supps={sup.list} date={date} onTick={sup.tick} onAdd={() => setForm({})} />}
      {current && !form && (
        <TileSheet tile={current} entries={entries} supps={forTile(sup.list, current.id)} date={date} onClose={() => setOpen(null)} onAddFix={onAddFix} onEstimate={onEstimate}
          onTick={sup.tick} onAddSupp={(nutrient) => setForm({ nutrient })} onEditSupp={(supp) => setForm({ supp })} onRemoveSupp={remove} />
      )}
      {form && <SupplementSheet supp={form.supp} nutrient={form.nutrient} onClose={() => setForm(null)} onSave={sup.save} />}
    </>
  );
}

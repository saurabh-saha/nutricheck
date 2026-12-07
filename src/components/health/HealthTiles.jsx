import { useState } from "react";
import { Bot } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "../ui/dialog";
import { tilesFor, contributions, sourcesToday, TILE_TITLE } from "../../utils/health/tiles";
import { cleanDishLabel } from "../../utils/units";
import Disclaimer from "./Disclaimer";

const BAR = { ok: "bg-emerald-500", near: "bg-amber-400", over: "bg-rose-500", under: "bg-lime-500", met: "bg-emerald-500" };
const fmt = (n) => (Math.round(n * 10) / 10).toLocaleString();

function Tile({ t, onOpen }) {
  const none = t.state === "none";
  const word = t.kind === "limit" ? "under" : "goal";
  return (
    <button type="button" onClick={() => onOpen(t)} aria-label={`${t.label}, ${none ? "not tracked yet" : `${fmt(t.value)} of ${word} ${fmt(t.target)} ${t.unit}`}. Details`}
      className={`min-h-16 rounded-2xl bg-gray-50 p-2.5 text-left active:scale-[0.98] dark:bg-gray-800/70 ${none ? "opacity-80" : ""}`}>
      <span className="flex items-center justify-between gap-1 text-xs font-medium">
        <span className="truncate">{t.label} <span className="font-normal text-gray-500 dark:text-gray-400">({t.kind})</span></span>
        <Bot size={13} className="shrink-0 text-gray-400" role="img" aria-label={TILE_TITLE}><title>{TILE_TITLE}</title></Bot>
      </span>
      <span className={`mt-0.5 block text-xs tabular-nums ${none ? "text-gray-500 dark:text-gray-400" : ""}`}>
        {none ? `Not tracked yet · ${word} ${fmt(t.target)} ${t.unit}` : `${fmt(t.value)} / ${word} ${fmt(t.target)} ${t.unit}${t.state === "partial" ? " · partly" : ""}`}
      </span>
      <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-gray-200 dark:bg-gray-700">
        {!none && <span className={`block h-full rounded-full ${BAR[t.level]} transition-all`} style={{ width: `${t.pct}%` }} />}
      </span>
    </button>
  );
}

function TileSheet({ tile, entries, onClose }) {
  const c = tile.extraKey ? contributions(entries, tile.extraKey) : null;
  const sources = tile.micro ? sourcesToday(entries, tile.tag) : [];
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent onOpenAutoFocus={(e) => e.preventDefault()}
        className="mobile-sheet flex max-h-[88dvh] w-full max-w-md grid-cols-[minmax(0,1fr)] flex-col gap-3 overflow-y-auto p-4 pb-[max(1rem,env(safe-area-inset-bottom))] top-auto bottom-0 translate-y-0 rounded-t-3xl border-0 bg-gray-50 dark:bg-gray-900 sm:top-[50%] sm:bottom-auto sm:translate-y-[-50%] sm:rounded-2xl sm:p-6">
        <DialogHeader>
          <div className="mx-auto mb-1 h-1.5 w-10 rounded-full bg-gray-300 dark:bg-gray-700 sm:hidden" aria-hidden />
          <DialogTitle className="flex items-center gap-2 pr-9 text-left text-lg">{tile.label} <Bot size={16} className="text-gray-400" aria-hidden /></DialogTitle>
        </DialogHeader>
        <p className="text-sm"><b className="text-2xl tabular-nums">{tile.state === "none" ? "Not tracked yet" : fmt(tile.value)}</b>{tile.state === "none" ? "" : ` ${tile.unit}`} <span className="text-gray-500 dark:text-gray-400">· {tile.kind === "limit" ? "limit" : "goal"} {tile.kind === "limit" ? "under " : ""}{fmt(tile.target)} {tile.unit}</span></p>
        <p className="rounded-2xl bg-white p-3 text-sm dark:bg-gray-800"><b className="font-medium">Why this target:</b> {tile.reason}</p>
        <p className="text-xs text-gray-600 dark:text-gray-300">Suggested from your lab report. Values come from AI estimates of each food, so treat them as estimates, not lab results.</p>
        {c && (
          <section>
            <h3 className="text-[11px] font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">Today's foods</h3>
            {c.known.length === 0 ? <p className="text-sm text-gray-600 dark:text-gray-300">None of today's foods has an estimate yet.</p> : (
              <ul className="divide-y divide-gray-100 dark:divide-gray-800">{c.known.map((k, i) => <li key={i} className="flex justify-between gap-2 py-1.5 text-sm"><span className="min-w-0 truncate">{cleanDishLabel(k.dish)}</span><span className="shrink-0 tabular-nums">{fmt(k.grams)} g</span></li>)}</ul>
            )}
            {c.unknownCount > 0 && <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">{c.unknownCount} food{c.unknownCount > 1 ? "s" : ""} logged today {c.unknownCount > 1 ? "have" : "has"} no estimate, so the total may be low.</p>}
          </section>
        )}
        {tile.micro && (
          <section className="text-sm">
            <p className="text-gray-600 dark:text-gray-300">We don't track {tile.label.toLowerCase()} in your foods yet, so no total is shown. The goal is a general reference intake.</p>
            {sources.length > 0 && <p className="mt-1 text-emerald-700 dark:text-emerald-400">Good sources you logged today: {sources.slice(0, 4).map(cleanDishLabel).join(", ")}</p>}
          </section>
        )}
        <Disclaimer />
      </DialogContent>
    </Dialog>
  );
}

/** Compact tiles under the calorie ring: Sugar, Saturated fat, Omega-3 and one vitamin or mineral the report points to. Only with a saved report. */
export default function HealthTiles({ health, entries, calories }) {
  const [open, setOpen] = useState(null);
  if (!health.loaded || !health.signedIn || !health.consented || health.reports.length === 0 || health.failed) return null;
  const tiles = tilesFor({ entries, calories, sex: health.person?.sex, markers: health.markers });
  return (
    <>
      <div className="grid grid-cols-2 gap-2" role="group" aria-label="Health trackers suggested from your lab report">
        {tiles.map((t) => <Tile key={t.id} t={t} onOpen={setOpen} />)}
      </div>
      {open && <TileSheet tile={open} entries={entries} onClose={() => setOpen(null)} />}
    </>
  );
}

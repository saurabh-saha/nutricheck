import { useState } from "react";
import { Plus } from "lucide-react";
import { SupplementRows } from "./HealthTiles";
import { AccordionRow, TextChips } from "./FoodFocus";
import { SupplementBadge } from "../AreaBadge";
import SupplementSheet from "./SupplementSheet";
import SupplementOptionsSheet from "./SupplementOptionsSheet";
import { useSupplements } from "../../hooks/useSupplements";
import { getTodayDate } from "../../utils/nutritionTracker";
import { NEUTRAL_NOTE, NUTRIENTS } from "../../utils/health/supplements";
import { supplementIdeas } from "../../utils/health/supplementIdeas";
import { COPY } from "../../utils/health/copy";

/** "My supplements" and "Worth asking your doctor about" on the Food page, as accordion rows like the food focuses: what you take, the schedule, a tick for scheduled days. A record only: no advice, no dose changes. */
export default function MySupplements({ markers = [], openOnLoad = false }) {
  const sup = useSupplements(true);
  const [form, setForm] = useState(null);
  const [options, setOptions] = useState(null); // nutrient whose "See options" sheet is open
  const date = getTodayDate();
  const { ideas, severe } = sup.loaded && !sup.failed ? supplementIdeas(markers, sup.list) : { ideas: [], severe: [] };
  const remove = (s) => { if (window.confirm(`Delete ${s.name}? Its taken days go too.`)) sup.remove(s.id); };
  const [openRow, setOpenRow] = useState(openOnLoad ? "mine" : null); // collapsed on load, unless the page was opened at #supplements
  const toggle = (id) => setOpenRow((o) => (o === id ? null : id));
  const names = sup.list.map((x) => x.name);
  const asks = ideas.length + severe.length;
  return (
    <>
      <AccordionRow id="supplements" title={<span className="flex items-center gap-2"><SupplementBadge />My supplements</span>} open={openRow === "mine"} onToggle={() => toggle("mine")}
        chips={<TextChips items={sup.loaded && sup.failed ? ["Couldn't load"] : names.length ? names : ["None yet"]} />}>
        {sup.loaded && sup.failed && <p className="text-sm text-gray-600 dark:text-gray-300">Couldn't load your supplements. Check your connection and refresh.</p>}
        {sup.list.length > 0 && <SupplementRows supps={sup.list} date={date} onTick={sup.tick} onEdit={(supp) => setForm({ supp })} onRemove={remove} />}
        <button type="button" onClick={() => setForm({})} className="flex min-h-11 items-center gap-1.5 text-sm font-semibold text-blue-600 dark:text-blue-400"><Plus size={14} aria-hidden /> Add supplement</button>
      </AccordionRow>
      {asks > 0 && (
        <AccordionRow title={COPY.ideas.heading} open={openRow === "ask"} onToggle={() => toggle("ask")} chips={<TextChips items={[`${asks} to ask your doctor about`]} />}>
          {severe.map((x) => <p key={x.marker.key} className="text-sm text-rose-800 dark:text-rose-200">{x.marker.name}: {x.text}</p>)}
          <ul className="space-y-2">
            {ideas.map((i) => (
              <li key={i.id} className="rounded-xl bg-gray-50 p-2.5 dark:bg-gray-800">
                <p className="break-words text-sm font-medium">{NUTRIENTS[i.nutrient].label}</p>
                <p className="break-words text-xs text-gray-700 dark:text-gray-200">{i.reason}</p>
                <div className="mt-1.5 flex flex-wrap gap-2">
                  <button type="button" onClick={() => setOptions(i.nutrient)} className="min-h-10 rounded-full bg-rose-500 px-3 text-xs font-semibold text-white">{COPY.ideas.seeOptions}</button>
                  <button type="button" onClick={() => setForm({ nutrient: i.nutrient })} className="min-h-10 rounded-full bg-white px-3 text-xs font-semibold dark:bg-gray-700">{COPY.ideas.add}</button>
                </div>
              </li>
            ))}
          </ul>
        </AccordionRow>
      )}
      {options && <SupplementOptionsSheet nutrient={options} onClose={() => setOptions(null)} onAdd={(prefill) => { setOptions(null); setForm(prefill); }} />}
      {form && <SupplementSheet supp={form.supp} nutrient={form.nutrient} presetName={form.name} onClose={() => setForm(null)} onSave={sup.save} />}
    </>
  );
}

/** The one shared note for the supplement rows, shown once at the bottom of the Food page. */
export function SupplementNotes() {
  return (
    <div className="space-y-1 text-xs text-gray-600 dark:text-gray-300">
      <p>{COPY.ideas.disclaimer}</p>
      <p>{COPY.ideas.brandNote}</p>
      <p>{NEUTRAL_NOTE}</p>
    </div>
  );
}

import { useState } from "react";
import { Plus } from "lucide-react";
import { SupplementRows } from "./HealthTiles";
import SupplementSheet from "./SupplementSheet";
import SupplementOptionsSheet from "./SupplementOptionsSheet";
import { useSupplements } from "../../hooks/useSupplements";
import { getTodayDate } from "../../utils/nutritionTracker";
import { NEUTRAL_NOTE, NUTRIENTS } from "../../utils/health/supplements";
import { supplementIdeas } from "../../utils/health/supplementIdeas";
import { COPY } from "../../utils/health/copy";

/** "My supplements" on the Health page: what you take, the schedule, a tick for scheduled days. A record only: no advice, no dose changes. */
export default function MySupplements({ markers = [] }) {
  const sup = useSupplements(true);
  const [form, setForm] = useState(null);
  const [options, setOptions] = useState(null); // nutrient whose "See options" sheet is open
  const date = getTodayDate();
  const { ideas, severe } = sup.loaded && !sup.failed ? supplementIdeas(markers, sup.list) : { ideas: [], severe: [] };
  const remove = (s) => { if (window.confirm(`Delete ${s.name}? Its taken days go too.`)) sup.remove(s.id); };
  return (
    <section className="space-y-2 rounded-3xl bg-gray-50 p-4 dark:bg-gray-800/70" aria-label="My supplements">
      <h2 className="font-semibold">My supplements</h2>
      {sup.loaded && sup.failed && <p className="text-sm text-gray-600 dark:text-gray-300">Couldn't load your supplements. Check your connection and refresh.</p>}
      {sup.loaded && !sup.failed && sup.list.length === 0 && <p className="text-sm text-gray-600 dark:text-gray-300">None yet. Add the vitamins or capsules you take to see them next to your food, kept apart from it.</p>}
      {sup.list.length > 0 && <SupplementRows supps={sup.list} date={date} onTick={sup.tick} onEdit={(supp) => setForm({ supp })} onRemove={remove} />}
      {(ideas.length > 0 || severe.length > 0) && (
        <div className="space-y-1.5 rounded-2xl bg-amber-50 p-3 dark:bg-amber-900/20" aria-label={COPY.ideas.heading}>
          <h3 className="text-sm font-semibold">{COPY.ideas.heading}</h3>
          {severe.map((x) => <p key={x.marker.key} className="text-sm text-rose-800 dark:text-rose-200">{x.marker.name}: {x.text}</p>)}
          <ul className="space-y-2">
            {ideas.map((i) => (
              <li key={i.id} className="rounded-xl bg-white p-2.5 dark:bg-gray-800">
                <p className="break-words text-sm font-medium">{NUTRIENTS[i.nutrient].label}</p>
                <p className="break-words text-xs text-gray-700 dark:text-gray-200">{i.reason}</p>
                <div className="mt-1.5 flex flex-wrap gap-2">
                  <button type="button" onClick={() => setOptions(i.nutrient)} className="min-h-10 rounded-full bg-rose-500 px-3 text-xs font-semibold text-white">{COPY.ideas.seeOptions}</button>
                  <button type="button" onClick={() => setForm({ nutrient: i.nutrient })} className="min-h-10 rounded-full bg-gray-100 px-3 text-xs font-semibold dark:bg-gray-700">{COPY.ideas.add}</button>
                </div>
              </li>
            ))}
          </ul>
          {ideas.length > 0 && <><p className="text-xs text-gray-700 dark:text-gray-200">{COPY.ideas.disclaimer}</p><p className="text-xs text-gray-600 dark:text-gray-300">{COPY.ideas.brandNote}</p></>}
        </div>
      )}
      <button type="button" onClick={() => setForm({})} className="flex min-h-11 items-center gap-1.5 text-sm font-semibold text-blue-600 dark:text-blue-400"><Plus size={14} aria-hidden /> Add supplement</button>
      <p className="text-xs text-gray-600 dark:text-gray-300">{NEUTRAL_NOTE}</p>
      {options && <SupplementOptionsSheet nutrient={options} onClose={() => setOptions(null)} onAdd={(prefill) => { setOptions(null); setForm(prefill); }} />}
      {form && <SupplementSheet supp={form.supp} nutrient={form.nutrient} presetName={form.name} onClose={() => setForm(null)} onSave={sup.save} />}
    </section>
  );
}

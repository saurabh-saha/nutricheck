import { useState } from "react";
import { Plus } from "lucide-react";
import { SupplementRows } from "./HealthTiles";
import SupplementSheet from "./SupplementSheet";
import { useSupplements } from "../../hooks/useSupplements";
import { getTodayDate } from "../../utils/nutritionTracker";
import { NEUTRAL_NOTE } from "../../utils/health/supplements";

/** "My supplements" on the Health page: what you take, the schedule, a tick for scheduled days. A record only: no advice, no dose changes. */
export default function MySupplements() {
  const sup = useSupplements(true);
  const [form, setForm] = useState(null);
  const date = getTodayDate();
  const remove = (s) => { if (window.confirm(`Delete ${s.name}? Its taken days go too.`)) sup.remove(s.id); };
  return (
    <section className="space-y-2 rounded-3xl bg-gray-50 p-4 dark:bg-gray-800/70" aria-label="My supplements">
      <h2 className="font-semibold">My supplements</h2>
      {sup.loaded && sup.failed && <p className="text-sm text-gray-600 dark:text-gray-300">Couldn't load your supplements. Check your connection and refresh.</p>}
      {sup.loaded && !sup.failed && sup.list.length === 0 && <p className="text-sm text-gray-600 dark:text-gray-300">None yet. Add the vitamins or capsules you take to see them next to your food, kept apart from it.</p>}
      {sup.list.length > 0 && <SupplementRows supps={sup.list} date={date} onTick={sup.tick} onEdit={(supp) => setForm({ supp })} onRemove={remove} />}
      <button type="button" onClick={() => setForm({})} className="flex min-h-11 items-center gap-1.5 text-sm font-semibold text-blue-600 dark:text-blue-400"><Plus size={14} aria-hidden /> Add supplement</button>
      <p className="text-xs text-gray-600 dark:text-gray-300">{NEUTRAL_NOTE}</p>
      {form && <SupplementSheet supp={form.supp} nutrient={form.nutrient} onClose={() => setForm(null)} onSave={sup.save} />}
    </section>
  );
}

import { useEffect, useState } from "react";
import { Search } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "../ui/dialog";
import { NUTRIENTS } from "../../utils/health/supplements";
import { COPY } from "../../utils/health/copy";
import { COUNTRIES, FORM_IDS, countryName, fetchOptions, labelTips, rememberCountry, rememberedCountry, searchUrl } from "../../utils/health/supplementOptions";

const field = "min-h-11 w-full rounded-xl border border-gray-200 bg-white px-3 text-sm dark:border-gray-700 dark:bg-gray-900";
const O = COPY.options;

/** "See options": AI-suggested product ideas for one nutrient in the person's country, plus generic label tips and search links. Nothing personal is sent. */
export default function SupplementOptionsSheet({ nutrient, onClose, onAdd }) {
  const label = NUTRIENTS[nutrient].label;
  const [country, setCountry] = useState(() => rememberedCountry());
  const [form, setForm] = useState("any");
  const [state, setState] = useState({ status: "idle", options: [], code: "" });

  useEffect(() => {
    if (!country) return undefined;
    const ctl = new AbortController();
    setState({ status: "loading", options: [], code: "" });
    fetchOptions({ nutrient, country, form }, { signal: ctl.signal })
      .then((options) => setState({ status: options.length ? "ok" : "none", options, code: "" }))
      .catch((e) => { if (!ctl.signal.aborted) setState({ status: "none", options: [], code: e.code }); });
    return () => ctl.abort();
  }, [nutrient, country, form]);

  const pick = (code) => { rememberCountry(code); setCountry(code); };
  const ai = state.status === "ok";
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent onOpenAutoFocus={(e) => e.preventDefault()}
        className="mobile-sheet flex max-h-[90dvh] w-full max-w-md grid-cols-[minmax(0,1fr)] flex-col gap-3 overflow-y-auto p-4 pb-[max(1rem,env(safe-area-inset-bottom))] top-auto bottom-0 translate-y-0 rounded-t-3xl border-0 bg-gray-50 dark:bg-gray-900 sm:top-[50%] sm:bottom-auto sm:translate-y-[-50%] sm:rounded-2xl sm:p-6">
        <DialogHeader><DialogTitle>{O.title(label)}</DialogTitle></DialogHeader>
        {!country ? (
          <label className="block space-y-1 text-sm font-medium">{O.pickCountry}
            <select className={field} defaultValue="" onChange={(e) => e.target.value && pick(e.target.value)}>
              <option value="" disabled>—</option>
              {COUNTRIES.map((c) => <option key={c} value={c}>{countryName(c)}</option>)}
            </select>
          </label>
        ) : (
          <>
            <p className="text-xs text-gray-600 dark:text-gray-300">{O.country} <button type="button" onClick={() => setCountry(null)} className="min-h-9 font-semibold text-blue-600 underline dark:text-blue-400">{countryName(country)}. {O.change}</button></p>
            <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label={O.formLabel}>
              {FORM_IDS.map((f) => <button key={f} type="button" role="radio" aria-checked={form === f} onClick={() => setForm(f)} className={`min-h-9 rounded-full px-3 text-xs font-medium ${form === f ? "bg-rose-500 text-white" : "bg-gray-100 dark:bg-gray-800"}`}>{O.forms[f]}</button>)}
            </div>
            {state.status === "loading" && <p className="text-sm text-gray-600 dark:text-gray-300">{O.loading}</p>}
            {state.status === "none" && <p className="text-sm text-gray-600 dark:text-gray-300">{state.code === "auth" ? O.signIn : O.unavailable}</p>}
            {ai && (
              <section className="space-y-1.5" aria-label={O.aiHeading}>
                <h3 className="text-sm font-semibold">{O.aiHeading}</h3>
                <ul className="space-y-2">
                  {state.options.map((o) => (
                    <li key={o.name} className="space-y-1 rounded-xl bg-white p-2.5 dark:bg-gray-800">
                      <p className="break-words text-sm font-medium">{o.name} <span className="text-xs font-normal text-gray-500">· {O.forms[o.form]}</span></p>
                      <p className="break-words text-xs text-gray-700 dark:text-gray-200">{o.label}</p>
                      <div className="flex flex-wrap gap-2">
                        <a href={searchUrl(o.name, country)} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-10 items-center gap-1 rounded-full bg-gray-100 px-3 text-xs font-semibold dark:bg-gray-700"><Search size={12} aria-hidden /> {O.search}</a>
                        <button type="button" onClick={() => onAdd({ name: o.name, nutrient })} className="min-h-10 rounded-full bg-gray-100 px-3 text-xs font-semibold dark:bg-gray-700">{O.add}</button>
                      </div>
                    </li>
                  ))}
                </ul>
                <p className="text-xs text-gray-600 dark:text-gray-300">{O.aiNote}</p>
              </section>
            )}
            <section className="space-y-1" aria-label={O.tipsHeading}>
              <h3 className="text-sm font-semibold">{O.tipsHeading}</h3>
              <ul className="list-disc space-y-0.5 pl-5 text-xs text-gray-700 dark:text-gray-200">{labelTips(nutrient).map((t) => <li key={t}>{t}</li>)}</ul>
              <a href={searchUrl(label, country)} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-10 items-center gap-1 text-sm font-semibold text-blue-600 dark:text-blue-400"><Search size={14} aria-hidden /> {O.searchGeneric}</a>
            </section>
            <button type="button" onClick={() => onAdd({ nutrient })} className="min-h-11 rounded-2xl bg-gray-100 px-3 text-sm font-semibold dark:bg-gray-800">{O.add}</button>
            <p className="text-xs text-gray-600 dark:text-gray-300">{O.doseNote}</p>
          </>
        )}
        <p className="text-xs text-gray-600 dark:text-gray-300">{COPY.ideas.disclaimer}</p>
      </DialogContent>
    </Dialog>
  );
}

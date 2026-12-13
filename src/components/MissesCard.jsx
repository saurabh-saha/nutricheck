import { useEffect, useMemo, useState } from "react"
import { AlertTriangle, Plus, Sparkles, HeartPulse, X } from "lucide-react"
import { criticalMisses, MISS_LABELS } from "../utils/misses"
import { getMissFixes } from "../utils/gemini.jsx"
import { MEALS } from "../utils/nutritionTracker"
import { unitInfo, isMeasure } from "../utils/units"
import { usualDishes } from "../utils/mealPlan"
import { safeSetItem } from "../utils/safeStorage.js";
import { readHides, writeHides, hideAlert, hideFix, showAll, applyHides } from "../utils/missHides.js"

const CACHE_KEY = "missFixes"
const REFRESH_DAYS = 2
const amount = (q, unit) => (isMeasure(unit) ? `${q} ${unit}` : `${q} ${(unitInfo(unit)?.label ?? unit).toLowerCase()}${q > 1 ? "s" : ""}`)
const mealLabel = (key) => MEALS.find((m) => m.key === key)?.label.toLowerCase() ?? "snack"
const readCache = () => { try { return JSON.parse(localStorage.getItem(CACHE_KEY) || "null") } catch { return null } }

const fixKey = (f) => `${String(f.name).trim().toLowerCase()}|lab`
const missLine = (m) => m.kind === "low"
  ? `${m.avg} g a day vs ${m.target} g goal`
  : `${m.avg} kcal a day vs ${m.target} kcal goal`

/**
 * "Needs attention": nutrients missed for days in a row, with 2–3 easy fixes
 * from the AI (refreshed every couple of days, or when the misses change).
 */
export default function MissesCard({ history, loaded, intake, onAddFix, healthFixes = [] }) {
  const misses = useMemo(() => criticalMisses(history, intake), [history, intake])
  const signature = misses.map((m) => `${m.key}:${m.kind}`).join(",")
  const [fixes, setFixes] = useState(() => {
    const c = readCache()
    return c?.signature === signature ? c.fixes : []
  })
  const [loading, setLoading] = useState(false)
  const [hides, setHides] = useState(() => readHides())
  const update = (next) => setHides(writeHides(next))

  useEffect(() => {
    if (!loaded || !misses.length) return
    const c = readCache()
    const fresh = c?.signature === signature && Date.now() - c.at < REFRESH_DAYS * 86400000
    if (fresh) { setFixes(c.fixes); return }
    let cancelled = false
    setLoading(true)
    getMissFixes({ misses, usual: usualDishes(history) }).then((list) => {
      if (cancelled) return
      setLoading(false)
      if (!list.length) return
      setFixes(list)
      try { safeSetItem(CACHE_KEY, JSON.stringify({ signature, at: Date.now(), fixes: list })) } catch { /* private mode */ }
    })
    return () => { cancelled = true }
  }, [loaded, signature]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!misses.length) return null

  // Hiding only changes what is shown here; the totals and the Home numbers do not read this.
  const view = applyHides(misses, fixes, hides)
  const labFixes = healthFixes.filter((f) => !(Number(hides.fixes[fixKey(f)]) > Date.now()))
  const hiddenLab = healthFixes.length - labFixes.length
  const hiddenCount = view.hiddenCount + hiddenLab
  const showAgain = hiddenCount > 0 && (
    <p className="mt-3 text-xs text-gray-600 dark:text-gray-300">
      {hiddenCount} hidden.{" "}
      <button type="button" onClick={() => update(showAll())} className="inline-flex min-h-11 items-center font-semibold text-blue-600 active:scale-95 dark:text-blue-400">Show again</button>
    </p>
  )
  if (!view.misses.length && !labFixes.length) return hiddenCount > 0 ? <div data-testid="misses-hidden">{showAgain}</div> : null

  return (
    <section className="rounded-3xl border border-amber-200 bg-amber-50 p-4 dark:border-amber-800/60 dark:bg-amber-900/20">
      <h2 className="flex items-center gap-2 font-semibold text-amber-900 dark:text-amber-200">
        <AlertTriangle size={18} /> Needs attention
      </h2>
      <ul className="mt-3 space-y-3">
        {view.misses.map((m) => (
          <li key={m.key}>
            <div className="flex items-center justify-between gap-2 text-sm">
              <span className="font-semibold text-gray-900 dark:text-gray-100">
                {MISS_LABELS[m.key]} {m.kind === "low" ? "is low" : "is high"}
              </span>
              <span className="ml-auto text-xs text-gray-600 dark:text-gray-300">last {m.days} days</span>
              <button type="button" onClick={() => update(hideAlert(hides, m.key))} aria-label="Hide this alert" title="Hide for 3 days"
                className="-my-2 -mr-2 inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-full text-gray-500 hover:bg-amber-100 active:scale-95 dark:text-gray-400 dark:hover:bg-amber-900/40">
                <X size={16} aria-hidden />
              </button>
            </div>
            <p className="text-xs text-gray-600 dark:text-gray-300">{missLine(m)}</p>
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-amber-200/70 dark:bg-amber-900/60">
              <div className={`h-full rounded-full ${m.kind === "low" ? "bg-amber-500" : "bg-rose-500"}`} style={{ width: `${Math.min(100, m.pct)}%` }} />
            </div>
          </li>
        ))}
      </ul>

      {view.misses.length > 0 && (loading || view.fixes.length > 0) && (
        <div className="mt-4">
          <p className="mb-2 flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-amber-900/80 dark:text-amber-200/80">
            <Sparkles size={13} /> Easy fixes
          </p>
          <div className="space-y-2">
            {loading && !view.fixes.length
              ? [0, 1].map((i) => <div key={i} className="h-14 animate-pulse rounded-2xl bg-white/70 dark:bg-gray-800/60" />)
              : view.fixes.map((f) => (
                <div key={f.name + f.meal} className="flex items-center gap-3 rounded-2xl bg-white p-3 dark:bg-gray-800">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold leading-snug">
                      {amount(f.quantity, f.unit)} {f.name} <span className="font-normal text-gray-500 dark:text-gray-400">at {mealLabel(f.meal)}</span>
                    </p>
                    {f.why && <p className="text-xs text-emerald-700 dark:text-emerald-400">{f.why}</p>}
                  </div>
                  <button type="button" onClick={() => onAddFix(f)} aria-label={`Add ${f.name}`}
                    className="flex shrink-0 items-center gap-1 rounded-full bg-blue-600 px-3 py-2 text-xs font-semibold text-white active:scale-95">
                    <Plus size={14} /> Add
                  </button>
                  <button type="button" onClick={() => update(hideFix(hides, f))} aria-label="Hide this suggestion" title="Hide for 7 days"
                    className="-mr-1 inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-full text-gray-500 hover:bg-gray-100 active:scale-95 dark:text-gray-400 dark:hover:bg-gray-700">
                    <X size={16} aria-hidden />
                  </button>
                </div>
              ))}
          </div>
        </div>
      )}

      {labFixes.length > 0 && (
        <div className="mt-4">
          <p className="mb-2 flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-rose-800/80 dark:text-rose-200/80">
            <HeartPulse size={13} aria-hidden /> For your lab report
          </p>
          <div className="space-y-2">
            {labFixes.map((f) => (
              <div key={f.slug} className="flex items-center gap-3 rounded-2xl bg-white p-3 dark:bg-gray-800">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold leading-snug">{f.portion} {f.name}</p>
                  <p className="text-xs text-emerald-700 dark:text-emerald-400">{f.focus}: {f.why}</p>
                </div>
                <button type="button" onClick={() => onAddFix(f.addable)} aria-label={`Add ${f.name}`}
                  className="flex shrink-0 items-center gap-1 rounded-full bg-blue-600 px-3 py-2 text-xs font-semibold text-white active:scale-95">
                  <Plus size={14} /> Add
                </button>
                <button type="button" onClick={() => update(hideFix(hides, { name: f.name, meal: "lab" }))} aria-label="Hide this suggestion" title="Hide for 7 days"
                  className="-mr-1 inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-full text-gray-500 hover:bg-gray-100 active:scale-95 dark:text-gray-400 dark:hover:bg-gray-700">
                  <X size={16} aria-hidden />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
      {showAgain}
    </section>
  )
}

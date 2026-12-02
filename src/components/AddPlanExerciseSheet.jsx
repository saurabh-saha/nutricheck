import { useMemo, useState } from "react"
import { Plus, Search } from "lucide-react"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "./ui/dialog"
import ExerciseIcon from "./ExerciseIcon"
import { fuzzyFilter } from "../utils/fuzzy"
import { EXERCISES, categoryLabel, customExercises } from "../utils/exercises"
import { PARTS } from "../utils/gymPlan"

/** Pick a lift to add to a day of the plan: search, or browse by body part. `taken` are the ids already in that day. */
export default function AddPlanExerciseSheet({ open, onOpenChange, day, taken = [], onPick }) {
  const [q, setQ] = useState("")
  const [part, setPart] = useState("all")
  const all = useMemo(() => [...EXERCISES, ...customExercises()].filter((e) => e.kind === "reps" && PARTS.includes(e.category)), [open]) // eslint-disable-line react-hooks/exhaustive-deps
  const searching = q.trim().length >= 2
  const list = useMemo(() => (searching ? fuzzyFilter(q.trim(), all, (e) => e.name) : part === "all" ? all : all.filter((e) => e.category === part)), [all, part, q, searching])
  const close = (o) => { if (!o) { setQ(""); setPart("all") } onOpenChange(o) }
  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent onOpenAutoFocus={(e) => e.preventDefault()}
        className="mobile-sheet w-full max-w-md max-h-[92dvh] overflow-y-auto overflow-x-hidden grid-cols-[minmax(0,1fr)] gap-3 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] top-auto bottom-0 translate-y-0 rounded-t-3xl border-0 bg-gray-50 dark:bg-gray-900 sm:top-[50%] sm:bottom-auto sm:translate-y-[-50%] sm:rounded-2xl sm:p-6">
        <DialogHeader>
          <div className="mx-auto mb-1 h-1.5 w-10 rounded-full bg-gray-300 dark:bg-gray-700 sm:hidden" aria-hidden />
          <DialogTitle className="pr-9 text-left text-lg">Add exercise{day ? ` · ${day}` : ""}</DialogTitle>
        </DialogHeader>
        <div className="relative">
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search: bench press, squats…" aria-label="Search exercises to add"
            className="w-full rounded-2xl border border-gray-200 bg-white py-3 pl-9 pr-3 text-base outline-none focus:ring-2 focus:ring-blue-500 dark:border-gray-700 dark:bg-gray-800" />
        </div>
        <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1 sm:-mx-6 sm:px-6" role="group" aria-label="Part of the body">
          {["all", ...PARTS].map((p) => (
            <button key={p} type="button" aria-pressed={part === p && !searching} onClick={() => { setPart(p); setQ("") }}
              className={`shrink-0 rounded-full px-3 py-1.5 text-sm font-medium ${part === p && !searching ? "bg-blue-600 text-white" : "bg-white text-gray-700 ring-1 ring-gray-200 dark:bg-gray-800 dark:text-gray-200 dark:ring-gray-700"}`}>{p === "all" ? "All" : categoryLabel(p)}</button>
          ))}
        </div>
        {list.length === 0
          ? <p className="rounded-2xl bg-gray-100 p-4 text-center text-sm text-gray-600 dark:bg-gray-800 dark:text-gray-300">No match. Try another word.</p>
          : (
            <ul className="max-h-[46dvh] divide-y divide-gray-100 overflow-y-auto rounded-2xl border border-gray-200 bg-white dark:divide-gray-700 dark:border-gray-700 dark:bg-gray-800">
              {list.map((e) => {
                const has = taken.includes(e.id)
                return (
                  <li key={e.id}>
                    <button type="button" disabled={has} onClick={() => { onPick(e.id); close(false) }} className="flex w-full items-center gap-3 px-4 py-3 text-left disabled:opacity-40 active:bg-gray-50 dark:active:bg-gray-700">
                      <ExerciseIcon id={e.id} category={e.category} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium text-gray-900 dark:text-gray-100">{e.name}</span>
                        <span className="block text-xs text-gray-500">{categoryLabel(e.category)}{has ? " · already in this day" : ""}</span>
                      </span>
                      {!has && <Plus size={18} className="shrink-0 text-blue-600" />}
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
      </DialogContent>
    </Dialog>
  )
}

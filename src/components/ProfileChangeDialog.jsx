import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "./ui/dialog";

/**
 * Asks before a change to weight, height, age or sex is applied, and says what it does to the numbers derived from it.
 * change: { field, from, to, lines: [text], rows: [{ key, label, from, to }], problem: "" } (null = closed).
 * A value outside the allowed range shows the problem in rose and cannot be applied.
 */
export default function ProfileChangeDialog({ change, onApply, onKeep, saving = false }) {
  return (
    <Dialog open={Boolean(change)} onOpenChange={(o) => { if (!o) onKeep(); }}>
      <DialogContent role="alertdialog" className="max-w-sm rounded-2xl p-5" onOpenAutoFocus={(e) => { e.preventDefault(); e.currentTarget.querySelector("[data-keep]")?.focus(); }}>
        {change && (
          <>
            <DialogHeader>
              <DialogTitle className="text-left text-lg">{change.title}</DialogTitle>
              <DialogDescription className="sr-only">What this change does to your goals</DialogDescription>
            </DialogHeader>
            {change.problem
              ? <p role="alert" className="text-sm font-medium text-rose-600 dark:text-rose-400">{change.problem}</p>
              : <div className="space-y-2 text-sm text-gray-700 dark:text-gray-200">{change.lines.map((l) => <p key={l}>{l}</p>)}</div>}
            {!change.problem && change.rows.length > 0 && (
              <table className="w-full text-sm" aria-label="Before and after">
                <thead><tr className="text-left text-xs text-gray-500 dark:text-gray-400"><th className="py-1 font-medium"><span className="sr-only">Number</span></th><th className="py-1 font-medium">Before</th><th className="py-1 font-medium">After</th></tr></thead>
                <tbody>
                  {change.rows.map((r) => (
                    <tr key={r.key} className="border-t border-gray-100 dark:border-gray-700">
                      <th scope="row" className="py-1.5 text-left font-normal">{r.label}</th>
                      <td className="py-1.5 tabular-nums text-gray-500 dark:text-gray-400">{r.from}</td>
                      <td className="py-1.5 font-semibold tabular-nums">{r.to}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            <div className="mt-1 grid grid-cols-2 gap-2">
              <button type="button" data-keep onClick={onKeep} className="min-h-11 rounded-2xl bg-gray-100 px-3 font-semibold text-gray-800 active:scale-[0.98] dark:bg-gray-700 dark:text-gray-100">Keep current</button>
              <button type="button" onClick={onApply} disabled={Boolean(change.problem) || saving} className="min-h-11 rounded-2xl bg-blue-600 px-3 font-semibold text-white active:scale-[0.98] disabled:opacity-50">Apply change</button>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

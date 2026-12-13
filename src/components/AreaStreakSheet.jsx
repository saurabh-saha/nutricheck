import { Plus } from "lucide-react";
import { Link } from "react-router-dom";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "./ui/dialog";


/**
 * The one streak sheet (F-718), for every area: a title, what counts, a small stat card, a link to where the goal is set, and the area's add button.
 * Health feeds it cycles; the other areas feed it days. Read-only. rows: [[label, value]].
 */
export default function AreaStreakSheet({ label, title, what, rows = [], link, cta, tone = "bg-blue-600", onClose }) {
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent aria-label={label} onOpenAutoFocus={(e) => e.preventDefault()} aria-describedby={undefined}
        className="mobile-sheet flex max-h-[90dvh] w-full max-w-md grid-cols-[minmax(0,1fr)] flex-col gap-3 overflow-y-auto p-4 pb-[max(1rem,env(safe-area-inset-bottom))] top-auto bottom-0 translate-y-0 rounded-t-3xl border-0 bg-gray-50 dark:bg-gray-900 sm:top-[50%] sm:bottom-auto sm:translate-y-[-50%] sm:rounded-2xl sm:p-6">
        <DialogHeader>
          <div className="mx-auto mb-1 h-1.5 w-10 rounded-full bg-gray-300 dark:bg-gray-700 sm:hidden" aria-hidden />
          <DialogTitle className="pr-9 text-left text-lg">{title}</DialogTitle>
        </DialogHeader>
        {what.map((t) => <p key={t} className="text-sm">{t}</p>)}
        {rows.length > 0 && (
          <div className="space-y-0.5 rounded-2xl bg-white p-3 text-sm dark:bg-gray-800">
            {rows.map(([k, v]) => <p key={k}>{k}: <b className="font-semibold">{v}</b></p>)}
          </div>
        )}
        {link && <Link to={link.to} onClick={onClose} className="inline-flex min-h-10 items-center text-xs font-semibold text-blue-600 underline dark:text-blue-400">{link.label}</Link>}
        <button type="button" onClick={() => { onClose(); cta.onClick(); }} className={`flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl ${tone} px-4 text-sm font-semibold text-white active:scale-[0.98]`}><Plus size={16} aria-hidden /> {cta.label}</button>
      </DialogContent>
    </Dialog>
  );
}
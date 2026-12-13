import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "./ui/dialog";
import { STATE_LINES } from "../utils/goalTracker";

/** "What do these mean?": a link under the Goals summary that opens the states in plain words. */
export default function GoalStatesSheet() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="mt-1 inline-flex min-h-11 items-center text-xs font-semibold text-blue-600 underline dark:text-blue-400">What do these mean?</button>
      {open && (
        <Dialog open onOpenChange={(o) => !o && setOpen(false)}>
          <DialogContent aria-label="What the goal states mean" aria-describedby={undefined} onOpenAutoFocus={(e) => e.preventDefault()}
            className="mobile-sheet flex max-h-[90dvh] w-full max-w-md grid-cols-[minmax(0,1fr)] flex-col gap-3 overflow-y-auto p-4 pb-[max(1rem,env(safe-area-inset-bottom))] top-auto bottom-0 translate-y-0 rounded-t-3xl border-0 bg-gray-50 dark:bg-gray-900 sm:top-[50%] sm:bottom-auto sm:translate-y-[-50%] sm:rounded-2xl sm:p-6">
            <DialogHeader>
              <div className="mx-auto mb-1 h-1.5 w-10 rounded-full bg-gray-300 dark:bg-gray-700 sm:hidden" aria-hidden />
              <DialogTitle className="pr-9 text-left text-lg">What the states mean</DialogTitle>
            </DialogHeader>
            <dl className="space-y-2 text-sm">
              {STATE_LINES.map(([k, v]) => <div key={k}><dt className="font-semibold">{k}</dt><dd className="text-gray-600 dark:text-gray-300">{v}</dd></div>)}
            </dl>
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}

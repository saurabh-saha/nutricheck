import { Dialog, DialogContent, DialogHeader, DialogTitle } from "./ui/dialog";
import { adviceNote } from "../utils/goalAdvice";

/** "Your week" (F-763): what to do this week, written like a good doctor, from the goal states by fixed rules (no network). Same dialog pattern as the score sheet. */
export default function AdviceSheet({ goals, profile = null, onClose }) {
  const n = adviceNote(goals, profile);
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent aria-describedby="advice-foot" data-testid="advice-sheet"
        className="mobile-sheet flex max-h-[85dvh] w-full max-w-md grid-cols-[minmax(0,1fr)] flex-col gap-3 overflow-y-auto p-4 pb-[max(1rem,env(safe-area-inset-bottom))] top-auto bottom-0 translate-y-0 sm:top-[50%] sm:bottom-auto sm:translate-y-[-50%]">
        <DialogHeader>
          <div className="mx-auto mb-1 h-1.5 w-10 rounded-full bg-gray-300 dark:bg-gray-700 sm:hidden" aria-hidden />
          <DialogTitle className="pr-9 text-left text-lg">Your week</DialogTitle>
        </DialogHeader>
        {n.intro && <p className="text-sm text-gray-800 dark:text-gray-100" data-testid="advice-intro">{n.intro}</p>}
        {n.focus.length > 0 && (
          <section aria-labelledby="advice-focus">
            <h3 id="advice-focus" className="mb-1 text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">This week, focus on</h3>
            <ul className="space-y-2 text-sm text-gray-800 dark:text-gray-100" data-testid="advice-focus">{n.focus.map((f) => <li key={f.id}>{f.text}</li>)}</ul>
          </section>
        )}
        {n.good.length > 0 && (
          <section aria-labelledby="advice-good">
            <h3 id="advice-good" className="mb-1 text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">Going well</h3>
            <p className="text-sm text-gray-800 dark:text-gray-100" data-testid="advice-good">{n.good.join(" ")}</p>
          </section>
        )}
        <p id="advice-foot" className="text-xs text-gray-500 dark:text-gray-400">General wellbeing tips, not medical advice.</p>
      </DialogContent>
    </Dialog>
  );
}

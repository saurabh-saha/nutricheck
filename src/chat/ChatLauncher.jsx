import { lazy, Suspense, useState } from "react";
import { MessageCircle, ChevronRight } from "lucide-react";

// The chat code is only fetched the first time it is opened, so Home stays light.
const ChatSheet = lazy(() => import("./ui/ChatSheet"));

/** The button on Home that opens the assistant. Once opened, the sheet stays mounted so the conversation survives closing it. */
export default function ChatLauncher({ onSaved }) {
  const [open, setOpen] = useState(false);
  const [everOpened, setEverOpened] = useState(false);
  return (
    <>
      <button type="button" onClick={() => { setEverOpened(true); setOpen(true); }} aria-haspopup="dialog"
        className="flex min-h-14 w-full items-center gap-3 rounded-3xl bg-blue-600 p-3.5 text-left text-white shadow-sm active:scale-[0.99]">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-white/20" aria-hidden><MessageCircle size={18} /></span>
        <span className="min-w-0 flex-1"><b className="block text-sm">Ask NutriCheck</b><span className="block truncate text-xs text-blue-100">Log food, water, a workout or meditation by chatting</span></span>
        <ChevronRight size={18} aria-hidden />
      </button>
      {everOpened && <Suspense fallback={null}><ChatSheet open={open} onOpenChange={setOpen} onSaved={onSaved} /></Suspense>}
    </>
  );
}

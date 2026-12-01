import { useEffect, useState } from "react"
import { CheckCircle2, CloudDownload, Plus, VideoOff } from "lucide-react"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "./ui/dialog"
import ExerciseIcon from "./ExerciseIcon"
import { formTipsFor } from "../utils/formTips"
import { videoUrl, isSavedOffline, saveForOffline } from "../utils/videos"

/**
 * How to do an exercise: the clip (when there is one), what it trains and the form cues. The cues ship with the
 * app; the clip plays from the copy saved on the phone when there is one, so both work at the gym with no signal.
 *   exercise: { id, name, part } | null   hasVideo: whether a clip exists   onLog: open the add sheet
 */
export default function HowToSheet({ exercise, hasVideo, onClose, onLog }) {
  const id = exercise?.id
  const tips = id ? formTipsFor(id) : null
  const [saved, setSaved] = useState(false)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    setFailed(false)
    if (id && hasVideo) isSavedOffline(id).then(setSaved)
  }, [id, hasVideo])

  return (
    <Dialog open={Boolean(exercise)} onOpenChange={(o) => { if (!o) onClose() }}>
      <DialogContent
        onOpenAutoFocus={(e) => e.preventDefault()}
        className="mobile-sheet w-full max-w-md max-h-[92dvh] overflow-y-auto overflow-x-hidden grid-cols-[minmax(0,1fr)] gap-3 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] top-auto bottom-0 translate-y-0 rounded-t-3xl border-0 bg-gray-50 dark:bg-gray-900 sm:top-[50%] sm:bottom-auto sm:translate-y-[-50%] sm:rounded-2xl sm:p-6">
        <DialogHeader>
          <div className="mx-auto mb-1 h-1.5 w-10 rounded-full bg-gray-300 dark:bg-gray-700 sm:hidden" aria-hidden />
          <DialogTitle className="flex items-center gap-2 pr-9 text-left text-lg">
            {id && <ExerciseIcon id={id} category={exercise.part} size={28} />} {exercise?.name}
          </DialogTitle>
          {tips && <p className="text-left text-xs text-gray-500 dark:text-gray-400">Works: {tips.works}</p>}
        </DialogHeader>

        {hasVideo && !failed ? (
          <div className="space-y-1.5">
            <video key={id} src={videoUrl(id)} controls playsInline muted loop preload="metadata" onError={() => setFailed(true)}
              className="aspect-video w-full rounded-2xl bg-black object-contain" />
            <p className="flex items-center gap-1 text-[11px] text-gray-500 dark:text-gray-400">
              {saved
                ? <><CheckCircle2 size={12} className="text-emerald-600" /> Saved on this phone: plays without signal.</>
                : <button type="button" onClick={() => saveForOffline([id]).then((s) => setSaved(s.includes(id)))} className="flex items-center gap-1 font-semibold text-blue-700 dark:text-blue-300"><CloudDownload size={12} /> Save for the gym</button>}
            </p>
          </div>
        ) : (
          <div className="flex items-center gap-2 rounded-2xl bg-white p-3 text-xs text-gray-500 dark:bg-gray-800 dark:text-gray-400">
            <VideoOff size={16} className="shrink-0" /> {failed ? "The video needs a connection the first time. The tips below work anywhere." : "Video coming soon. The tips below show how."}
          </div>
        )}

        {tips ? (
          <ol className="space-y-2 rounded-2xl bg-white p-3 dark:bg-gray-800">
            {tips.tips.map((t, i) => (
              <li key={i} className="flex gap-2.5 text-sm">
                <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-blue-100 text-[11px] font-bold text-blue-700 dark:bg-blue-500/15 dark:text-blue-300">{i + 1}</span>
                <span>{t}</span>
              </li>
            ))}
          </ol>
        ) : <p className="text-sm text-gray-500">No tips for this one yet.</p>}

        {onLog && (
          <button type="button" onClick={onLog} className="flex w-full items-center justify-center gap-1.5 rounded-2xl bg-blue-600 py-3 text-sm font-semibold text-white">
            <Plus size={16} /> Log sets
          </button>
        )}
      </DialogContent>
    </Dialog>
  )
}

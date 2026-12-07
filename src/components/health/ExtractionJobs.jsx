import { useEffect, useState } from "react";
import { Loader2, CheckCircle2, AlertTriangle, X, ChevronDown } from "lucide-react";
import { explain } from "../../utils/health/api";
import { progress } from "../../utils/health/job";
import { pageLabel } from "../../utils/health/chunks";

const CHIP = {
  queued: "bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300",
  running: "bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-200",
  retrying: "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200",
  done: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200",
  failed: "bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-200",
  cancelled: "bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300",
};
const mmss = (ms) => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, "0")}`;
const btn = "min-h-10 rounded-2xl px-3 text-sm font-semibold";

function useNow(active) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { if (!active) return; const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, [active]);
  return now;
}

function Job({ job, n, onReview, onRetry, onCancel, onDismiss, onManual }) {
  const [open, setOpen] = useState(false);
  const busy = job.status === "preparing" || job.status === "reading";
  const now = useNow(busy);
  const elapsed = mmss((job.endedAt || now) - job.startedAt);
  const p = progress(job.chunks, job.states);
  const failedChunks = job.chunks.filter((c) => job.states[c.id]?.status === "failed" || job.states[c.id]?.status === "cancelled");
  const failedPages = failedChunks.length ? failedChunks.map((c) => pageLabel(c.pages)).join(", ") : "";
  const found = job.result?.markers.length || 0;

  let line;
  if (job.status === "preparing") line = job.note || "Opening the file on your device";
  else if (job.status === "reading") line = p.active ? `Reading ${pageLabel(p.active.pages)} of ${job.pageCount}` : "Starting";
  else if (job.status === "done") line = `Done: found ${found} results`;
  else if (job.status === "partial") line = `Found ${found} results, but ${failedPages} could not be read`;
  else if (job.status === "cancelled") line = found ? `Cancelled after ${found} results` : "Cancelled";
  else line = explain(job.error);

  return (
    <li className="space-y-2 rounded-2xl bg-white p-3 dark:bg-gray-900/60" aria-label={`Report ${n}`}>
      <div className="flex items-start gap-2">
        {busy ? <Loader2 size={18} className="mt-0.5 shrink-0 animate-spin text-rose-500" aria-hidden />
          : job.status === "done" ? <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-emerald-600" aria-hidden />
          : <AlertTriangle size={18} className="mt-0.5 shrink-0 text-amber-600" aria-hidden />}
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold">Lab report {n}{job.pageCount ? ` · ${job.pageCount} page${job.pageCount > 1 ? "s" : ""}` : ""}</p>
          <p className="text-sm" role="status">{line}</p>
          <p className="text-xs text-gray-500 dark:text-gray-400">{elapsed}{busy ? " so far" : ""}</p>
        </div>
        {busy
          ? <button type="button" onClick={() => onCancel(job.id)} className={`${btn} text-rose-600`}>Cancel</button>
          : <button type="button" aria-label="Dismiss" onClick={() => onDismiss(job.id)} className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-gray-500"><X size={16} /></button>}
      </div>

      {job.status === "reading" && <div className="h-1.5 overflow-hidden rounded-full bg-gray-200 dark:bg-gray-700" role="progressbar" aria-valuenow={p.pct} aria-valuemin={0} aria-valuemax={100}><div className="h-full rounded-full bg-rose-500 transition-all" style={{ width: `${p.pct}%` }} /></div>}

      <p className="text-xs text-gray-500 dark:text-gray-400">
        Your file stays on this device.{" "}
        {job.imageChunks ? "Pages with text are sent as text with patient details removed; scanned pages are sent as small pictures. " : "Only the text of each page, with patient details removed, is sent. "}
        Nothing is saved until you press Save.
      </p>

      {job.chunks.length > 0 && (
        <>
          <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex min-h-9 items-center gap-1 text-xs font-medium text-gray-600 dark:text-gray-300">Details <ChevronDown size={14} className={open ? "rotate-180" : ""} aria-hidden /></button>
          {open && (
            <ul className="space-y-1">
              {job.chunks.map((c) => {
                const st = job.states[c.id]?.status || "queued";
                return <li key={c.id} className="flex items-center justify-between gap-2 text-xs"><span>{pageLabel(c.pages)}{c.kind === "image" ? " (picture)" : ""}</span><span className={`rounded-full px-2 py-0.5 ${CHIP[st]}`}>{st}{job.states[c.id]?.attempts > 1 && st !== "done" ? ` · try ${job.states[c.id].attempts}` : ""}</span></li>;
              })}
            </ul>
          )}
        </>
      )}

      {job.status === "done" && <button type="button" onClick={() => onReview(job)} className={`${btn} w-full bg-emerald-600 text-white`}>Review results</button>}
      {job.status === "partial" && (
        <div className="grid gap-2">
          <button type="button" onClick={() => onRetry(job.id)} className={`${btn} bg-rose-500 text-white`}>Retry {failedPages}</button>
          <button type="button" onClick={() => onReview(job)} className={`${btn} bg-emerald-600 text-white`}>Review what we have ({found})</button>
        </div>
      )}
      {job.status === "cancelled" && job.chunks.length > 0 && (
        <div className="grid gap-2">
          <button type="button" onClick={() => onRetry(job.id)} className={`${btn} bg-rose-500 text-white`}>Continue reading</button>
          {found > 0 && <button type="button" onClick={() => onReview(job)} className={`${btn} bg-emerald-600 text-white`}>Review what we have ({found})</button>}
        </div>
      )}
      {job.status === "failed" && (
        <div className="grid gap-2">
          {job.chunks.length > 0 && !["auth", "limit", "setup", "empty"].includes(job.error?.code) && <button type="button" onClick={() => onRetry(job.id)} className={`${btn} bg-rose-500 text-white`}>Try again</button>}
          <button type="button" onClick={() => onManual(job.id)} className={`${btn} bg-gray-100 dark:bg-gray-800`}>Add results by hand</button>
        </div>
      )}
    </li>
  );
}

/** Every report being read (or just finished), with progress, elapsed time, cancel and what to do next. */
export default function ExtractionJobs({ jobs, ...handlers }) {
  if (!jobs.length) return null;
  return (
    <section className="space-y-2 rounded-3xl bg-gray-50 p-4 dark:bg-gray-800/70" aria-label="Reading reports">
      <h2 className="font-semibold">{jobs.some((j) => j.status === "reading" || j.status === "preparing") ? "Reading your report" : "Your reports"}</h2>
      <ul className="space-y-2">{jobs.map((j, i) => <Job key={j.id} job={j} n={i + 1} {...handlers} />)}</ul>
    </section>
  );
}

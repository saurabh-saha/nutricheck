import { useState } from "react";
import { ChevronDown, Copy, Share2 } from "lucide-react";
import { doctorQuestions, plainSummary } from "../../utils/health/doctorQuestions";
import { copyText } from "../../utils/health/launch";
import { COPY } from "../../utils/health/copy";

/** A short checklist of questions from the out-of-range results, with Copy and Share of a plain-text summary for the visit. No AI. */
export default function DoctorQuestions({ guidance, markers, lastDate }) {
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState("");
  const list = doctorQuestions(guidance, markers);
  if (!list.length) return null;
  const text = plainSummary(guidance, markers, lastDate);
  const copy = async () => { const r = await copyText(text); setDone(r.ok ? "Copied" : "Couldn't copy. Select the text and copy it."); setTimeout(() => setDone(""), 2500); };
  const share = async () => { try { await navigator.share({ text }); } catch { /* cancelled */ } };
  return (
    <section className="rounded-2xl bg-white dark:bg-gray-900/60" aria-label={COPY.questions.heading}>
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex min-h-12 w-full items-center justify-between gap-2 px-3 text-left text-sm font-semibold">
        {COPY.questions.heading} ({list.reduce((n, q) => n + q.questions.length, 0)}) <ChevronDown size={16} className={`shrink-0 transition ${open ? "rotate-180" : ""}`} aria-hidden />
      </button>
      {open && (
        <div className="space-y-2 px-3 pb-3">
          <ul className="list-disc space-y-1 pl-5 text-sm">{list.flatMap((q) => q.questions.map((t) => <li key={q.key + t}>{t}</li>))}</ul>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={copy} className="flex min-h-10 items-center gap-1.5 rounded-full bg-gray-100 px-3 text-xs font-semibold dark:bg-gray-800"><Copy size={13} aria-hidden /> {COPY.questions.copy}</button>
            {typeof navigator !== "undefined" && navigator.share && <button type="button" onClick={share} className="flex min-h-10 items-center gap-1.5 rounded-full bg-gray-100 px-3 text-xs font-semibold dark:bg-gray-800"><Share2 size={13} aria-hidden /> {COPY.questions.share}</button>}
            {done && <span role="status" className="text-xs text-gray-600 dark:text-gray-300">{done}</span>}
          </div>
          <p className="text-xs text-gray-500 dark:text-gray-400">{COPY.notMedicalAdvice}</p>
        </div>
      )}
    </section>
  );
}

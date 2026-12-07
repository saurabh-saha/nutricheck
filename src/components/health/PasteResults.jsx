import { useMemo, useState } from "react";
import { Copy, Check, AlertTriangle } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "../ui/dialog";
import { buildPrompt, parsePaste } from "../../utils/health/paste";

const box = "w-full rounded-2xl border border-gray-200 bg-white p-3 text-xs dark:border-gray-700 dark:bg-gray-900";

/**
 * Two steps in one sheet: copy the prompt, then paste the answer. Reading happens on the device; nothing is sent anywhere.
 * onParsed({ date, lab, markers }) opens the review sheet.
 */
export default function PasteResults({ open, onClose, onParsed }) {
  const prompt = useMemo(buildPrompt, []);
  const [copied, setCopied] = useState(false);
  const [text, setText] = useState("");
  const [result, setResult] = useState(null);

  const copy = async () => {
    try { await navigator.clipboard.writeText(prompt); setCopied(true); setTimeout(() => setCopied(false), 2500); }
    catch { document.getElementById("health-prompt")?.select(); } // clipboard blocked: select it so Copy works by hand
  };
  const read = () => {
    const r = parsePaste(text);
    setResult(r);
    if (r.markers.length && !r.errors.length && !r.warnings.length) onParsed(r);
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent onOpenAutoFocus={(e) => e.preventDefault()}
        className="mobile-sheet flex max-h-[92dvh] w-full max-w-lg grid-cols-[minmax(0,1fr)] flex-col gap-3 overflow-y-auto p-4 pb-[max(1rem,env(safe-area-inset-bottom))] top-auto bottom-0 translate-y-0 rounded-t-3xl border-0 bg-gray-50 dark:bg-gray-900 sm:top-[50%] sm:bottom-auto sm:translate-y-[-50%] sm:rounded-2xl sm:p-6">
        <DialogHeader>
          <div className="mx-auto mb-1 h-1.5 w-10 rounded-full bg-gray-300 dark:bg-gray-700 sm:hidden" aria-hidden />
          <DialogTitle className="pr-9 text-left text-lg">Add results from your assistant</DialogTitle>
        </DialogHeader>

        <section className="space-y-2">
          <h3 className="text-sm font-semibold">Step 1. Get your results in a standard format</h3>
          <p className="text-xs text-gray-600 dark:text-gray-300">Copy this, paste it into ChatGPT (or any assistant) and attach or paste your lab report. Remove your name, phone, address and patient ID from the report first. What you give the assistant is covered by that service's own terms and settings, not by NutriCheck.</p>
          <textarea id="health-prompt" readOnly value={prompt} rows={5} className={`${box} font-mono`} aria-label="Prompt to copy" onFocus={(e) => e.target.select()} />
          <button type="button" onClick={copy} className="flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl bg-rose-500 px-4 text-sm font-semibold text-white">
            {copied ? <><Check size={16} /> Copied</> : <><Copy size={16} /> Copy the prompt</>}
          </button>
        </section>

        <section className="space-y-2">
          <h3 className="text-sm font-semibold">Step 2. Paste what it gave you</h3>
          <textarea value={text} onChange={(e) => { setText(e.target.value); setResult(null); }} rows={6} placeholder="Paste the JSON block here" className={`${box} font-mono`} aria-label="Pasted results" />
          <p className="text-xs text-gray-500 dark:text-gray-400">This is read on your device. Nothing is sent anywhere. Pasting the raw report instead only works if it already follows the standard format.</p>
          <button type="button" onClick={read} className="min-h-11 w-full rounded-2xl bg-emerald-600 px-4 text-sm font-semibold text-white active:scale-[0.98]">Read it</button>
        </section>

        {result && (
          <section className="space-y-2" aria-live="polite">
            <p className="text-sm font-medium">{result.markers.length ? `Found ${result.markers.length} results` : "No results found"}</p>
            {result.errors.length > 0 && (
              <ul className="space-y-1 rounded-2xl bg-rose-50 p-3 text-xs text-rose-900 dark:bg-rose-900/20 dark:text-rose-100" aria-label="Problems">
                {result.errors.map((e, i) => <li key={i} className="flex gap-1.5"><AlertTriangle size={13} className="mt-0.5 shrink-0" aria-hidden />{e.message}</li>)}
              </ul>
            )}
            {result.warnings.length > 0 && (
              <ul className="space-y-1 rounded-2xl bg-amber-50 p-3 text-xs text-amber-900 dark:bg-amber-900/20 dark:text-amber-100" aria-label="Things to check">
                {result.warnings.map((w, i) => <li key={i}>{w}</li>)}
              </ul>
            )}
            {result.markers.length > 0 && (
              <button type="button" onClick={() => onParsed(result)} className="min-h-11 w-full rounded-2xl bg-emerald-600 px-4 text-sm font-semibold text-white">Review the {result.markers.length} results</button>
            )}
          </section>
        )}
      </DialogContent>
    </Dialog>
  );
}

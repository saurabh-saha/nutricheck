import { useMemo, useRef, useState } from "react";
import { Copy, Check, AlertTriangle, Loader2, Sparkles } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "../ui/dialog";
import { buildPrompt, parsePaste, needsAi } from "../../utils/health/paste";
import { capStatus, overCapMessage } from "../../utils/health/limits";
import { stripIdentifiers } from "../../utils/health/identifiers";
import { parseWithAi, parseWithRetry, explain } from "../../utils/health/api";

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
  const [aiText, setAiText] = useState("");
  const [removed, setRemoved] = useState([]);
  const [ai, setAi] = useState({ status: "idle" }); // idle | reading | retrying | failed | done
  const abort = useRef(null);
  const cap = capStatus(text);
  const aiCap = capStatus(aiText);

  const copy = async () => {
    try { await navigator.clipboard.writeText(prompt); setCopied(true); setTimeout(() => setCopied(false), 2500); }
    catch { document.getElementById("health-prompt")?.select(); } // clipboard blocked: select it so Copy works by hand
  };
  // First the deterministic reader on the device. Only if it cannot read everything is the AI offered, and never without a click.
  const read = () => {
    const r = parsePaste(text);
    setResult(r);
    setAi({ status: "idle" });
    if (needsAi(r) && text.trim()) { const s = stripIdentifiers(text); setAiText(s.text); setRemoved(s.removed); }
    if (!needsAi(r) && !r.warnings.length) onParsed(r);
  };

  const sendToAi = async () => {
    const controller = new AbortController();
    abort.current = controller;
    const pasteId = crypto.randomUUID(); // a retry of this paste is not a second read
    try {
      const out = await parseWithRetry(() => parseWithAi(aiText, { pasteId, signal: controller.signal }), { onStatus: (status) => setAi({ status }) });
      const checked = parsePaste(JSON.stringify({ date: out.date, lab: out.lab, markers: out.markers }));
      setAi({ status: "done", result: checked, dropped: out.dropped || 0 });
    } catch (err) {
      setAi(err.code === "cancelled" ? { status: "idle" } : { status: "failed", message: explain(err) });
    }
  };
  const busy = ai.status === "reading" || ai.status === "retrying";
  const offerAi = needsAi(result);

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
          <div aria-live="polite">
            <div className="flex justify-between text-xs text-gray-500 dark:text-gray-400"><span>Size of your paste</span><span className={cap.over ? "font-semibold text-rose-600" : ""}>{cap.tokens.toLocaleString()} of {cap.max.toLocaleString()} tokens</span></div>
            <div className="mt-0.5 h-1 overflow-hidden rounded-full bg-gray-200 dark:bg-gray-700"><div className={`h-full rounded-full ${cap.over ? "bg-rose-500" : "bg-emerald-500"}`} style={{ width: `${cap.pct}%` }} /></div>
            {cap.over && <p className="mt-1 text-xs text-rose-700 dark:text-rose-300">{overCapMessage(text)}</p>}
          </div>
          <p className="text-xs text-gray-500 dark:text-gray-400">"Read it" works on your device and sends nothing. If the standard format is not found, you can choose to have our AI read your text.</p>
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

        {offerAi && (
          <section className="space-y-2 rounded-2xl bg-white p-3 dark:bg-gray-800" aria-label="Read with our AI">
            <h3 className="flex items-center gap-1.5 text-sm font-semibold"><Sparkles size={15} aria-hidden /> Let our AI read it</h3>
            <p className="text-xs text-gray-600 dark:text-gray-300">If you continue, the text below is sent to our AI model (Google Gemini) to read it. The function does not store it. Remove any personal details first. Obvious ones were taken out for you; check the text and edit it.</p>
            {removed.length > 0 && <p className="text-xs text-amber-800 dark:text-amber-200">Removed before sending: {removed.slice(0, 6).join(" · ")}{removed.length > 6 ? ` and ${removed.length - 6} more` : ""}</p>}
            <textarea value={aiText} onChange={(e) => setAiText(e.target.value)} rows={6} className={`${box} font-mono`} aria-label="Text that will be sent" disabled={busy} />
            <div className="flex justify-between text-xs text-gray-500 dark:text-gray-400"><span>To be sent</span><span className={aiCap.over ? "font-semibold text-rose-600" : ""}>{aiCap.tokens.toLocaleString()} of {aiCap.max.toLocaleString()} tokens</span></div>
            {aiCap.over && <p className="text-xs text-rose-700 dark:text-rose-300">{overCapMessage(aiText)}</p>}
            {busy ? (
              <div className="flex items-center gap-2 text-sm" role="status"><Loader2 size={16} className="animate-spin" aria-hidden />{ai.status === "retrying" ? "Trying once more…" : "Reading…"}
                <button type="button" onClick={() => abort.current?.abort()} className="ml-auto min-h-10 px-3 font-semibold text-rose-600">Cancel</button></div>
            ) : (
              <button type="button" disabled={!aiText.trim()} onClick={() => (aiCap.over ? setAi({ status: "failed", message: overCapMessage(aiText) }) : sendToAi())} aria-disabled={aiCap.over}
                className={`min-h-11 w-full rounded-2xl px-4 text-sm font-semibold text-white ${aiCap.over || !aiText.trim() ? "bg-gray-400" : "bg-rose-500 active:scale-[0.98]"}`}>Send to our AI and read</button>
            )}
            {ai.status === "failed" && <p role="alert" className="rounded-2xl bg-rose-50 p-3 text-xs text-rose-900 dark:bg-rose-900/20 dark:text-rose-100">{ai.message}</p>}
            {ai.status === "done" && (
              <div className="space-y-2" aria-live="polite">
                <p className="text-sm font-medium">Here is what we read: {ai.result.markers.length} results</p>
                {ai.dropped > 0 && <p className="text-xs text-amber-800 dark:text-amber-200">{ai.dropped} line{ai.dropped > 1 ? "s" : ""} could not be used and were left out.</p>}
                {[...ai.result.errors.map((e) => e.message), ...ai.result.warnings].map((m, i) => <p key={i} className="text-xs text-amber-800 dark:text-amber-200">{m}</p>)}
                <button type="button" disabled={!ai.result.markers.length} onClick={() => onParsed(ai.result)} className="min-h-11 w-full rounded-2xl bg-emerald-600 px-4 text-sm font-semibold text-white disabled:opacity-50">Review the {ai.result.markers.length} results</button>
              </div>
            )}
          </section>
        )}
      </DialogContent>
    </Dialog>
  );
}

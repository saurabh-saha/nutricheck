import { useEffect, useRef, useState } from "react";
import { Copy, Check, AlertTriangle, Loader2, Sparkles, ExternalLink, ClipboardPaste } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "../ui/dialog";
import { parsePaste, needsAi } from "../../utils/health/paste";
import { launchFor, copyText, readClipboardText } from "../../utils/health/launch";
import { capStatus, overCapMessage } from "../../utils/health/limits";
import { stripIdentifiers } from "../../utils/health/identifiers";
import { parseWithAi, parseWithRetry, explain } from "../../utils/health/api";

const box = "w-full rounded-2xl border border-gray-200 bg-white p-3 text-xs dark:border-gray-700 dark:bg-gray-900";

/**
 * Two steps in one sheet: copy the prompt, then paste the answer. Reading happens on the device; nothing is sent anywhere.
 * onParsed({ date, lab, markers }) opens the review sheet.
 */
export default function PasteResults({ open, onClose, onParsed, onManual }) {
  const [copied, setCopied] = useState(null); // null | { label, prefilled, ok } after a launch or copy
  const [launched, setLaunched] = useState(false);
  const [returned, setReturned] = useState(false); // came back to this tab after opening an assistant
  const [clipNote, setClipNote] = useState("");
  const [text, setText] = useState("");
  const [result, setResult] = useState(null);
  const [aiText, setAiText] = useState("");
  const [removed, setRemoved] = useState([]);
  const [ai, setAi] = useState({ status: "idle" }); // idle | reading | retrying | failed | done
  const abort = useRef(null);
  const cap = capStatus(text);
  const aiCap = capStatus(aiText);

  // Button press only: copy the full prompt, and open the assistant in a new tab (the link carries a short version of the prompt).
  // The tab is opened first, in the click itself, so the browser does not block it as a pop-up.
  const launch = (kind) => {
    const l = launchFor(kind);
    window.open(l.url, "_blank", "noopener,noreferrer");
    copyText(l.clipboardText).then((c) => setCopied({ label: l.label, prefilled: l.prefilled, ok: c.ok }));
    setLaunched(true); setReturned(false);
  };
  const copyOnly = async () => { const c = await copyText(launchFor("chatgpt").clipboardText); setCopied({ label: null, ok: c.ok }); };

  // Coming back from the assistant: offer to paste, but never read the clipboard until the person presses the button.
  useEffect(() => {
    if (!launched) return;
    const back = () => { if (document.visibilityState === "visible") setReturned(true); };
    document.addEventListener("visibilitychange", back);
    window.addEventListener("focus", back);
    return () => { document.removeEventListener("visibilitychange", back); window.removeEventListener("focus", back); };
  }, [launched]);

  const pasteFromClipboard = async () => {
    const r = await readClipboardText();
    if (r.ok) { setText(r.text); setResult(null); setClipNote(""); } else setClipNote(r.reason);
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

        <ol className="flex items-center gap-1 text-xs" aria-label="Steps">
          {["Open ChatGPT", "Paste", "Review"].map((label, i) => {
            const n = i + 1;
            const here = result ? 3 : launched || text.trim() ? 2 : 1;
            return (
              <li key={label} className={`flex flex-1 items-center gap-1.5 rounded-full px-2 py-1.5 ${n === here ? "bg-rose-500 font-semibold text-white" : n < here ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200" : "bg-gray-100 text-gray-500 dark:bg-gray-800 dark:text-gray-400"}`} aria-current={n === here ? "step" : undefined}>
                <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-white/30 text-[11px]">{n < here ? <Check size={12} /> : n}</span>{label}
              </li>
            );
          })}
        </ol>

        <section className="space-y-2">
          <h3 className="text-base font-semibold">1. Open ChatGPT</h3>
          <button type="button" onClick={() => launch("chatgpt")} className="flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-rose-500 px-4 text-base font-semibold text-white active:scale-[0.98]">
            <ExternalLink size={18} aria-hidden /> Open ChatGPT with the prompt
          </button>
          <p className="text-sm font-medium">In ChatGPT, attach your lab PDF and send. Then copy its answer.</p>
          <p className="text-xs text-gray-600 dark:text-gray-300">Remove your name, phone, address and patient ID from the report first. What you give ChatGPT is covered by your own ChatGPT settings and terms, not by NutriCheck.</p>
          {copied && (
            <p role="status" className="rounded-2xl bg-emerald-50 p-2.5 text-xs text-emerald-900 dark:bg-emerald-900/20 dark:text-emerald-100">
              {copied.ok ? (copied.label && copied.prefilled ? `Prompt copied. It should also be filled in on ${copied.label}; if not, paste it in the chat.` : copied.label ? `Prompt copied, paste it in the chat on ${copied.label}.` : "Prompt copied.") : "We couldn't copy automatically. Press and hold the text below, choose Select all, then Copy."}
            </p>
          )}
          {copied && !copied.ok && <textarea readOnly value={launchFor("chatgpt").clipboardText} rows={4} className={`${box} font-mono`} aria-label="Prompt to copy" onFocus={(e) => e.target.select()} />}
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => launch("claude")} className="min-h-10 rounded-full bg-gray-100 px-3 text-xs font-medium dark:bg-gray-800">Open Claude</button>
            <button type="button" onClick={() => launch("gemini")} className="min-h-10 rounded-full bg-gray-100 px-3 text-xs font-medium dark:bg-gray-800">Open Gemini</button>
            <button type="button" onClick={copyOnly} className="flex min-h-10 items-center gap-1 rounded-full bg-gray-100 px-3 text-xs font-medium dark:bg-gray-800"><Copy size={12} aria-hidden /> Copy prompt only</button>
          </div>
        </section>

        <section className="space-y-2">
          <h3 className="text-base font-semibold">2. Come back and paste</h3>
          {returned && !text.trim() && (
            <div className="space-y-2 rounded-2xl bg-sky-50 p-3 dark:bg-sky-900/20" role="status">
              <p className="text-sm font-medium">Paste ChatGPT's answer</p>
              <button type="button" onClick={pasteFromClipboard} className="flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl bg-sky-600 px-4 text-sm font-semibold text-white"><ClipboardPaste size={16} aria-hidden /> Paste from clipboard</button>
            </div>
          )}
          {clipNote && <p role="alert" className="text-xs text-rose-700 dark:text-rose-300">{clipNote}</p>}
          <textarea value={text} onChange={(e) => { setText(e.target.value); setResult(null); }} rows={6} placeholder="ChatGPT's answer goes here" className={`${box} font-mono`} aria-label="Pasted results" />
          {!returned && !text.trim() && <button type="button" onClick={pasteFromClipboard} className="min-h-10 text-xs font-medium text-sky-700 dark:text-sky-300">Paste from clipboard</button>}
          <div aria-live="polite">
            <div className="flex justify-between text-xs text-gray-500 dark:text-gray-400"><span>{text.length.toLocaleString()} characters</span><span className={cap.over ? "font-semibold text-rose-600" : ""}>{cap.tokens.toLocaleString()} of {cap.max.toLocaleString()} tokens</span></div>
            <div className="mt-0.5 h-1 overflow-hidden rounded-full bg-gray-200 dark:bg-gray-700"><div className={`h-full rounded-full ${cap.over ? "bg-rose-500" : "bg-emerald-500"}`} style={{ width: `${cap.pct}%` }} /></div>
            {cap.over && <p className="mt-1 text-xs text-rose-700 dark:text-rose-300">{overCapMessage(text)}</p>}
          </div>
        </section>

        <section className="space-y-2">
          <h3 className="text-base font-semibold">3. Review</h3>
          <button type="button" onClick={read} disabled={!text.trim()} className={`min-h-14 w-full rounded-2xl px-4 text-base font-semibold text-white ${text.trim() ? "bg-emerald-600 active:scale-[0.98]" : "bg-gray-400"}`}>Read my results</button>
          <p className="text-xs text-gray-500 dark:text-gray-400">{text.trim() ? "Reading happens on your device and sends nothing. If it can't read the text, you can choose to have our AI read it. You check every value before anything is saved." : "Paste the answer above first."}</p>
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
      {onManual && <button type="button" onClick={onManual} className="min-h-11 w-full text-sm font-medium text-gray-700 dark:text-gray-200">Or type the results in by hand</button>}
      </DialogContent>
    </Dialog>
  );
}

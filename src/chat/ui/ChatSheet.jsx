import { useEffect, useRef, useState } from "react";
import { Camera, Send, X, RotateCcw } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "../../components/ui/dialog";
import { useChat } from "./useChat";
import ProposalCard from "./ProposalCard";
import { fileToAttachment } from "./image";
import { LIMITS } from "../schema.js";

const chip = "min-h-9 rounded-full border border-blue-200 bg-white px-3.5 text-sm font-medium text-blue-700 active:scale-95 disabled:opacity-50 dark:border-blue-900 dark:bg-gray-800 dark:text-blue-300";

// A small table the assistant reads back (the sets of a lift, the items of a meal).
function ReadBack({ table }) {
  return (
    <div className="mt-1.5 w-full max-w-[96%] overflow-x-auto rounded-2xl border border-gray-200 bg-white p-2 dark:border-gray-700 dark:bg-gray-800" role="table" aria-label={table.title || "Read-back"}>
      <table className="w-full text-sm tabular-nums">
        <thead><tr>{table.columns.map((c) => <th key={c} className="px-2 py-1 text-left text-xs font-medium text-gray-500 dark:text-gray-400">{c}</th>)}</tr></thead>
        <tbody>{table.rows.map((r, i) => <tr key={i} className="border-t border-gray-100 dark:border-gray-700">{r.map((c, j) => <td key={j} className="px-2 py-1">{c}</td>)}</tr>)}</tbody>
      </table>
    </div>
  );
}

function Bubble({ m, chat, busy, onPickPhoto }) {
  const mine = m.role === "user";
  const open = !mine && !m.proposal?.status;
  return (
    <div className={`flex flex-col ${mine ? "items-end" : "items-start"}`}>
      {(m.text || m.attachments?.length) && (
        <div className={`max-w-[88%] rounded-2xl px-3.5 py-2 text-sm ${mine ? "bg-blue-600 text-white" : m.type === "error" ? "bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300" : "bg-gray-100 dark:bg-gray-800"}`}>
          {m.attachments?.map((a, i) => a.preview && <img key={i} src={a.preview} alt="Your photo" className="mb-1.5 max-h-40 rounded-xl" />)}
          {m.text}
          {m.type === "error" && m.retry && (
            <button type="button" onClick={() => chat.retry(m.id)} className="mt-1.5 flex items-center gap-1 font-semibold underline underline-offset-2"><RotateCcw size={13} aria-hidden /> Try again</button>
          )}
        </div>
      )}
      {m.table && <ReadBack table={m.table} />}
      {m.questions?.length > 0 && m.type === "clarify" && m.text !== m.questions[0].text && (
        <p className="mt-1 max-w-[88%] rounded-2xl bg-gray-100 px-3.5 py-2 text-sm font-medium dark:bg-gray-800">{m.questions[0].text}</p>
      )}
      {m.proposal && <div className="w-full max-w-[96%]"><ProposalCard message={m} chat={chat} /></div>}
      {open && m.requestImage && (
        <button type="button" onClick={onPickPhoto} disabled={busy} className={`${chip} mt-2 flex items-center gap-1.5`}><Camera size={15} aria-hidden /> Attach a photo</button>
      )}
      {open && m.requestImage && <p className="mt-1 max-w-[88%] text-xs text-gray-500 dark:text-gray-400">{m.requestImage.reason}</p>}
    </div>
  );
}

/** The assistant: a bottom sheet on phones, a centred panel from `sm`. */
export default function ChatSheet({ open, onOpenChange, onSaved }) {
  const { state, chat } = useChat({ onSaved });
  const [text, setText] = useState("");
  const [pending, setPending] = useState([]);
  const [photoError, setPhotoError] = useState("");
  const fileRef = useRef(null);
  const endRef = useRef(null);
  const { messages, busy } = state;
  const lastMsg = messages[messages.length - 1];

  useEffect(() => { endRef.current?.scrollIntoView?.({ block: "end" }); }, [messages.length, busy, open]);

  const send = async (override) => {
    const t = (override ?? text).trim();
    if (busy || (!t && !pending.length)) return;
    const atts = pending;
    setText(""); setPending([]);
    await chat.send({ text: t, attachments: atts });
  };
  const addPhotos = async (files) => {
    setPhotoError("");
    try {
      const list = await Promise.all([...files].slice(0, LIMITS.images - pending.length).map(fileToAttachment));
      setPending((p) => [...p, ...list]);
    } catch { setPhotoError("I couldn't read that photo. Try another one."); }
    if (fileRef.current) fileRef.current.value = "";
  };
  const tap = (s) => (s.domain ? chat.choose(s.domain) : s.action === "skip" ? chat.skip() : s.action === "restart" ? chat.start() : send(s.label ?? s));
  // A question marked optional always gets a Skip chip, so nothing can block a log on a detail the person doesn't know.
  const chipsFor = (m) => [...(m.suggestions || []), ...(m.type === "clarify" && m.questions?.[0]?.optional ? [{ label: "Skip", action: "skip" }] : [])];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent onOpenAutoFocus={(e) => e.preventDefault()}
        className="mobile-sheet flex h-[85dvh] w-full max-w-md flex-col gap-3 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] top-auto bottom-0 translate-y-0 rounded-t-3xl border-0 bg-gray-50 dark:bg-gray-900 sm:top-[50%] sm:bottom-auto sm:h-[640px] sm:max-h-[85dvh] sm:translate-y-[-50%] sm:rounded-2xl sm:p-5">
        <DialogHeader>
          <div className="mx-auto mb-1 h-1.5 w-10 rounded-full bg-gray-300 dark:bg-gray-700 sm:hidden" aria-hidden />
          <DialogTitle className="pr-9 text-left text-lg">Ask NutriCheck</DialogTitle>
          <DialogDescription className="sr-only">Chat to log food, mind, body and water.</DialogDescription>
        </DialogHeader>

        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain pr-0.5" role="log" aria-live="polite" aria-label="Conversation">
          {messages.map((m) => (
            <div key={m.id}>
              <Bubble m={m} chat={chat} busy={busy} onPickPhoto={() => fileRef.current?.click()} />
              {m === lastMsg && !busy && m.role === "assistant" && chipsFor(m).length > 0 && (
                <div className="mt-2 flex flex-wrap gap-2">
                  {chipsFor(m).map((s) => { const label = s.label ?? s; return <button key={label} type="button" className={chip} onClick={() => tap(typeof s === "string" ? { label: s } : s)}>{label}</button>; })}
                </div>
              )}
            </div>
          ))}
          {busy && <div className="flex gap-1 px-1 py-2" role="status" aria-label="Thinking">{[0, 1, 2].map((i) => <span key={i} className="h-2 w-2 animate-bounce rounded-full bg-gray-400" style={{ animationDelay: `${i * 120}ms` }} />)}</div>}
          <div ref={endRef} />
        </div>

        {pending.length > 0 && (
          <div className="flex gap-2">
            {pending.map((a, i) => (
              <div key={i} className="relative">
                <img src={a.preview} alt="Photo to send" className="h-14 w-14 rounded-xl object-cover" />
                <button type="button" aria-label="Remove photo" onClick={() => setPending((p) => p.filter((_, j) => j !== i))} className="absolute -right-1.5 -top-1.5 grid h-6 w-6 place-items-center rounded-full bg-gray-800 text-white"><X size={12} /></button>
              </div>
            ))}
          </div>
        )}
        {photoError && <p className="text-xs text-red-600">{photoError}</p>}

        <form action="#" noValidate onSubmit={(e) => { e.preventDefault(); e.stopPropagation(); send(); }} className="flex items-end gap-2">
          <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onChange={(e) => addPhotos(e.target.files)} aria-label="Choose a photo" />
          <button type="button" aria-label="Attach a photo" onClick={() => fileRef.current?.click()} disabled={busy || pending.length >= LIMITS.images}
            className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white text-gray-700 shadow-sm active:scale-95 disabled:opacity-40 dark:bg-gray-800 dark:text-gray-200"><Camera size={18} /></button>
          {/* Enter sends (Shift+Enter is a new line). Never lets the browser submit or navigate. */}
          <textarea value={text} rows={1} onChange={(e) => setText(e.target.value)} maxLength={LIMITS.text} placeholder="Type what you ate, drank or did…" aria-label="Message" enterKeyHint="send"
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && e.keyCode !== 229) { e.preventDefault(); e.stopPropagation(); send(); } }}
            className="max-h-28 min-h-11 min-w-0 flex-1 resize-none rounded-3xl border border-gray-200 bg-white px-4 py-2.5 text-base leading-6 dark:border-gray-700 dark:bg-gray-800 sm:text-sm" />
          <button type="submit" aria-label="Send" disabled={busy || (!text.trim() && !pending.length)}
            className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-blue-600 text-white active:scale-95 disabled:opacity-40"><Send size={18} /></button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

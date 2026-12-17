import { useEffect, useRef, useState } from "react";
import { MessageCircle, Send, Loader2, Plus, Copy, Check, RotateCw } from "lucide-react";
import { getAllEntries, MEALS } from "../utils/nutritionTracker";
import { getWaterDays } from "../utils/water";
import { getExerciseEntries } from "../utils/exerciseTracker";
import { getMeditationDays } from "../utils/meditation";
import { getWeightLog } from "../utils/weightStore";
import { askAboutMyData } from "../utils/gemini.jsx";
import { lookupLogged, saveRows, rowsTotal } from "../utils/askLog";
import { plannedToday, weekProgress, savedPlan, planSettings, weekCard, checkedOptions, saveTodayPlan, savePlanChanges } from "../utils/askPlan";
import { exerciseById } from "../utils/exercises";
import { useIntake } from "../context/ProfileContext";
import { usualDishes } from "../utils/mealPlan";
import { amountLabel } from "../utils/multiFood";
import { buildAskContext, ASK_EXAMPLES } from "../utils/askData";
import { toast } from "../hooks/use-toast";
import MuscleProgress from "./MuscleProgress";

const mealLabel = (key) => MEALS?.find((m) => m.key === key)?.label ?? key;

const CHAT_KEY = "nutricheck-ask-chat";
const MAX_KEPT = 20;
// The conversation stays for this browser tab, so leaving Home and coming back (or a reload) does not lose it. A question still waiting for its answer is dropped.
const loadChat = () => {
  try {
    const list = JSON.parse(sessionStorage.getItem(CHAT_KEY) || "[]");
    return (Array.isArray(list) ? list : []).filter((m) => m && m.q && (m.a || m.error))
      .map((m) => ({ ...m, logState: m.logState === "saving" ? "ask" : m.logState, planState: m.planState === "saving" ? "ask" : m.planState }));
  } catch { return []; }
};
const saveChat = (chat) => { try { sessionStorage.setItem(CHAT_KEY, JSON.stringify(chat.filter((m) => m.a || m.error).slice(-MAX_KEPT))); } catch { /* private mode */ } };

/** Home: a small chat box. The question goes with a short summary of the last two weeks and the answer comes back as plain text. Nothing is read until the first question. */
export default function AskMyData() {
  const [text, setText] = useState("");
  const [chat, setChat] = useState(loadChat); // [{ q, a, log, plan, logState, planState, error }]
  const [busy, setBusy] = useState(false);
  const { recommendedIntake } = useIntake();
  useEffect(() => { saveChat(chat); }, [chat]);
  const end = useRef(null);
  const [copied, setCopied] = useState("");
  const copy = async (key, text) => {
    try { await navigator.clipboard.writeText(text); setCopied(key); setTimeout(() => setCopied((c) => (c === key ? "" : c)), 1500); } catch { toast({ title: "Couldn't copy", description: "Select the text and copy it instead." }); }
  };
  const iconBtn = "inline-flex min-h-9 items-center gap-1 rounded-full px-2 text-xs text-gray-500 hover:text-gray-800 dark:text-gray-400 dark:hover:text-gray-100";
  const list = useRef(null);
  // Keep the newest message in view inside the chat list (not the page): when you send, when an answer or card arrives, and on first load.
  useEffect(() => { const el = list.current; if (el) el.scrollTop = el.scrollHeight; }, [chat, busy]);
  const box = useRef(null);
  const chatLen = useRef(0);
  const patchLast = (patch) => setChat((c) => c.map((m, i) => (i === c.length - 1 ? { ...m, ...patch } : m)));
  const patchAt = (at, patch) => setChat((c) => c.map((m, i) => (i === at ? { ...m, ...patch } : m)));

  const OK = /^(ok|okay|yes|yep|yeah|sure|do it|go ahead|confirm|update it|use it|add it|save it)[.! ]*$/i;
  const ask = async (q, retry = false) => {
    // A plain "ok" confirms the card waiting above, with no AI call.
    const waiting = chat.length ? chat.length - 1 : -1;
    const last = chat[waiting];
    if (!retry && OK.test(q.trim()) && last && (last.logState === "ask" || last.planState === "ask" || last.options?.some((o) => o.state === "ask"))) {
      setText("");
      setChat((c) => [...c, { q: q.trim(), a: "Done." }]);
      if (last.options?.some((o) => o.state === "ask")) confirmChange(waiting, last.options.findIndex((o) => o.state === "ask")); else if (last.planState === "ask") confirmPlan(waiting, last.plan); else confirmLog(waiting, last.log, last.rows);
      return;
    }
    const history = (retry ? chat.slice(0, -1) : chat).filter((m) => m.a).slice(-4).map((m) => ({ q: m.q, a: m.a }));
    const question = q.trim();
    if (question.length < 3 || busy) return;
    setText("");
    if (box.current) box.current.style.height = "auto";
    setBusy(true);
    // A retry puts the new try where the failed one was, so the chat doesn't fill with copies of the same question.
    chatLen.current = retry ? chat.length - 1 : chat.length;
    setChat((c) => [...(retry ? c.slice(0, -1) : c), { q: question }]);
    const done = (patch) => { patchLast(patch); setBusy(false); };
    try {
      const [entries, water, exercises, meditation, weight] = await Promise.all([
        getAllEntries().catch(() => []), getWaterDays().catch(() => ({})), getExerciseEntries().catch(() => []),
        getMeditationDays().catch(() => ({})), getWeightLog().catch(() => ({})),
      ]);
      const onAttempt = (n, max) => { if (n > 1) patchLast({ note: `Still trying (${n} of ${max})…` }); };
      const r = await askAboutMyData(question, buildAskContext({ entries, water, exercises, meditation, weight, planned: await plannedToday(exercises), week: await weekProgress(exercises), fullPlan: await savedPlan(exercises), planAnswers: await planSettings(), targets: recommendedIntake, usual: usualDishes(entries) }), { onAttempt, history });
      const options = r.planOptions ? await checkedOptions(r.planOptions, exercises) : [];
      const weekView = r.show === "week" ? await weekCard(exercises) : null;
      done({ a: r.answer, weekView, next: r.next || [], log: r.log, plan: r.plan, planState: r.plan ? "ask" : undefined, options: options.map((o) => ({ ...o, state: "ask" })), logState: r.log ? "loading" : undefined });
      if (r.log) {
        // The numbers are looked up now, so the card shows what Add will save.
        const at = chatLen.current;
        lookupLogged(r.log).then((rows) => patchAt(at, { rows, logState: "ask" })).catch((err) => patchAt(at, { logState: "failed", logError: err.message || "I couldn't work out the nutrition for that." }));
      }
    } catch (err) {
      done({ error: err.message || "Something went wrong. Please try again." });
    }
  };

  // The week card needs no AI: it is worked out from the plan and the log right here.
  const showWeek = async () => {
    if (busy) return;
    const card = await weekCard(await getExerciseEntries().catch(() => []));
    setChat((c) => [...c, { q: "My week by body part", a: card ? "Your week by body part, from your plan." : "You have no workout plan yet. Make one in Body > Plan.", weekView: card, next: [] }]);
  };

  const patchOption = (at, k, patch) => setChat((c) => c.map((m, i) => (i === at ? { ...m, options: m.options.map((o, j) => (j === k ? { ...o, ...patch } : o)) } : m)));
  const confirmChange = async (at, k) => {
    const option = chat[at]?.options?.[k];
    if (!option) return;
    patchOption(at, k, { state: "saving", error: null });
    try {
      await savePlanChanges(option.changes, await getExerciseEntries().catch(() => []), { perDay: option.perDay, addDay: option.addDay });
      // The other ways of doing the same thing are not needed once one is saved.
      setChat((c) => c.map((m, i) => (i === at ? { ...m, options: m.options.map((o, j) => (j === k ? { ...o, state: "done" } : { ...o, state: "skipped" })) } : m)));
      toast({ title: "✅ Plan updated", description: "Your weekly sets per muscle follow it." });
    } catch (err) {
      patchOption(at, k, { state: "ask", error: err.message || "Couldn't update your plan. Please try again." });
    }
  };

  const confirmPlan = async (at, plan) => {
    patchAt(at, { planState: "saving" });
    try {
      await saveTodayPlan(plan);
      patchAt(at, { planState: "done" });
      toast({ title: "✅ Today's workout updated", description: "Your saved plan is unchanged." });
    } catch (err) {
      patchAt(at, { planState: "ask", planError: err.message || "Couldn't update today's workout. Please try again." });
    }
  };

  const confirmLog = async (at, log, rows) => {
    patchAt(at, { logState: "saving" });
    try {
      const n = await saveRows(rows, log);
      patchAt(at, { logState: "done" });
      toast({ title: "✅ Added", description: `${n} ${n === 1 ? "food" : "foods"} to ${mealLabel(log.meal).toLowerCase()}` });
    } catch (err) {
      patchAt(at, { logState: "ask", logError: err.message || "Couldn't add that. Please try again." });
    }
  };

  return (
    <section aria-labelledby="ask-title" className="rounded-2xl border border-gray-200 bg-white p-3 dark:border-gray-700 dark:bg-gray-800" data-testid="ask-my-data">
      <h2 id="ask-title" className="flex items-center gap-2 text-sm font-semibold"><MessageCircle size={16} className="text-blue-600" aria-hidden="true" /> Ask about your data</h2>
      {chat.length === 0 && (
        <div className="mt-2 flex flex-wrap gap-2">
          <button type="button" onClick={showWeek} className="min-h-11 rounded-full bg-gray-100 px-3 text-xs text-gray-700 hover:bg-gray-200 dark:bg-gray-700 dark:text-gray-200">My week by body part</button>
          {ASK_EXAMPLES.map((e) => <button key={e} type="button" onClick={() => ask(e)} className="min-h-11 rounded-full bg-gray-100 px-3 text-xs text-gray-700 hover:bg-gray-200 dark:bg-gray-700 dark:text-gray-200">{e}</button>)}
        </div>
      )}
      {chat.length > 0 && (
        <div ref={list} className="mt-2 max-h-72 space-y-2 overflow-y-auto [scrollbar-width:thin] [color-scheme:light] dark:[color-scheme:dark]" aria-live="polite">
          {chat.map((m, i) => (
            <div key={i} className="space-y-1 text-sm">
              <div className="ml-auto flex w-fit max-w-[92%] items-center justify-end gap-1">
                {i === chat.length - 1 && !busy && (m.a || m.error) && <button type="button" onClick={() => ask(m.q, true)} className={iconBtn} aria-label="Retry this question"><RotateCw size={13} aria-hidden="true" /></button>}
                <button type="button" onClick={() => copy(`q${i}`, m.q)} className={iconBtn} aria-label="Copy question">{copied === `q${i}` ? <Check size={13} aria-hidden="true" /> : <Copy size={13} aria-hidden="true" />}</button>
                <p className="whitespace-pre-line rounded-2xl bg-blue-600 px-3 py-1.5 text-white">{m.q}</p>
              </div>
              {m.a ? (
                  <div>
                    <p className="w-fit max-w-[92%] whitespace-pre-line rounded-2xl bg-gray-100 px-3 py-1.5 dark:bg-gray-700">{m.a}</p>
                    <div className="flex gap-1">
                      <button type="button" onClick={() => copy(`a${i}`, m.a)} className={iconBtn} aria-label="Copy answer">{copied === `a${i}` ? <Check size={13} aria-hidden="true" /> : <Copy size={13} aria-hidden="true" />} {copied === `a${i}` ? "Copied" : "Copy"}</button>
                    </div>
                  </div>
                )
                : m.error ? (
                  <div className="flex w-fit max-w-[92%] flex-wrap items-center gap-2 rounded-2xl bg-red-50 px-3 py-1.5 text-red-700 dark:bg-red-900/20 dark:text-red-200">
                    <span>{m.error}</span>
                    {i === chat.length - 1 && !busy && <button type="button" onClick={() => ask(m.q, true)} className="min-h-9 rounded-full border border-red-300 px-3 text-xs font-medium dark:border-red-700">Try again</button>}
                  </div>
                )
                : <p className="flex w-fit items-center gap-2 px-3 py-1.5 text-gray-500"><Loader2 size={14} className="animate-spin" aria-hidden="true" /> {m.note || "Looking at your log…"}</p>}
              {m.weekView && <div className="max-w-[92%]" data-testid="ask-week-card"><MuscleProgress plan={m.weekView.plan} week={m.weekView.week} volumes={m.weekView.volumes} weekLabel={m.weekView.weekLabel} /></div>}
              {i === chat.length - 1 && !busy && m.next?.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-1" data-testid="ask-next">
                  {m.next.map((n) => <button key={n} type="button" onClick={() => ask(n)} className="min-h-11 rounded-full bg-gray-100 px-3 text-xs text-gray-700 hover:bg-gray-200 dark:bg-gray-700 dark:text-gray-200">{n}</button>)}
                </div>
              )}
              {m.options?.filter((o) => o.state !== "skipped").map((o, k) => (
                <div key={k} className="w-fit max-w-[92%] rounded-2xl border border-emerald-200 bg-emerald-50 px-3 py-2 dark:border-emerald-800 dark:bg-emerald-900/20" data-testid="ask-change-card">
                  <p className="text-xs font-semibold text-emerald-900 dark:text-emerald-100">{m.options.length > 1 ? `Option ${k + 1}` : "Update your plan"}</p>
                  <p className="mt-0.5 text-sm">{o.label}</p>
                  <ul className="mt-1 space-y-0.5 text-xs text-gray-600 dark:text-gray-300">
                    {o.addDay && <li>New training day: {o.addDay.map((e) => `${exerciseById(e.id)?.name ?? e.id} ${e.sets}x${e.reps}`).join(", ")}</li>}
                    {o.perDay && <li>Plan setting: up to {o.perDay} exercises a day</li>}
                    {o.changes.map((c) => c.remove ? <li key={`${c.session}-${c.id}`}>{c.session}: take out {exerciseById(c.id)?.name ?? c.id}</li> : <li key={`${c.session}-${c.id}`}>{c.session ? `${c.session}: ` : ""}{exerciseById(c.id)?.name ?? c.id}, {c.sets} sets{c.reps ? ` x ${c.reps}` : ""}{c.kg ? ` at ${c.kg} kg` : ""}</li>)}
                  </ul>
                  {o.preview && o.state !== "done" && (
                    <details className="mt-2" data-testid="ask-preview">
                      <summary className="min-h-9 cursor-pointer text-xs font-medium text-emerald-800 dark:text-emerald-200">See your week after this</summary>
                      <div className="mt-1"><MuscleProgress plan={o.preview.plan} week={o.preview.week} volumes={o.preview.volumes} weekLabel={o.preview.weekLabel} /></div>
                    </details>
                  )}
                  {o.error && <p className="mt-1 text-xs text-red-700 dark:text-red-300">{o.error}</p>}
                  {o.state === "done" ? <p className="mt-1 text-xs font-medium text-green-700 dark:text-green-300">Plan updated ✓</p> : (
                    <div className="mt-2 flex gap-2">
                      <button type="button" disabled={o.state === "saving"} onClick={() => confirmChange(i, k)} className="inline-flex min-h-11 items-center gap-1 rounded-full bg-emerald-600 px-4 text-sm font-medium text-white disabled:opacity-60">
                        {o.state === "saving" ? <Loader2 size={14} className="animate-spin" aria-hidden="true" /> : null} Update plan
                      </button>
                      {k === m.options.length - 1 && <button type="button" onClick={() => setChat((c) => c.map((x, y) => (y === i ? { ...x, options: x.options.map((z) => (z.state === "done" ? z : { ...z, state: "skipped" })) } : x)))} className="min-h-11 rounded-full px-3 text-sm text-gray-600 dark:text-gray-300">None of these</button>}
                    </div>
                  )}
                </div>
              ))}
              {m.plan && m.planState !== "skipped" && (
                <div className="w-fit max-w-[92%] rounded-2xl border border-blue-200 bg-blue-50 px-3 py-2 dark:border-blue-800 dark:bg-blue-900/20" data-testid="ask-plan-card">
                  <p className="text-xs font-semibold text-blue-900 dark:text-blue-100">Today's workout · this day only</p>
                  <ul className="mt-1 space-y-0.5 text-sm">
                    {m.plan.exercises.map((e) => <li key={e.id}>{exerciseById(e.id)?.name ?? e.id} <span className="text-xs text-gray-600 dark:text-gray-300">{e.sets} x {e.reps}{e.kg ? ` at ${e.kg} kg` : ""}</span></li>)}
                  </ul>
                  {m.planError && <p className="mt-1 text-xs text-red-700 dark:text-red-300">{m.planError}</p>}
                  {m.planState === "done" ? <p className="mt-1 text-xs font-medium text-green-700 dark:text-green-300">Updated for today ✓</p> : (
                    <div className="mt-2 flex gap-2">
                      <button type="button" disabled={m.planState === "saving"} onClick={() => confirmPlan(i, m.plan)} className="inline-flex min-h-11 items-center gap-1 rounded-full bg-blue-600 px-4 text-sm font-medium text-white disabled:opacity-60">
                        {m.planState === "saving" ? <Loader2 size={14} className="animate-spin" aria-hidden="true" /> : null} Use today
                      </button>
                      <button type="button" disabled={m.planState === "saving"} onClick={() => patchAt(i, { planState: "skipped" })} className="min-h-11 rounded-full px-3 text-sm text-gray-600 dark:text-gray-300">No thanks</button>
                    </div>
                  )}
                </div>
              )}
              {m.log && m.logState !== "skipped" && (
                <div className="w-fit max-w-[92%] rounded-2xl border border-blue-200 bg-blue-50 px-3 py-2 dark:border-blue-800 dark:bg-blue-900/20" data-testid="ask-log-card">
                  <p className="text-xs font-semibold text-blue-900 dark:text-blue-100">{mealLabel(m.log.meal)} · {m.log.day === 1 ? "yesterday" : "today"}</p>
                  {m.rows ? (
                    <ul className="mt-1 space-y-1 text-sm">
                      {m.rows.map((r, k) => (
                        <li key={k}>
                          <span className="font-medium">{amountLabel(r.item.baseQuantity, r.item.baseUnit)} {r.item.name}</span>
                          <span className="block text-xs text-gray-600 dark:text-gray-300">{Math.round(r.nutrition.calories)} kcal · P {Math.round(r.nutrition.protein)} g · C {Math.round(r.nutrition.carbs)} g · F {Math.round(r.nutrition.fat)} g</span>
                        </li>
                      ))}
                      <li className="border-t border-blue-200 pt-1 text-xs font-semibold dark:border-blue-800" data-testid="ask-log-total">Total {rowsTotal(m.rows).calories} kcal · P {rowsTotal(m.rows).protein} g · C {rowsTotal(m.rows).carbs} g · F {rowsTotal(m.rows).fat} g</li>
                    </ul>
                  ) : <p className="text-sm">{m.log.text}</p>}
                  {m.logState === "loading" && <p className="mt-1 flex items-center gap-1 text-xs text-gray-500"><Loader2 size={12} className="animate-spin" aria-hidden="true" /> Working out the numbers…</p>}
                  {m.logError && <p className="mt-1 text-xs text-red-700 dark:text-red-300">{m.logError}</p>}
                  {m.logState === "done" ? <p className="mt-1 text-xs font-medium text-green-700 dark:text-green-300">Added ✓</p> : m.logState === "failed" ? null : (
                    <div className="mt-2 flex gap-2">
                      <button type="button" disabled={m.logState !== "ask"} onClick={() => confirmLog(i, m.log, m.rows)} className="inline-flex min-h-11 items-center gap-1 rounded-full bg-blue-600 px-4 text-sm font-medium text-white disabled:opacity-60">
                        {m.logState === "saving" ? <Loader2 size={14} className="animate-spin" aria-hidden="true" /> : <Plus size={14} aria-hidden="true" />} Add
                      </button>
                      <button type="button" disabled={m.logState === "saving"} onClick={() => patchAt(i, { logState: "skipped" })} className="min-h-11 rounded-full px-3 text-sm text-gray-600 dark:text-gray-300">No thanks</button>
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
          <div ref={end} />
        </div>
      )}
      {chat.length > 0 && !busy && <button type="button" onClick={() => setChat([])} className="mt-1 text-xs text-gray-500 underline underline-offset-2 dark:text-gray-400">Clear chat</button>}
      <form className="mt-2 flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); ask(text); }}>
        <textarea ref={box} value={text} rows={1} maxLength={500} placeholder={chat[chat.length - 1]?.next?.[0] || "What did I have yesterday?"} aria-label="Ask a question about your logged data"
          onChange={(e) => { setText(e.target.value); const t = e.target; t.style.height = "auto"; const h = t.scrollHeight + 2; t.style.height = `${Math.min(h, 112)}px`; t.style.overflowY = h > 112 ? "auto" : "hidden"; }}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent?.isComposing) { e.preventDefault(); ask(text); } }}
          className="max-h-28 min-h-11 flex-1 resize-none overflow-y-hidden rounded-3xl border border-gray-300 bg-white px-4 py-2.5 text-sm leading-6 dark:border-gray-600 dark:bg-gray-900" />
        <button type="submit" disabled={busy || text.trim().length < 2} aria-label="Send" className="flex size-11 items-center justify-center rounded-full bg-blue-600 text-white disabled:opacity-40"><Send size={16} aria-hidden="true" /></button>
      </form>
      <p className="mt-1 text-[11px] text-gray-500 dark:text-gray-400">Answers use your last 14 days. The AI can make mistakes. Shift+Enter for a new line.</p>
    </section>
  );
}

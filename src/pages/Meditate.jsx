import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Flower2, Minus, Plus, Play, Pause, Check, Flame, RotateCcw, History as HistoryIcon } from "lucide-react";
import Layout from "../components/Layout";
import { Card } from "../components/GoalParts";
import MeditationDaySheet from "../components/MeditationDaySheet";
import { WeekDots } from "../components/MeditationCard";
import { MeditatePageSkeleton } from "../components/skeletons";
import { useMeditation } from "../hooks/useMeditation";
import { MEDITATION_MIN, MEDITATION_MAX, MEDITATION_PRESETS, fmtMinutes, meditationPct, fmtTime } from "../utils/meditationMath";

const TIMER_KEY = "nutricheck-meditation-timer";
const roundBtn = "grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white text-gray-800 shadow-sm active:scale-95 disabled:opacity-40 dark:bg-gray-700 dark:text-gray-100";

// The timer is stored as an end time (or the time left while paused), not as a count, so it stays right when the
// screen locks or the tab sleeps: the next tick just reads the clock again. It also survives a reload.
const readTimer = () => { try { return JSON.parse(localStorage.getItem(TIMER_KEY) || "null"); } catch { return null; } };
const writeTimer = (t) => { try { t ? localStorage.setItem(TIMER_KEY, JSON.stringify(t)) : localStorage.removeItem(TIMER_KEY); } catch { /* private mode */ } };

const clock = (ms) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

// A soft two-note chime and a short buzz. Browsers only allow sound after a tap, so the context is made on Start.
function useChime() {
  const ctx = useRef(null);
  const prepare = useCallback(() => {
    try { ctx.current ||= new (window.AudioContext || window.webkitAudioContext)(); ctx.current.resume?.(); } catch { /* no audio */ }
  }, []);
  const play = useCallback(() => {
    try { navigator.vibrate?.([200, 100, 200]); } catch { /* not supported */ }
    const c = ctx.current;
    if (!c) return;
    [523.25, 783.99].forEach((freq, i) => {
      const o = c.createOscillator(); const g = c.createGain();
      const t = c.currentTime + i * 0.45;
      o.frequency.value = freq; o.type = "sine";
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.25, t + 0.05); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.6);
      o.connect(g).connect(c.destination); o.start(t); o.stop(t + 1.7);
    });
  }, []);
  return { prepare, play };
}

export default function Meditate() {
  const { minutes, logs, goal, met, streak, week, add, addFor, removeFor, days, today, setGoal, loaded } = useMeditation();
  const [pick, setPick] = useState(null);
  const [length, setLength] = useState(null); // minutes for the timer or a manual add; starts at the goal
  const [timer, setTimer] = useState(readTimer); // { total (ms), endAt } running, or { total, left } paused
  const [now, setNow] = useState(Date.now());
  const [justDone, setJustDone] = useState(null);
  const chime = useChime();
  const len = length ?? goal;

  const running = timer && timer.endAt;
  const left = !timer ? 0 : running ? timer.endAt - now : timer.left;

  const finish = useCallback((elapsedMs, cue) => {
    writeTimer(null); setTimer(null);
    const m = Math.round(elapsedMs / 60000);
    if (cue) chime.play();
    if (m >= 1) { add(m); setJustDone(m); }
  }, [add, chime]);

  useEffect(() => {
    if (!running) return undefined;
    const tick = () => { setNow(Date.now()); };
    tick();
    const id = setInterval(tick, 500);
    document.addEventListener("visibilitychange", tick);
    return () => { clearInterval(id); document.removeEventListener("visibilitychange", tick); };
  }, [running]);

  useEffect(() => { if (running && timer.endAt - now <= 0) finish(timer.total, true); }, [running, timer, now, finish]);

  const start = () => {
    chime.prepare(); setJustDone(null);
    const total = len * 60000;
    const t = { total, endAt: Date.now() + total };
    writeTimer(t); setNow(Date.now()); setTimer(t);
  };
  const pause = () => { const t = { total: timer.total, left: Math.max(0, timer.endAt - Date.now()) }; writeTimer(t); setTimer(t); };
  const resume = () => { chime.prepare(); const t = { total: timer.total, endAt: Date.now() + timer.left }; writeTimer(t); setNow(Date.now()); setTimer(t); };
  const reset = () => { writeTimer(null); setTimer(null); };
  const elapsed = timer ? timer.total - left : 0;

  return (
    <Layout>
      <div className="mx-auto max-w-md space-y-4 pb-8">
        <div className="flex items-center justify-between gap-3">
          <h1 className="text-2xl font-bold">Meditate</h1>
          <Link to="/history?type=meditation" className="flex items-center gap-1 text-sm font-medium text-blue-600 dark:text-blue-400"><HistoryIcon size={15} /> History</Link>
        </div>

        {!loaded ? <MeditatePageSkeleton /> : (
          <>
            <section className="rounded-3xl bg-gray-50 p-4 dark:bg-gray-800/70" aria-label="Today">
              <div className="flex items-center gap-3">
                <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-2xl text-white ${met ? "bg-emerald-500" : "bg-violet-500"}`}><Flower2 size={20} aria-hidden /></span>
                <div className="min-w-0 flex-1">
                  <p className="flex items-baseline justify-between gap-2 text-sm">
                    <span className="font-semibold">{met ? "Done today" : "Today"}</span>
                    <span className="text-gray-500 dark:text-gray-400"><b className="text-gray-900 dark:text-white">{fmtMinutes(minutes)}</b> / {fmtMinutes(goal)}</span>
                  </p>
                  <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-gray-200 dark:bg-gray-700" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={meditationPct(minutes, goal)} aria-label="Meditation goal">
                    <div className={`h-full rounded-full transition-all ${met ? "bg-emerald-500" : "bg-violet-500"}`} style={{ width: `${meditationPct(minutes, goal)}%` }} />
                  </div>
                </div>
              </div>

              {timer ? (
                <div className="mt-5 text-center">
                  <p className="text-6xl font-light tabular-nums" role="timer" aria-live="off">{clock(left)}</p>
                  <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">{running ? "Breathe…" : "Paused"} · of {fmtMinutes(Math.round(timer.total / 60000))}</p>
                  <div className="mt-4 flex items-center justify-center gap-3">
                    <button type="button" onClick={reset} aria-label="Cancel timer" className={roundBtn}><RotateCcw size={16} /></button>
                    <button type="button" onClick={running ? pause : resume}
                      className="flex h-12 min-w-[8rem] items-center justify-center gap-2 rounded-full bg-violet-600 px-6 font-semibold text-white active:scale-95">
                      {running ? <><Pause size={18} /> Pause</> : <><Play size={18} /> Resume</>}
                    </button>
                    <button type="button" onClick={() => finish(elapsed, false)} disabled={elapsed < 30000} aria-label="Finish and save" className={roundBtn}><Check size={18} /></button>
                  </div>
                </div>
              ) : (
                <div className="mt-4 space-y-3">
                  {justDone && <p className="rounded-2xl bg-emerald-50 px-3 py-2 text-center text-sm font-medium text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-200">Nice. {fmtMinutes(justDone)} added.</p>}
                  <div className="flex items-center justify-center gap-4">
                    <button type="button" onClick={() => setLength(Math.max(1, len - 1))} disabled={len <= 1} aria-label="Less" className={roundBtn}><Minus size={16} /></button>
                    <span className="min-w-[5rem] text-center text-3xl font-semibold tabular-nums" aria-live="polite">{len}<span className="text-base font-medium text-gray-500"> min</span></span>
                    <button type="button" onClick={() => setLength(Math.min(180, len + 1))} aria-label="More" className={roundBtn}><Plus size={16} /></button>
                  </div>
                  <div className="flex justify-center gap-1.5" role="radiogroup" aria-label="Length">
                    {MEDITATION_PRESETS.map((m) => (
                      <button key={m} type="button" role="radio" aria-checked={m === len} onClick={() => setLength(m)}
                        className={`rounded-full px-4 py-1.5 text-sm font-medium transition ${m === len ? "bg-violet-600 text-white" : "bg-white text-gray-600 dark:bg-gray-700 dark:text-gray-200"}`}>{m}</button>
                    ))}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button type="button" onClick={start} className="flex h-12 items-center justify-center gap-2 rounded-2xl bg-violet-600 font-semibold text-white active:scale-[0.98]"><Play size={18} /> Start timer</button>
                    <button type="button" onClick={() => { add(len); setJustDone(len); }} className="h-12 rounded-2xl bg-white font-semibold text-gray-800 shadow-sm active:scale-[0.98] dark:bg-gray-700 dark:text-gray-100">I did it</button>
                  </div>
                </div>
              )}
            </section>

            <Card title="This week" Icon={Flame}
              right={<span className="text-xs text-gray-500 dark:text-gray-400">{streak > 0 ? `${streak} ${streak === 1 ? "day" : "days"} in a row` : "No streak yet"}</span>}>
              <WeekDots week={week} onPick={setPick} />
              {logs.length > 0 && (
                <ul className="mt-3 divide-y divide-gray-200 text-sm dark:divide-gray-700">
                  {[...logs].reverse().map((l) => (
                    <li key={l.id} className="flex justify-between py-1.5"><span className="text-gray-500 dark:text-gray-400">{fmtTime(l.at)}</span><span className="font-medium">{l.minutes} min</span></li>
                  ))}
                </ul>
              )}
            </Card>

            <MeditationDaySheet key={pick || "closed"} date={pick} today={today} days={days} goal={goal} defaultMinutes={goal} onAdd={addFor} onRemove={removeFor} onClose={() => setPick(null)} />

            <Card title="Daily goal">
              <div className="flex items-center justify-between gap-3">
                <span className="text-sm text-gray-500 dark:text-gray-400">Minutes a day</span>
                <div className="flex items-center gap-3">
                  <button type="button" onClick={() => setGoal(goal - 1)} disabled={goal <= MEDITATION_MIN} aria-label="Lower goal" className={roundBtn}><Minus size={16} /></button>
                  <span className="min-w-[3.5rem] text-center text-xl font-semibold tabular-nums" aria-live="polite">{goal} min</span>
                  <button type="button" onClick={() => setGoal(goal + 1)} disabled={goal >= MEDITATION_MAX} aria-label="Raise goal" className={roundBtn}><Plus size={16} /></button>
                </div>
              </div>
            </Card>
          </>
        )}
      </div>
    </Layout>
  );
}

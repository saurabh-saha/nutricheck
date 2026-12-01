import { useEffect, useMemo, useRef, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { Dumbbell, Sparkles, Loader2, ShieldCheck } from "lucide-react";
import Layout from "../components/Layout";
import GymPlanView from "../components/GymPlanView";
import PlanEditor from "../components/PlanEditor";
import { useHowTo } from "../hooks/useHowTo";
import { auth } from "../utils/firebaseConfig";
import { loadProfile, saveProfile } from "../utils/profile";
import { PARTS, LEVELS, FOCUSES, dehydratePlan, hydratePlan, planWeeks, withWeek } from "../utils/gymPlan";
import { checkPlan, daysAllowed, DAYS_BY_LEVEL, PER_DAY, WEEKDAYS } from "../utils/planRules";
import { templatePlan, finalPlan, planPossible, nearestPossible, PRESETS, startingWeights, loggedPerExercise, BLOCK_WEEKS } from "../utils/planFix";
import { plannerAnswers, blockLabel } from "../utils/currentPlan";
import { suggestPlanWithAI } from "../utils/gemini";
import { getExerciseEntries } from "../utils/exerciseTracker";
import { deriveBaseWeights } from "../utils/workoutStats";
import { toast } from "../hooks/use-toast";

const LEVEL_LABEL = Object.fromEntries(LEVELS.map((l) => [l.key, l.label]));

// The AI Gym Planner: three questions, then a week of workouts that passes every rule in
// docs/gym-planner/research.md. The AI writes it; anything it gets wrong is repaired, and if it can't be,
// the person gets our own plan for the same answers.
export default function GymPlanner() {
  const raw = useRef(null); // the profile as loaded, so saving keeps everything this page doesn't edit
  const [loaded, setLoaded] = useState(false);
  const [workouts, setWorkouts] = useState(3);
  const [level, setLevel] = useState("some");
  const [focus, setFocus] = useState("balanced");
  const [perDay, setPerDay] = useState(6); // the most exercises in a day
  const [log, setLog] = useState([]);
  const [aiPlan, setAiPlan] = useState(null); // the generated plan (stored shape), already checked
  const [customPlan, setCustomPlan] = useState(null); // the plan after you edited it
  const [aiStatus, setAiStatus] = useState("idle");
  const [aiError, setAiError] = useState("");
  const [aiNote, setAiNote] = useState("");
  const [answersChanged, setAnswersChanged] = useState(false);
  const [weekTab, setWeekTab] = useState(0);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);

  const logged = useMemo(() => deriveBaseWeights(log), [log]);
  // Weights from the log; for body parts with no log yet, a light estimate from body weight, sex and experience.
  const { kg: baseKg, estimated } = useMemo(() => startingWeights({ logged, exact: loggedPerExercise(log), bodyweight: raw.current?.weight, sex: raw.current?.sex, level }), [logged, log, level, loaded]); // eslint-disable-line react-hooks/exhaustive-deps
  const answers = { perWeek: workouts, level, focus, perDay };

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async () => {
      const entries = await getExerciseEntries().catch(() => []);
      setLog(entries);
      const p = await loadProfile().catch(() => null);
      raw.current = p || {};
      const a = plannerAnswers(p);
      setWorkouts(Number.isInteger(p?.workoutsPerWeek) ? a.perWeek : 3);
      setLevel(a.level); setFocus(a.focus); setPerDay(a.perDay);
      const saved = p?.gym?.plan?.sessions?.length ? p.gym.plan : null;
      setCustomPlan(saved?.edited ? saved : null);
      if (saved && !saved.edited) {
        // A plan made before today's rules: shown repaired (saving keeps the repaired one).
        const sessions = planWeeks(saved)[0].sessions;
        const ok = !checkPlan({ sessions }, a).length && JSON.stringify(finalPlan({ sessions }, { ...a, kg: startingWeights({ logged: deriveBaseWeights(entries), exact: loggedPerExercise(entries), bodyweight: p?.weight, sex: p?.sex, level: a.level }).kg }).plan?.sessions) === JSON.stringify(sessions);
        const est = startingWeights({ logged: deriveBaseWeights(entries), exact: loggedPerExercise(entries), bodyweight: p?.weight, sex: p?.sex, level: a.level }).kg;
        setAiPlan(ok ? { sessions } : finalPlan({ sessions }, { ...a, kg: est }).plan);
        if (!ok) setDirty(true);
      } else setAiPlan(null);
      setLoaded(true);
    });
    return () => unsubscribe();
  }, []);

  const edit = (fn) => (v) => { fn(v); setDirty(true); };
  const ask = () => { if (aiPlan || customPlan) setAnswersChanged(true); };

  // Change one answer; if the rest can't make a good plan with it, move them to the closest that can.
  const change = (field, value) => {
    const next = nearestPossible({ ...answers, [field]: value }, field);
    if (field === "level" && next.perWeek) {
      const [lo, hi] = DAYS_BY_LEVEL[value];
      next.perWeek = Math.min(hi, Math.max(lo, next.perWeek));
      Object.assign(next, nearestPossible(next, "level"));
    }
    setWorkouts(next.perWeek); setLevel(next.level); setFocus(next.focus); setPerDay(next.perDay);
    setDirty(true);
    ask();
  };

  // A quick pick sets all four answers at once.
  const pickPreset = (p) => {
    setLevel(p.answers.level); setWorkouts(p.answers.perWeek); setPerDay(p.answers.perDay); setFocus(p.answers.focus);
    setDirty(true);
    ask();
  };
  const activePreset = PRESETS.find((p) => p.answers.level === level && p.answers.perWeek === workouts && p.answers.perDay === perDay && p.answers.focus === focus);

  const ours = useMemo(() => (daysAllowed(level, workouts) ? templatePlan({ perWeek: workouts, level, focus, perDay, kg: baseKg }) : null), [workouts, level, focus, perDay, baseKg]);
  // The generated plan shows while it fits the answers (days, exercises a day, every rule); otherwise ours for them.
  const aiFits = useMemo(() => Boolean(aiPlan?.sessions?.length) && !checkPlan(aiPlan, answers).length, [aiPlan, workouts, level, focus, perDay]); // eslint-disable-line react-hooks/exhaustive-deps
  const shown = useMemo(() => {
    const stored = aiFits ? aiPlan : ours;
    return stored ? hydratePlan(stored) : null;
  }, [aiFits, aiPlan, ours]);
  // How to do each exercise on screen (the plan, or the one being edited): tap its icon.
  const planIds = useMemo(() => {
    const sessions = customPlan ? planWeeks(customPlan).flatMap((w) => w.sessions) : shown?.sessions ?? [];
    return [...new Set(sessions.flatMap((s) => s.exercises.map((e) => e.id)))];
  }, [customPlan, shown]);
  const howTo = useHowTo(planIds);

  // Your own edits: still checked, and anything off is pointed out (you decide).
  const customIssues = useMemo(() => {
    if (!customPlan) return [];
    const sessions = planWeeks(customPlan)[Math.min(weekTab, planWeeks(customPlan).length - 1)].sessions;
    return checkPlan({ sessions }, { ...answers, perWeek: sessions.length }).filter((i) => i.code !== "DAYS_ALLOWED" && i.code !== "DAYS");
  }, [customPlan, weekTab, level, focus, perDay]); // eslint-disable-line react-hooks/exhaustive-deps

  const changePlan = (plan) => {
    setCustomPlan((cur) => ({ ...(planWeeks(cur).length > 1 ? withWeek(cur, weekTab, plan.sessions) : plan), edited: true }));
    setDirty(true);
    setWorkouts(Math.min(7, Math.max(1, plan.sessions.length)));
  };

  const generate = async () => {
    setAiStatus("loading"); setAiError(""); setAnswersChanged(false);
    try {
      const one = await suggestPlanWithAI({
        level, focus, perWeek: workouts, perDay, weekNo: 1,
        parts: Object.fromEntries(PARTS.map((k) => [k, { days: 0, kg: baseKg[k] }])), // main-lift weights only
        current: [],
      });
      const out = finalPlan({ sessions: one.sessions }, { ...answers, kg: baseKg });
      if (out.issues.length) console.warn("AI plan didn't pass the checks:", out.issues);
      setAiPlan(out.plan);
      setAiNote(out.source === "ai" ? one.note : "Built from your answers: every muscle trained enough, in workouts that fit your limit.");
      setAiStatus("idle");
      setDirty(true);
    } catch (err) {
      setAiStatus("error");
      setAiError(err.status === 429 && err.message ? err.message : "Our planner is down right now.");
    }
  };
  const generateNow = () => {
    if (customPlan && !window.confirm("Make a new plan from your answers? Your edits will be replaced.")) return;
    setCustomPlan(null);
    generate();
  };

  const save = async () => {
    setSaving(true);
    const plan = customPlan || (aiFits ? aiPlan : null) || (ours ? { sessions: ours.sessions } : null);
    // The 4-week block starts today when the plan changes; otherwise it carries on.
    const same = JSON.stringify(raw.current?.gym?.plan?.sessions) === JSON.stringify(plan?.sessions);
    const start = same && raw.current?.gym?.start ? raw.current.gym.start : new Date().toISOString().slice(0, 10);
    const data = { ...(raw.current || {}), workoutsPerWeek: workouts, gym: { level, focus, perDay, start, plan: workouts ? plan : null } };
    try {
      await saveProfile(data);
      raw.current = data;
      setDirty(false);
      toast({ title: "✅ Plan saved", description: workouts ? `${workouts} days a week. Your workouts follow it from today.` : "No gym plan." });
    } catch (err) {
      console.error("Couldn't save the plan:", err);
      toast({ title: "Couldn't save", description: "Please try again.", variant: "destructive" });
    }
    setSaving(false);
  };

  const [lo, hi] = DAYS_BY_LEVEL[level];

  return (
    <Layout>
      <div className="mx-auto max-w-md space-y-4 pb-28">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold"><Dumbbell size={22} className="text-blue-600" /> Gym planner</h1>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">Answer three questions and get a week of workouts built from your log.</p>
        </div>

        {/* Quick picks: the most popular plans in one tap */}
        <section>
          <p className="mb-2 text-sm font-medium">Popular plans</p>
          <div className="grid grid-cols-3 gap-2">
            {PRESETS.map((p) => (
              <button key={p.key} type="button" aria-pressed={activePreset?.key === p.key} onClick={() => pickPreset(p)}
                className={`flex flex-col rounded-2xl border p-2.5 text-left transition active:scale-[0.98] ${activePreset?.key === p.key ? "border-blue-500 bg-blue-50 text-blue-800 dark:bg-blue-900/20 dark:text-blue-200" : "border-transparent bg-gray-50 text-gray-700 dark:bg-gray-800/70 dark:text-gray-200"}`}>
                <span className="text-sm font-semibold">{p.label}</span>
                <span className="mt-0.5 text-[10px] leading-tight text-gray-500 dark:text-gray-400">{p.sub}</span>
              </button>
            ))}
          </div>
          <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">Or answer the questions below.</p>
        </section>

        <section className="rounded-3xl bg-gray-50 p-4 dark:bg-gray-800/70">
          <p className="mb-2 text-sm font-medium">How long have you been lifting?</p>
          <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
            {LEVELS.map((l) => (
              <button key={l.key} type="button" aria-pressed={level === l.key} onClick={() => change("level", l.key)}
                className={`flex w-32 shrink-0 flex-col rounded-2xl border p-2.5 text-left transition ${level === l.key ? "border-blue-500 bg-blue-50 text-blue-800 dark:bg-blue-900/20 dark:text-blue-200" : "border-transparent bg-white text-gray-600 dark:bg-gray-900 dark:text-gray-300"}`}>
                <span className="text-sm font-semibold">{l.label}</span>
                <span className="text-[10px] text-gray-500 dark:text-gray-400">{l.sub}</span>
              </button>
            ))}
          </div>

          <p className="mb-2 mt-4 text-sm font-medium">How many days a week?</p>
          <div className="grid grid-cols-8 gap-1.5" role="radiogroup" aria-label="Workout days per week">
            {[0, 1, 2, 3, 4, 5, 6, 7].map((n) => {
              // A day count is open when some number of exercises a day makes a good plan with it (picking it moves that answer if needed).
              const ok = n === 0 || (daysAllowed(level, n) && PER_DAY.some((k) => planPossible({ ...answers, perWeek: n, perDay: k })));
              return (
                <button key={n} type="button" role="radio" aria-checked={workouts === n} disabled={!ok}
                  onClick={() => change("perWeek", n)}
                  className={`rounded-xl py-2.5 text-sm font-bold disabled:cursor-not-allowed disabled:opacity-30 ${workouts === n ? "bg-blue-600 text-white" : "bg-white text-gray-700 dark:bg-gray-900 dark:text-gray-200"}`}>{n}</button>
              );
            })}
          </div>
          <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
            {workouts === 0 ? "No gym plan: log exercise whenever you do it." : `Plans for ${LEVEL_LABEL[level].toLowerCase()} lifters run ${lo} to ${hi} days, so every muscle gets enough work and enough rest.`}
          </p>

          {workouts > 0 && (
            <>
              <p className="mb-2 mt-4 text-sm font-medium">At most how many exercises a day?</p>
              <div className="grid grid-cols-3 gap-1.5" role="radiogroup" aria-label="Exercises per day">
                {PER_DAY.map((k) => {
                  const ok = planPossible({ ...answers, perDay: k });
                  return (
                    <button key={k} type="button" role="radio" aria-checked={perDay === k} disabled={!ok} onClick={() => change("perDay", k)}
                      className={`rounded-xl py-2.5 text-sm font-bold disabled:cursor-not-allowed disabled:opacity-30 ${perDay === k ? "bg-blue-600 text-white" : "bg-white text-gray-700 dark:bg-gray-900 dark:text-gray-200"}`}>{k}</button>
                  );
                })}
              </div>
              <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
                {PER_DAY.some((k) => !planPossible({ ...answers, perDay: k }))
                  ? `Fewer than ${Math.min(...PER_DAY.filter((k) => planPossible({ ...answers, perDay: k })))} a day can't fit enough work for ${workouts} days and this goal. Add a day to make shorter workouts possible.`
                  : `About ${perDay * 10}–${perDay * 13} minutes a workout.`}
              </p>

              <p className="mb-2 mt-4 text-sm font-medium">What do you want to grow?</p>
              <div className="grid grid-cols-3 gap-1 rounded-xl bg-gray-100 p-1 dark:bg-gray-800" role="radiogroup" aria-label="Focus">
                {FOCUSES.map((f) => (
                  <button key={f.key} type="button" role="radio" aria-checked={focus === f.key} onClick={() => change("focus", f.key)}
                    className={`rounded-lg px-1 py-2 text-xs font-medium leading-tight ${focus === f.key ? "bg-white text-blue-700 shadow-sm dark:bg-gray-700 dark:text-white" : "text-gray-600 dark:text-gray-300"}`}>{f.label}</button>
                ))}
              </div>
            </>
          )}
        </section>

        {loaded && workouts > 0 && (
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold">{customPlan ? "Your plan" : aiFits ? "Your week" : "Your starting week"}</h2>
              <span className="flex items-center gap-1 text-[11px] text-gray-500 dark:text-gray-400"><ShieldCheck size={13} className="text-emerald-600" /> Checked against training research</span>
            </div>

            <button type="button" onClick={generateNow} disabled={aiStatus === "loading"}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-blue-600 py-3 text-sm font-semibold text-white shadow-lg shadow-blue-600/20 active:scale-[0.98] disabled:opacity-70">
              {aiStatus === "loading" ? <><Loader2 size={16} className="animate-spin" /> Building your week…</> : <><Sparkles size={16} /> {aiFits ? "Generate again with AI" : "Generate with AI"}</>}
            </button>
            {!aiPlan && !customPlan && aiStatus === "idle" && (
              <p className="text-xs text-gray-500 dark:text-gray-400">This week is built from your answers. Tap Generate and the AI will tailor one to your log.</p>
            )}
            {answersChanged && aiStatus !== "loading" && (
              <p className="text-xs font-medium text-blue-700 dark:text-blue-300">You changed your answers. Tap Generate to update the plan.</p>
            )}
            {aiStatus === "error" && (
              <p role="alert" className="rounded-2xl bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-900/20 dark:text-amber-100">{aiError} The week below is built from your answers. Tap Generate to try again.</p>
            )}
            {aiNote && aiFits && aiStatus === "idle" && !customPlan && <p className="text-sm text-gray-700 dark:text-gray-200">💡 {aiNote}</p>}

            {customPlan ? (
              <>
                <p className="text-xs text-gray-500 dark:text-gray-400">This is your own plan, so changing the answers won't change it.</p>
                {customIssues.length > 0 && (
                  <div className="rounded-2xl bg-amber-50 p-3 text-xs text-amber-900 dark:bg-amber-900/20 dark:text-amber-100">
                    <p className="mb-1 font-semibold">Worth a look</p>
                    <ul className="list-disc space-y-0.5 pl-4">{customIssues.slice(0, 4).map((i, k) => <li key={k}>{i.msg}</li>)}</ul>
                  </div>
                )}
                {planWeeks(customPlan).length > 1 && (
                  <div className="flex gap-1.5" role="tablist" aria-label="Week of the plan">
                    {planWeeks(customPlan).map((_, i) => (
                      <button key={i} type="button" role="tab" aria-selected={weekTab === i} onClick={() => setWeekTab(i)}
                        className={`rounded-full px-3.5 py-1.5 text-sm font-semibold ${weekTab === i ? "bg-blue-600 text-white" : "bg-white text-gray-600 dark:bg-gray-900 dark:text-gray-300"}`}>Week {i + 1}</button>
                    ))}
                  </div>
                )}
                <PlanEditor key={weekTab} plan={{ sessions: planWeeks(customPlan)[Math.min(weekTab, planWeeks(customPlan).length - 1)].sessions }} onChange={changePlan} onHowTo={howTo.open} hasVideo={howTo.has} />
              </>
            ) : shown ? (
              <>
                {estimated.length > 0 && (
                  <p className="text-xs text-gray-500 dark:text-gray-400">
                    {estimated.length === PARTS.length ? "Starting weights are" : `Starting weights for ${estimated.join(", ")} are`} a light guess from your body weight{raw.current?.weight ? "" : " (add it in your profile for a better guess)"}.
                    In week 1, pick the weight you can lift for every rep with 2 or 3 to spare. Your log takes over from there.
                  </p>
                )}
                <GymPlanView plan={shown} weekdays={WEEKDAYS[shown.sessions.length]} onHowTo={howTo.open} hasVideo={howTo.has} />
                <BlockCard start={raw.current?.gym?.start} />
                <button type="button" onClick={() => edit(setCustomPlan)({ ...dehydratePlan(shown), edited: true })}
                  className="flex w-full items-center justify-center gap-1.5 rounded-2xl border border-blue-300 py-2.5 text-sm font-semibold text-blue-700 dark:border-blue-700 dark:text-blue-300">Edit this plan: days, exercises, sets</button>
              </>
            ) : null}
          </section>
        )}

        <p className="px-1 text-xs text-gray-500 dark:text-gray-400">General guidance from training research, not medical advice. Stop if anything hurts, and check with a doctor if you have an injury or condition.</p>
      </div>

      {dirty && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-gray-200 bg-white/95 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur dark:border-gray-800 dark:bg-gray-900/95">
          <button type="button" onClick={save} disabled={saving}
            className="mx-auto block w-full max-w-md rounded-2xl bg-blue-600 py-3 text-sm font-semibold text-white disabled:opacity-70">{saving ? "Saving…" : "Save plan"}</button>
        </div>
      )}
      {howTo.sheet}
    </Layout>
  );
}

// The 4-week block: how to progress, and the lighter fourth week.
function BlockCard({ start }) {
  const now = blockLabel(start);
  const weeks = [
    { n: 1, title: "Build", text: "Do every set at the weights shown." },
    { n: 2, title: "Build", text: "Hit the top reps on every set? Add weight next time." },
    { n: 3, title: "Build", text: "Keep adding where you can, with good form." },
    { n: 4, title: "Lighter week", text: "Same workouts, about half the sets, 10% lighter. Then start again, stronger." },
  ];
  return (
    <section className="rounded-2xl bg-white p-3 dark:bg-gray-900">
      <div className="flex items-baseline justify-between gap-2">
        <p className="font-semibold">Your {BLOCK_WEEKS} weeks</p>
        {now.label && <p className="text-xs font-semibold text-blue-700 dark:text-blue-300">Now: {now.label}</p>}
      </div>
      <ol className="mt-2 grid grid-cols-4 gap-1.5">
        {weeks.map((w) => (
          <li key={w.n} className={`rounded-xl p-2 ${start && now.week === w.n - 1 ? "bg-blue-50 ring-1 ring-blue-500 dark:bg-blue-900/20" : "bg-gray-50 dark:bg-gray-800"}`}>
            <p className="text-[10px] font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">Week {w.n}</p>
            <p className={`text-xs font-semibold ${w.n === 4 ? "text-emerald-700 dark:text-emerald-300" : ""}`}>{w.title}</p>
          </li>
        ))}
      </ol>
      <ul className="mt-2 space-y-1 text-xs text-gray-600 dark:text-gray-300">
        <li><span className="font-semibold">Adding weight:</span> when you hit the top reps on every set, add 2.5 kg to upper-body lifts or 5 kg to leg and glute lifts next time (about 2–10%).</li>
        <li><span className="font-semibold">Week {BLOCK_WEEKS}:</span> {weeks[3].text}</li>
        <li><span className="font-semibold">Rest:</span> the days are spaced so no muscle is trained hard two days running.</li>
      </ul>
    </section>
  );
}

import { useEffect, useMemo, useRef, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { Dumbbell, Sparkles, Loader2, ShieldCheck, ChevronDown, ChevronRight } from "lucide-react";
import Layout from "../components/Layout";
import LogRow from "../components/LogRow";
import { ROUTES } from "../routes";
import { PlannerSkeleton } from "../components/skeletons";
import GymPlanView from "../components/GymPlanView";
import AddPlanExerciseSheet from "../components/AddPlanExerciseSheet";
import PlanExerciseSheet from "../components/PlanExerciseSheet";
import ResearchSheet from "../components/ResearchSheet";
import { useHowTo } from "../hooks/useHowTo";
import { auth } from "../utils/firebaseConfig";
import { loadProfile, saveProfile } from "../utils/profile";
import { PARTS, LEVELS, FOCUSES, dehydratePlan, hydratePlan, planWeeks, withWeek, planEdit } from "../utils/gymPlan";
import { checkPlan, daysAllowed, DAYS_BY_LEVEL, PER_DAY, WEEKDAYS } from "../utils/planRules";
import { templatePlan, finalPlan, planPossible, nearestPossible, PRESETS, startingWeights, loggedPerExercise } from "../utils/planFix";
import { plannerAnswers } from "../utils/currentPlan";
import { suggestPlanWithAI } from "../utils/gemini";
import { getExerciseEntries } from "../utils/exerciseTracker";
import { deriveBaseWeights } from "../utils/workoutStats";
import { toast } from "../hooks/use-toast";
import { getTodayDate } from "../utils/nutritionTracker";

const LEVEL_LABEL = Object.fromEntries(LEVELS.map((l) => [l.key, l.label]));
const FOCUS_LABEL = Object.fromEntries(FOCUSES.map((f) => [f.key, f.label]));
// "Plans for ___": reads right after "for".
const LEVEL_WHO = { new: "beginners", some: "lifters with a few months in", regular: "regular lifters" };
const DAY_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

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
  const [sheet, setSheet] = useState(null); // the exercise open in the sheet: { day, id }
  const [dayNote, setDayNote] = useState(""); // why a dimmed day count can't be picked
  const [researchOpen, setResearchOpen] = useState(false);
  const [nudge, setNudge] = useState(false); // Generate was tapped with nothing changed: point at the answers
  const [adding, setAdding] = useState(null); // the day (index) an exercise is being added to
  const [setupOpen, setSetupOpen] = useState(null); // null: open until there is a plan, then collapsed to a summary

  const logged = useMemo(() => deriveBaseWeights(log), [log]);
  // Weights from the log; for body parts with no log yet, a light estimate from body weight, sex and experience.
  const { kg: baseKg } = useMemo(() => startingWeights({ logged, exact: loggedPerExercise(log), bodyweight: raw.current?.weight, sex: raw.current?.sex, level }), [logged, log, level, loaded]); // eslint-disable-line react-hooks/exhaustive-deps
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

  const ask = () => { if (aiPlan || customPlan) setAnswersChanged(true); };

  // Change one answer; if the rest can't make a good plan with it, move them to the closest that can.
  const change = (field, value) => {
    setDayNote("");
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
    setDayNote("");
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

  // The plan being looked at, in stored form: your own edited week, or the generated one.
  const storedNow = useMemo(() => {
    if (customPlan) { const w = planWeeks(customPlan); return { sessions: w[Math.min(weekTab, w.length - 1)].sessions }; }
    return shown ? dehydratePlan(shown) : null;
  }, [customPlan, shown, weekTab]);
  const viewPlan = useMemo(() => (customPlan && storedNow ? hydratePlan(storedNow) : shown), [customPlan, storedNow, shown]);
  // Any change to the plan makes it yours (the generated one is copied first).
  const applyEdit = (next) => {
    if (customPlan) changePlan(next);
    else { setCustomPlan({ ...next, edited: true }); setDirty(true); }
  };
  // Which days differ from the generated plan (Reset day puts one back; Reset puts the whole plan back).
  const generated = useMemo(() => (shown ? dehydratePlan(shown) : null), [shown]);
  const editedDays = useMemo(() => (customPlan && storedNow && generated
    ? storedNow.sessions.map((d, i) => Boolean(generated.sessions[i]) && JSON.stringify(d.exercises) !== JSON.stringify(generated.sessions[i].exercises))
    : []), [customPlan, storedNow, generated]);
  const resetDay = (i) => applyEdit({ sessions: storedNow.sessions.map((d, j) => (j === i ? { ...d, exercises: generated.sessions[i].exercises } : d)) });
  const resetAll = () => { setCustomPlan(null); setDirty(true); };
  const sheetIndex = sheet ? storedNow?.sessions[sheet.day]?.exercises.findIndex((e) => e.id === sheet.id) : -1;
  const sheetEx = sheetIndex >= 0 ? storedNow.sessions[sheet.day].exercises[sheetIndex] : null;
  // The generated plan's sets for that exercise, so the sheet can put them back (none if you added it yourself).
  const sheetOriginal = useMemo(() => {
    if (!sheet || !shown) return null;
    return generated?.sessions[sheet.day]?.exercises.find((e) => e.id === sheet.id)?.sets ?? null;
  }, [sheet, shown, generated]);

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
  // Generate again needs a reason (a changed answer). Tapping it dimmed opens the answers and points at them.
  const canGenerate = answersChanged || !aiFits;
  const askForChange = () => {
    setSetupOpen(true); setNudge(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
    setTimeout(() => setNudge(false), 3500);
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
    const start = same && raw.current?.gym?.start ? raw.current.gym.start : getTodayDate();
    const data = { ...(raw.current || {}), workoutsPerWeek: workouts, gym: { level, focus, perDay, start, plan: workouts ? plan : null } };
    // Removing the plan the app started you with must stay removed (F-755).
    if (!workouts) data.defaultPlanDismissed = true;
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
  const hasPlan = Boolean(customPlan || shown);
  const setupShown = setupOpen ?? (loaded ? !hasPlan : true);
  // Open on today's workout when today is a training day.
  const todayIdx = Math.max(0, (WEEKDAYS[viewPlan?.sessions.length] || []).indexOf(DAY_SHORT[new Date().getDay()]));

  return (
    <Layout>
      <div className="space-y-4 pb-28">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold"><Dumbbell size={22} className="text-blue-600" /> Workout plan</h1>
          <div className="mt-2"><LogRow add={{ to: ROUTES.body, label: "Log a workout" }} history="body" /></div>
          {loaded && !hasPlan && <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">Answer three questions and get a week of workouts built from your log.</p>}
        </div>

        {/* Once there is a plan, the answers fold into one line. It stays put, and opens and closes the questions under it. */}
        {loaded && hasPlan && (
          <button type="button" onClick={() => setSetupOpen(!setupShown)} aria-expanded={setupShown}
            className={`flex w-full items-center gap-3 rounded-2xl bg-gray-50 p-3 text-left transition active:scale-[0.99] dark:bg-gray-800/70 ${nudge ? "ring-2 ring-blue-500" : ""}`}>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold">{workouts} days a week · {FOCUS_LABEL[focus]}</span>
              <span className="block truncate text-xs text-gray-500 dark:text-gray-400">{LEVEL_LABEL[level]} · up to {perDay} exercises a day</span>
            </span>
            <span className="flex shrink-0 items-center gap-1 text-sm font-semibold text-blue-700 dark:text-blue-300">{setupShown ? "Close" : "Change"} <ChevronDown size={16} aria-hidden className={`transition ${setupShown ? "rotate-180" : ""}`} /></span>
          </button>
        )}

        {nudge && <p role="status" className="-mt-2 px-1 text-xs font-medium text-blue-700 dark:text-blue-300">Change an answer first, then tap Generate again.</p>}

        {!loaded && <PlannerSkeleton />}

        {loaded && setupShown && <>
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
          {/* Only the day counts that suit this level; one that can't work with the answers is dimmed, and tapping it says why. */}
          <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${hi - lo + 1}, minmax(0, 1fr))` }} role="radiogroup" aria-label="Workout days per week">
            {Array.from({ length: hi - lo + 1 }, (_, i) => lo + i).map((n) => {
              const ok = PER_DAY.some((k) => planPossible({ ...answers, perWeek: n, perDay: k }));
              const workable = Array.from({ length: hi - lo + 1 }, (_, i) => lo + i).filter((d) => PER_DAY.some((k) => planPossible({ ...answers, perWeek: d, perDay: k })));
              return (
                <button key={n} type="button" role="radio" aria-checked={workouts === n} aria-disabled={!ok}
                  onClick={() => (ok ? change("perWeek", n) : setDayNote(`${n} days can't give every muscle enough work for ${LEVEL_WHO[level]}${focus === "balanced" ? "" : " with this goal"}. Try ${workable.length ? workable.join(", ").replace(/, (\d)$/, " or $1") : "another answer"} days${focus === "balanced" ? ", or grow your upper or lower body" : ""}.`))}
                  className={`rounded-xl py-2.5 text-sm font-bold ${workouts === n ? "bg-blue-600 text-white" : ok ? "bg-white text-gray-700 dark:bg-gray-900 dark:text-gray-200" : "bg-white/50 text-gray-400 dark:bg-gray-900/40 dark:text-gray-600"}`}>{n}</button>
              );
            })}
          </div>
          <p className={`mt-2 text-xs ${dayNote ? "font-medium text-amber-700 dark:text-amber-300" : "text-gray-500 dark:text-gray-400"}`} role={dayNote ? "status" : undefined}>
            {dayNote || (workouts === 0 ? "No gym plan: log exercise whenever you do it." : `Plans for ${LEVEL_WHO[level]} run ${lo} to ${hi} days, so every muscle gets enough work and enough rest.`)}
          </p>
          <button type="button" aria-pressed={workouts === 0} onClick={() => change("perWeek", workouts === 0 ? lo : 0)}
            className="mt-1 text-xs font-semibold text-blue-700 dark:text-blue-300">{workouts === 0 ? "Build a plan instead" : "I don't want a gym plan"}</button>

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
        </>}

        {loaded && workouts > 0 && (
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold">{customPlan ? "Your plan" : aiFits ? "Your week" : "Your starting week"}</h2>
              <button type="button" onClick={() => setResearchOpen(true)} aria-label="Research-checked: how your plan is checked"
                className="flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-800 active:scale-95 dark:bg-emerald-900/30 dark:text-emerald-200"><ShieldCheck size={13} aria-hidden /> Research-checked <ChevronRight size={12} aria-hidden /></button>
            </div>

            {!aiPlan && !customPlan && aiStatus === "idle" && (
              <p className="text-xs text-gray-500 dark:text-gray-400">This week is built from your answers. Tap Generate below and the AI will tailor one to your log.</p>
            )}
            {answersChanged && aiStatus !== "loading" && (
              <p className="text-xs font-medium text-blue-700 dark:text-blue-300">You changed your answers. Tap Generate below to update the plan.</p>
            )}
            {aiStatus === "error" && (
              <p role="alert" className="rounded-2xl bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-900/20 dark:text-amber-100">{aiError} The week below is built from your answers. Tap Generate below to try again.</p>
            )}
            {aiNote && aiFits && aiStatus === "idle" && !customPlan && <p className="text-sm text-gray-700 dark:text-gray-200">💡 {aiNote}</p>}

            {customPlan ? (
              <>
                <p className="flex items-center justify-between gap-2 text-xs text-gray-500 dark:text-gray-400">
                  <span>This is your own plan, so changing the answers won't change it.</span>
                  {shown && editedDays.some(Boolean) && (
                    <button type="button" onClick={() => { if (window.confirm("Put the whole plan back to the generated one? Your changes will be lost.")) resetAll(); }}
                      className="shrink-0 font-semibold text-blue-700 dark:text-blue-300">Reset all</button>
                  )}
                </p>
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
                <GymPlanView key={`${weekTab}-${storedNow.sessions.length}`} plan={viewPlan} tabbed initialDay={todayIdx} weekdays={WEEKDAYS[storedNow.sessions.length]} onPick={(e, day) => setSheet({ day, id: e.id })} onAdd={setAdding} editedDays={editedDays} onResetDay={resetDay} onHowTo={howTo.open} hasVideo={howTo.has} />
              </>
            ) : shown ? (
              <>
                <GymPlanView key={shown.sessions.length} plan={shown} tabbed initialDay={todayIdx} weekdays={WEEKDAYS[shown.sessions.length]} onPick={(e, day) => setSheet({ day, id: e.id })} onAdd={setAdding} onHowTo={howTo.open} hasVideo={howTo.has} />
              </>
            ) : null}
          </section>
        )}

        <p className="px-1 text-xs text-gray-500 dark:text-gray-400">General guidance from training research, not medical advice. Stop if anything hurts, and check with a doctor if you have an injury or condition.</p>
      </div>

      {/* Generate and Save, side by side. Generate wakes up when your answers change (or while the week is only our own build, not an AI one yet); Save when anything changed. */}
      {loaded && (dirty || workouts > 0) && (
        <div className="fixed inset-x-0 bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-30 border-t border-gray-200 bg-white/95 px-4 pb-4 pt-3 backdrop-blur dark:border-gray-800 dark:bg-gray-900/95">
          <div className="mx-auto flex w-full max-w-md gap-2">
            {workouts > 0 && (
              <button type="button" onClick={canGenerate ? generateNow : askForChange} disabled={aiStatus === "loading"} aria-disabled={!canGenerate}
                className={`flex flex-1 items-center justify-center gap-1.5 rounded-2xl border py-3 text-sm font-semibold active:scale-[0.98] disabled:opacity-70 ${canGenerate ? "border-blue-300 text-blue-700 dark:border-blue-700 dark:text-blue-300" : "border-gray-200 text-gray-400 dark:border-gray-700 dark:text-gray-500"}`}>
                {aiStatus === "loading" ? <><Loader2 size={16} className="animate-spin" /> Building…</> : <><Sparkles size={16} aria-hidden /> {aiFits || customPlan ? "Generate again" : "Generate with AI"}</>}
              </button>
            )}
            <button type="button" onClick={save} disabled={saving || !dirty}
              className="flex-1 rounded-2xl bg-blue-600 py-3 text-sm font-semibold text-white active:scale-[0.98] disabled:bg-gray-200 disabled:text-gray-400 dark:disabled:bg-gray-800 dark:disabled:text-gray-600">{saving ? "Saving…" : "Save plan"}</button>
          </div>
        </div>
      )}
      <PlanExerciseSheet open={Boolean(sheet)} onOpenChange={(o) => !o && setSheet(null)} exercise={sheetEx}
        day={sheet && (WEEKDAYS[storedNow?.sessions.length]?.[sheet.day] ?? `Day ${sheet.day + 1}`)} original={sheetOriginal} onHowTo={howTo.open}
        onSets={(sets) => applyEdit(planEdit.setSets(storedNow, sheet.day, sheetIndex, sets))}
        onRemove={() => applyEdit(planEdit.removeExercise(storedNow, sheet.day, sheetIndex))} />
      <AddPlanExerciseSheet open={adding !== null} onOpenChange={(o) => !o && setAdding(null)}
        day={adding !== null ? (WEEKDAYS[storedNow?.sessions.length]?.[adding] ?? `Day ${adding + 1}`) : ""}
        taken={adding !== null ? (storedNow?.sessions[adding]?.exercises.map((e) => e.id) ?? []) : []}
        onPick={(id) => { applyEdit(planEdit.addExercise(storedNow, adding, id)); setSheet({ day: adding, id }); }} />
      <ResearchSheet open={researchOpen} onOpenChange={setResearchOpen} />
      {howTo.sheet}
    </Layout>
  );
}

// Small helpers for showing a planned exercise next to what was logged.

/** "30–45 kg", "12→6 reps": what a planned exercise asks for, in a few words. */
export const planTarget = (e) => {
  const kgs = e.setsDetail.map((x) => x.kg).filter((k) => k > 0)
  const reps = e.setsDetail.map((x) => x.reps)
  const weight = e.kg === 0 ? "bodyweight" : kgs.length ? (Math.min(...kgs) === Math.max(...kgs) ? `${kgs[0]} kg` : `${Math.min(...kgs)}–${Math.max(...kgs)} kg`) : "start light"
  const repsText = reps[0] === reps[reps.length - 1] ? `${e.sets} × ${reps[0]}` : `${reps[0]}→${reps[reps.length - 1]} reps`
  return `${repsText} · ${weight}`
}

/** Sets logged so far for a planned exercise on the day, from that day's cards. */
export const doneSets = (ex, cards) => cards.find((c) => c.exerciseId === ex.id && c.kind === "reps")?.sets.length ?? 0

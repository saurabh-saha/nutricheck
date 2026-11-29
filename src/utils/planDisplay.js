// Small helpers for showing a planned exercise next to what was logged.

/** Sets logged so far for a planned exercise on the day, from that day's cards. */
export const doneSets = (ex, cards) => cards.find((c) => c.exerciseId === ex.id && c.kind === "reps")?.sets.length ?? 0

/** The planned sets still to do, as { reps, kg } for the add sheet (once the plan is met, the last set again). */
export const remainingSets = (ex, done) => ex.setsDetail.slice(Math.min(done, ex.setsDetail.length - 1)).map((x) => ({ reps: x.reps, kg: x.kg || 0 }))

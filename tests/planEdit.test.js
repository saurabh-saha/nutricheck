import { describe, test, expect } from 'vitest'
import { buildPlan, buildPlan as buildPlanFor, plannedVolume, dehydratePlan, hydratePlan, planEdit, planWeeks, weekIndexFor, withWeek, planFromWeeks, PARTS, MAX_DAYS } from '../src/utils/gymPlan.js'

const parts = (days, kg = {}) => Object.fromEntries(PARTS.map((p) => [p, { days: days[p] ?? 0, kg: kg[p] ?? '' }]))
const base = () => dehydratePlan(buildPlan({ perWeek: 2, parts: parts({ chest: 2, back: 2 }, { chest: 40 }) }))

describe('editing a plan', () => {
  test('a built plan survives the round trip and hydrates for the app', () => {
    const built = buildPlan({ perWeek: 2, parts: parts({ chest: 2, back: 2 }, { chest: 40 }) })
    const back = hydratePlan(dehydratePlan(built))
    expect(back.sessions.map((s) => s.exercises.map((e) => e.id))).toEqual(built.sessions.map((s) => s.exercises.map((e) => e.id)))
    expect(back.weeklySets).toEqual(built.weeklySets)
    expect(back.days).toEqual(built.days)
    const bench = back.sessions[0].exercises.find((e) => e.id === 'chest-press')
    expect(bench.setsDetail.map((x) => x.kg)).toEqual(built.sessions[0].exercises.find((e) => e.id === 'chest-press').setsDetail.map((x) => x.kg))
    expect(bench.pyramid).toBe(true)
    expect(bench.name).toBe('Chest press')
  })

  test('add and remove days; the plan stays under 7 days; empty days are dropped when it is used', () => {
    let p = base()
    const n = p.sessions.length
    p = planEdit.addDay(p)
    expect(p.sessions).toHaveLength(n + 1)
    expect(p.sessions[n].name).toBe(`Day ${n + 1}`)
    expect(hydratePlan(p).sessions).toHaveLength(n) // the new day has nothing in it yet
    for (let i = 0; i < 10; i++) p = planEdit.addDay(p)
    expect(p.sessions).toHaveLength(MAX_DAYS)
    p = planEdit.removeDay(p, 0)
    expect(p.sessions).toHaveLength(MAX_DAYS - 1)
  })

  test('rename, reorder days', () => {
    let p = planEdit.renameDay(base(), 0, 'Chest day')
    expect(p.sessions[0].name).toBe('Chest day')
    const second = p.sessions[1].name
    p = planEdit.moveDay(p, 0, 1)
    expect(p.sessions[0].name).toBe(second)
    expect(planEdit.moveDay(p, 0, -1).sessions[0].name).toBe(second) // can't go past the top
  })

  test('add, remove and reorder exercises; no duplicates in a day', () => {
    let p = planEdit.addDay(base(), 'Legs')
    const i = p.sessions.length - 1
    p = planEdit.addExercise(p, i, 'leg-press')
    p = planEdit.addExercise(p, i, 'leg-press')
    p = planEdit.addExercise(p, i, 'squat')
    expect(p.sessions[i].exercises.map((e) => e.id)).toEqual(['leg-press', 'squat'])
    expect(p.sessions[i].exercises[0].sets).toHaveLength(3)
    p = planEdit.moveExercise(p, i, 1, -1)
    expect(p.sessions[i].exercises.map((e) => e.id)).toEqual(['squat', 'leg-press'])
    p = planEdit.removeExercise(p, i, 0)
    expect(p.sessions[i].exercises.map((e) => e.id)).toEqual(['leg-press'])
    const h = hydratePlan(p)
    expect(h.days.legs).toBe(1)
    expect(h.weeklySets.legs).toBe(3)
  })

  test('sets: change reps and weight, add (copies the last), remove (keeps one)', () => {
    let p = planEdit.addDay(base(), 'Chest')
    const i = p.sessions.length - 1
    p = planEdit.addExercise(p, i, 'bench')
    p = planEdit.setSet(p, i, 0, 0, { reps: 12, kg: 30 })
    p = planEdit.setSet(p, i, 0, 1, { reps: 10, kg: 35 })
    p = planEdit.addSet(p, i, 0)
    // a new exercise starts with 3 sets; the 4th copies the 3rd
    expect(p.sessions[i].exercises[0].sets).toEqual([{ reps: 12, kg: 30 }, { reps: 10, kg: 35 }, { reps: 10, kg: null }, { reps: 10, kg: null }])
    for (let k = 0; k < 10; k++) p = planEdit.addSet(p, i, 0)
    expect(p.sessions[i].exercises[0].sets).toHaveLength(8)
    for (let k = 0; k < 10; k++) p = planEdit.removeSet(p, i, 0, 0)
    expect(p.sessions[i].exercises[0].sets).toHaveLength(1)
    const e = hydratePlan(p).sessions.at(-1).exercises[0]
    expect(e.sets).toBe(1)
  })

  test('editing never mutates the plan it was given', () => {
    const p = base()
    const snapshot = JSON.stringify(p)
    planEdit.setSet(p, 0, 0, 0, { reps: 99 })
    planEdit.addSet(p, 0, 0)
    planEdit.removeExercise(p, 0, 0)
    expect(JSON.stringify(p)).toBe(snapshot)
  })

  test('unknown exercises and non-lifting ones are skipped when hydrating', () => {
    const h = hydratePlan({ sessions: [{ name: 'X', exercises: [{ id: 'nope', sets: [{ reps: 10, kg: 5 }] }, { id: 'run', sets: [{ reps: 10, kg: 0 }] }, { id: 'bench', sets: [{ reps: 8, kg: 40 }, { reps: 8, kg: 40 }] }] }] })
    expect(h.sessions[0].exercises.map((e) => e.id)).toEqual(['bench'])
    expect(h.sessions[0].exercises[0].pyramid).toBe(false) // same reps and weight every set
  })
})

describe('a two-week plan', () => {
  const day = (name, id) => ({ name, exercises: [{ id, sets: [{ reps: 10, kg: 20 }] }] })
  const w1 = [day('A1', 'curl')], w2 = [day('B1', 'hammer'), day('B2', 'pushdown')]

  test('one week stays the plain shape; two weeks mirror week 1', () => {
    expect(planFromWeeks([w1], '2026-11-30')).toEqual({ sessions: w1 })
    const two = planFromWeeks([w1, w2], '2026-11-30')
    expect(two.sessions).toEqual(w1)
    expect(planWeeks(two)).toHaveLength(2)
    expect(planWeeks({ sessions: w1 })).toEqual([{ sessions: w1 }])
    expect(planWeeks(null)).toEqual([{ sessions: [] }])
  })

  test('the weeks alternate from the start day', () => {
    const two = planFromWeeks([w1, w2], '2026-11-30') // a Monday
    const at = (y, m, d) => weekIndexFor(two, new Date(y, m, d))
    expect(at(2026, 10, 30)).toBe(0)
    expect(at(2026, 11, 6)).toBe(0)
    expect(at(2026, 11, 7)).toBe(1)
    expect(at(2026, 11, 13)).toBe(1)
    expect(at(2026, 11, 14)).toBe(0) // and round again
    expect(at(2026, 10, 20)).toBe(0) // before the start
    expect(weekIndexFor({ sessions: w1 }, new Date())).toBe(0)
    expect(weekIndexFor({ sessions: w1, weeks: [{ sessions: w1 }, { sessions: w2 }] }, new Date())).toBe(0) // no start: week 1
  })

  test('editing one week leaves the other, and week 1 stays mirrored', () => {
    const two = planFromWeeks([w1, w2], '2026-11-30')
    const e2 = withWeek(two, 1, [day('B1', 'curl')])
    expect(planWeeks(e2)[1].sessions).toHaveLength(1)
    expect(planWeeks(e2)[0].sessions).toEqual(w1)
    const e1 = withWeek(two, 0, [day('Z', 'squat')])
    expect(e1.sessions[0].name).toBe('Z')
    expect(planWeeks(e1)[1].sessions).toEqual(w2)
    expect(e1.start).toBe('2026-11-30')
  })
})

describe('the split', () => {
  const kgs = { chest: 30, back: 35, shoulders: 15, arms: 12, legs: 80, glutes: 40 }
  const parts = Object.fromEntries(PARTS.map((p) => [p, { days: 1, kg: kgs[p] }]))

  test('four days: chest and arms, back and shoulders, legs, glutes, in that order', () => {
    const plan = buildPlanFor({ perWeek: 4, style: 'split', parts })
    expect(plan.sessions.map((s) => s.name)).toEqual(['Chest & arms', 'Back & shoulders', 'Legs', 'Glutes'])
    const ids = (i) => plan.sessions[i].exercises.map((e) => e.id)
    expect(ids(0)).toEqual(['chest-press', 'fly', 'bench-incline', 'hammer', 'curl', 'pushdown'])
    expect(ids(1)).toEqual(['lat-pull', 'cable-row', 'db-row', 'shoulder-press', 'reverse-pec', 'lateral'])
    expect(ids(2)).toEqual(['leg-press', 'squat', 'leg-curl', 'leg-ext', 'lunge', 'calf'])
    expect(ids(3)).toEqual(['hip-abduction', 'hip-thrust-machine', 'leg-press-glute', 'back-ext', 'face-pull'])
    expect(plan.unused).toBe(0)
  })

  test('up to six a day, four sets at most, a pyramid on the main lift of each body part', () => {
    for (const perWeek of [1, 2, 3, 4, 5, 6, 7]) {
      const plan = buildPlanFor({ perWeek, style: 'split', parts })
      plan.sessions.forEach((s) => {
        expect(s.exercises.length).toBeLessThanOrEqual(6)
        s.exercises.forEach((e) => expect(e.sets).toBeLessThanOrEqual(4))
      })
    }
    const chest = buildPlanFor({ perWeek: 4, style: 'split', parts }).sessions[0].exercises[0]
    expect(chest.setsDetail).toEqual([{ reps: 12, kg: 22.5 }, { reps: 10, kg: 27.5 }, { reps: 8, kg: 30 }, { reps: 6, kg: 35 }])
    expect(chest.pyramid).toBe(true)
  })

  test('fewer days fold together; more than four leave the extras unused', () => {
    expect(buildPlanFor({ perWeek: 3, style: 'split', parts }).sessions.map((s) => s.name)).toEqual(['Chest & arms', 'Back & shoulders', 'Legs & glutes'])
    expect(buildPlanFor({ perWeek: 2, style: 'split', parts }).sessions.map((s) => s.name)).toEqual(['Upper body', 'Lower body'])
    expect(buildPlanFor({ perWeek: 1, style: 'split', parts }).sessions.map((s) => s.name)).toEqual(['Full body'])
    expect(buildPlanFor({ perWeek: 6, style: 'split', parts }).unused).toBe(2)
  })

  test('no weights given: reps only; back extensions are bodyweight', () => {
    const plan = buildPlanFor({ perWeek: 4, style: 'split', parts: Object.fromEntries(PARTS.map((p) => [p, { days: 1, kg: '' }])) })
    expect(plan.sessions[0].exercises[0].setsDetail.map((x) => x.kg)).toEqual([null, null, null, null])
    expect(plan.sessions[3].exercises.find((e) => e.id === 'back-ext').setsDetail[0].kg).toBe(0)
  })

  test('the plan feeds the week-by-body-part numbers', () => {
    const plan = buildPlanFor({ perWeek: 4, style: 'split', parts })
    expect(plan.days.chest).toBe(1)
    expect(plan.days.back).toBe(2) // back and shoulders day, plus back extensions and face pulls on the glutes day
    expect(plan.weeklySets.chest).toBe(10) // 4 + 3 + 3
    expect(plannedVolume(plan).chest).toBeGreaterThan(0)
  })
})

describe("planEdit.setSets", () => {
  test("replaces one exercise's sets (at most 8, empty weight = bodyweight) without touching the original", async () => {
    const { planEdit } = await import("../src/utils/gymPlan.js");
    const plan = { sessions: [{ name: "A", exercises: [{ id: "chest-press", sets: [{ reps: 10, kg: 20 }] }] }] };
    const next = planEdit.setSets(plan, 0, 0, Array.from({ length: 10 }, () => ({ reps: 12, kg: 0 })));
    expect(next.sessions[0].exercises[0].sets).toHaveLength(8);
    expect(next.sessions[0].exercises[0].sets[0]).toEqual({ reps: 12, kg: null });
    expect(plan.sessions[0].exercises[0].sets).toEqual([{ reps: 10, kg: 20 }]);
  });
});

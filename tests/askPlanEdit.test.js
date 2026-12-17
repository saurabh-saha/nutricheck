import { describe, expect, test } from 'vitest'
import { applyPlanChanges, checkPlanChange, planProblems } from '../src/utils/askPlanEdit.js'
import { hydratePlan, splitPlan, dehydratePlan } from '../src/utils/gymPlan.js'
import { cleanAnswer } from '../netlify/lib/ask.mjs'

const stored = { sessions: [
  { name: 'Upper body A', exercises: [{ id: 'shoulder-press', sets: [{ reps: 12, kg: 15 }, { reps: 12, kg: 15 }, { reps: 12, kg: 15 }, { reps: 12, kg: 15 }] }, { id: 'lat-pull', sets: [{ reps: 12, kg: 22.5 }, { reps: 12, kg: 22.5 }, { reps: 12, kg: 22.5 }] }] },
  { name: 'Lower body', exercises: [{ id: 'squat', sets: [{ reps: 10, kg: 40 }, { reps: 10, kg: 40 }, { reps: 10, kg: 40 }] }] },
] }
const now = new Date(2026, 11, 15, 9)

describe('update the saved plan from the chat', () => {
  test('adds sets to an exercise on its day, copying the last set, and marks the plan edited', () => {
    const { plan, done } = applyPlanChanges(stored, [{ session: 'Upper body A', id: 'shoulder-press', sets: 6 }], now)
    expect(plan.sessions[0].exercises[0].sets).toHaveLength(6)
    expect(plan.sessions[0].exercises[0].sets[5]).toEqual({ reps: 12, kg: 15 })
    expect(plan.edited).toBe(true)
    expect(done).toEqual([{ session: 'Upper body A', id: 'shoulder-press', sets: 6 }])
    expect(hydratePlan(plan).weeklySets.shoulders).toBe(6) // the weekly sets goal for the muscle follows the plan
  })
  test('finds the day by the exercise when the name is off, adds a missing exercise, ignores an unknown one', () => {
    const r = applyPlanChanges(stored, [{ session: 'Push day', id: 'lat-pull', sets: 4 }, { session: 'Lower body', id: 'leg-curl', sets: 3, reps: 12, kg: 20 }, { session: 'Nowhere', id: 'unknown-thing', sets: 3 }], now)
    expect(r.plan.sessions[0].exercises[1].sets).toHaveLength(4)
    expect(r.plan.sessions[1].exercises[1]).toEqual({ id: 'leg-curl', sets: [{ reps: 12, kg: 20 }, { reps: 12, kg: 20 }, { reps: 12, kg: 20 }] })
    expect(r.done).toHaveLength(2)
  })
  test('the stored plan given in is not changed, and a plan with weeks only changes the current week', () => {
    const before = JSON.stringify(stored)
    applyPlanChanges(stored, [{ session: 'Upper body A', id: 'shoulder-press', sets: 5 }], now)
    expect(JSON.stringify(stored)).toBe(before)
    const weeks = { sessions: stored.sessions, weeks: [{ sessions: stored.sessions }, { sessions: stored.sessions }], start: '2026-12-14' }
    const r = applyPlanChanges(weeks, [{ session: 'Upper body A', id: 'shoulder-press', sets: 5 }], now)
    expect(r.plan.weeks[0].sessions[0].exercises[0].sets).toHaveLength(5)
    expect(r.plan.weeks[1].sessions[0].exercises[0].sets).toHaveLength(4)
  })
})

describe('chat answers about the plan', () => {
  test('a "swap" identical to today is dropped along with "Say OK"', () => {
    const parsed = { answer: 'Here is your plan.\nSay OK to use it today.', plan: { exercises: [{ id: 'squat', sets: 3, reps: 10 }, { id: 'pushup', sets: 3, reps: 10 }] } }
    const same = cleanAnswer(parsed, { planned: { ids: ['pushup', 'squat'] } })
    expect(same.plan).toBeNull()
    expect(same.answer).toBe('Here is your plan.')
    expect(cleanAnswer(parsed, { planned: { ids: ['pushup'] } }).plan).not.toBeNull()
  })
  test('plan options keep known exercises and swaps, clamp sets, and drop what the planner rules would refuse', () => {
    const plan = dehydratePlan(splitPlan({ perWeek: 4, parts: {} }))
    const asked = { planAnswers: { perWeek: 4, level: 'some', focus: 'balanced', perDay: 6 }, fullPlan: plan.sessions.map((d) => ({ name: d.name, exercises: d.exercises.map((e) => ({ id: e.id, sets: e.sets.length, reps: e.sets[0].reps, kg: e.sets[0].kg })) })) }
    const swap = { label: 'Swap Dumbbell row for Face pull on Back & shoulders', changes: [{ session: 'Back & shoulders', id: 'db-row', remove: true }, { session: 'Back & shoulders', id: 'face-pull', sets: 3, reps: 15 }] }
    const tooMany = { label: 'Add 2 sets to shoulder press', changes: [{ session: 'Back & shoulders', id: 'shoulder-press', sets: 6 }] }
    const made = { label: 'x', changes: [{ session: 'a', id: 'made-up', sets: 3 }] }
    const r = cleanAnswer({ answer: 'Two ways.\nPick one, or say OK for the first.', planOptions: [tooMany, swap, made] }, asked)
    expect(r.planOptions).toHaveLength(1)
    expect(r.answer).toMatch(/I left out ideas that would break the plan rules|I left out one idea that/)
    expect(r.planOptions[0].changes[0]).toEqual({ session: 'Back & shoulders', id: 'db-row', remove: true })
    expect(cleanAnswer({ answer: 'x' }, asked).planOptions).toBeNull()
  })
  test('when every option would break a rule none is offered, the answer is kept and the reasons are returned for a second try', () => {
    const plan = dehydratePlan(splitPlan({ perWeek: 4, parts: {} }))
    const asked = { planAnswers: { perWeek: 4, level: 'some', focus: 'balanced', perDay: 6 }, fullPlan: plan.sessions.map((d) => ({ name: d.name, exercises: d.exercises.map((e) => ({ id: e.id, sets: e.sets.length, reps: e.sets[0].reps, kg: e.sets[0].kg })) })) }
    const r = cleanAnswer({ answer: 'Add 2 sets.\nPick one, or say OK for the first.', planOptions: [{ label: 'Add 2 sets', changes: [{ session: 'Back & shoulders', id: 'shoulder-press', sets: 6 }] }] }, asked)
    expect(r.planOptions).toBeNull()
    expect(r.rejected[0]).toMatch(/shoulder-press has 6 sets/)
    expect(r.answer).toBe('Add 2 sets.')
  })
})

describe('plan changes against the planner rules', () => {
  const plan = dehydratePlan(splitPlan({ perWeek: 4, parts: {} }))
  const answers = { perWeek: 4, level: 'some', focus: 'balanced', perDay: 6 }
  const now = new Date(2026, 11, 15, 9)
  test('6 sets of one exercise is refused: an exercise holds 3 or 4 sets', () => {
    const r = checkPlanChange(plan, [{ session: 'Back & shoulders', id: 'shoulder-press', sets: 6 }], answers, now)
    expect(r.ok).toBe(false)
    expect(r.added.join(' ')).toMatch(/shoulder-press has 6 sets/)
  })
  test('a swap that keeps every rule is accepted, and a new exercise on a full day is refused', () => {
    expect(checkPlanChange(plan, [{ session: 'Back & shoulders', id: 'db-row', remove: true }, { session: 'Back & shoulders', id: 'face-pull', sets: 3, reps: 15 }], answers, now).ok).toBe(true)
    expect(checkPlanChange(plan, [{ session: 'Chest & arms', id: 'arnold', sets: 3, reps: 10 }], answers, now).ok).toBe(false)
  })
  test('problems the plan already had are not blamed on the change', () => {
    const r = checkPlanChange(plan, [{ session: 'Back & shoulders', id: 'db-row', remove: true }, { session: 'Back & shoulders', id: 'face-pull', sets: 3, reps: 15 }], answers, now)
    expect(r.added).toEqual([])
  })
  test('a change that leaves the plan as it is is not an option, and a fix for an existing problem is', () => {
    const broken = { sessions: plan.sessions.map((d) => ({ ...d, exercises: d.exercises.map((e) => (e.id === 'shoulder-press' ? { ...e, sets: [...e.sets, ...e.sets.slice(0, 2)] } : e)) })) }
    expect(checkPlanChange(broken, [{ session: 'Back & shoulders', id: 'shoulder-press', sets: 6 }], answers, now).ok).toBe(false) // same as now
    expect(checkPlanChange(broken, [{ session: 'Back & shoulders', id: 'shoulder-press', sets: 4 }], answers, now).ok).toBe(true) // back within the rule
  })
  test('what a saved plan already breaks is reported', () => {
    const broken = { sessions: plan.sessions.map((d) => ({ ...d, exercises: d.exercises.map((e) => (e.id === 'shoulder-press' ? { ...e, sets: [...e.sets, ...e.sets.slice(0, 2)] } : e)) })) }
    expect(planProblems(broken, answers, now).join(' ')).toMatch(/shoulder-press has 6 sets/)
  })
  test('an option that raises the exercises a day is checked against the raised limit', () => {
    const mk = (n, l) => ({ name: n, exercises: l.map(([id, k]) => ({ id, sets: Array.from({ length: k }, () => ({ reps: 12, kg: 10 })) })) })
    const full = { sessions: [mk('Upper body A', [['chest-press', 4], ['lat-pull', 3], ['shoulder-press', 4], ['cable-row', 3], ['curl', 3]]), mk('Upper body B', [['bench-incline', 4], ['db-row', 3], ['lateral', 4], ['hammer', 3], ['leg-raise', 3]])] }
    const five = { perWeek: 2, level: 'new', focus: 'upper', perDay: 5 }
    const add = [{ session: 'Upper body A', id: 'rear-delt', sets: 3, reps: 12 }]
    expect(checkPlanChange(full, add, five, now).ok).toBe(false)
    expect(checkPlanChange(full, add, { ...five, perDay: 6 }, now).ok).toBe(true)
  })
  test('an option can add one more training day, checked as a longer week', () => {
    const three = dehydratePlan(splitPlan({ perWeek: 3, parts: {} }))
    const a3 = { perWeek: 3, level: 'some', focus: 'balanced', perDay: 6 }
    const day = [{ id: 'shoulder-press', sets: 4, reps: 12 }, { id: 'lateral', sets: 3, reps: 12 }, { id: 'rear-delt', sets: 3, reps: 12 }, { id: 'curl', sets: 3, reps: 12 }]
    const r = checkPlanChange(three, [], a3, now, day)
    expect(r.plan.sessions).toHaveLength(4)
    expect(r.plan.sessions[3].exercises.map((e) => e.id)).toEqual(['shoulder-press', 'lateral', 'rear-delt', 'curl'])
    expect(r.changed).toBe(true)
    // a level that allows 4 days at most refuses a 5th
    const four = dehydratePlan(splitPlan({ perWeek: 4, parts: {} }))
    expect(checkPlanChange(four, [], { perWeek: 4, level: 'new', focus: 'balanced', perDay: 6 }, now, day).added.join(' ')).toMatch(/isn't offered for this level/)
  })
})

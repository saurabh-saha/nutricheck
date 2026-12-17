import { describe, test, expect } from 'vitest'
import { buildExtraDay } from '../src/utils/askPlanDay.js'
import { checkPlanChange } from '../src/utils/askPlanEdit.js'
import { splitPlan, dehydratePlan } from '../src/utils/gymPlan.js'
import { cleanAnswer } from '../netlify/lib/ask.mjs'

const stored = dehydratePlan(splitPlan({ perWeek: 3, parts: {} }))
const answers = { perWeek: 3, level: 'some', focus: 'balanced', perDay: 6 }
const asked = { planAnswers: answers, fullPlan: stored.sessions.map((d) => ({ name: d.name, exercises: d.exercises.map((e) => ({ id: e.id, sets: e.sets.length, reps: e.sets[0].reps, kg: e.sets[0].kg })) })) }

describe('building one more training day', () => {
  test('finds a day for a muscle that keeps every planner rule and leaves the other days alone', () => {
    const r = buildExtraDay(stored, answers, 'shoulders')
    expect(r.day.length).toBeGreaterThanOrEqual(4)
    expect(r.day.some((e) => e.id === 'shoulder-press' || e.id === 'lateral')).toBe(true)
    expect(r.plan.sessions).toHaveLength(4)
    const old = stored.sessions.map((d) => JSON.stringify(d))
    expect(r.plan.sessions.filter((d) => old.includes(JSON.stringify(d)))).toHaveLength(3)
    expect(checkPlanChange(stored, [], answers, new Date(), r.day).ok).toBe(true)
  })
  test('says why when no day fits, and an unknown muscle gives nothing', () => {
    const two = dehydratePlan(splitPlan({ perWeek: 2, parts: {} }))
    const r = buildExtraDay(two, { perWeek: 2, level: 'some', focus: 'balanced', perDay: 6 }, 'shoulders')
    expect(r.day).toBeUndefined()
    expect(r.why.length).toBeGreaterThan(0)
    expect(buildExtraDay(stored, answers, 'wings')).toBeNull()
  })
  test('the chat turns "addDay": "shoulders" into a built day card, and drops one that cannot fit', () => {
    const r = cleanAnswer({ answer: 'A new day.\nPick one, or say OK for the first.', planOptions: [{ label: 'x', addDay: 'shoulders', changes: [] }] }, asked)
    expect(r.planOptions).toHaveLength(1)
    expect(r.planOptions[0].label).toMatch(/^Add a 4th training day/)
    expect(r.planOptions[0].addDay.length).toBeGreaterThanOrEqual(4)
    const none = cleanAnswer({ answer: 'x', planOptions: [{ label: 'x', addDay: 'wings', changes: [] }] }, asked)
    expect(none.planOptions).toBeNull()
  })
  test('a muscle that blocks the new day can be moved onto it: the day is built after the move, and days are renamed for what they train', () => {
    const mk = (n, l) => ({ name: n, exercises: l.map(([id, k]) => ({ id, sets: Array.from({ length: k }, () => ({ reps: 12, kg: 10 })) })) })
    const plan = { sessions: [mk('Upper body A', [['chest-press', 4], ['lat-pull', 3], ['shoulder-press', 4], ['cable-row', 3], ['curl', 3]]), mk('Arms, legs & glutes', [['leg-press', 3], ['rdl', 3], ['hip-thrust-machine', 4], ['calf', 3], ['pushdown', 3]]), mk('Upper body B', [['bench-incline', 4], ['db-row', 3], ['lateral', 4], ['hammer', 3], ['leg-raise', 3]])] }
    const a = { perWeek: 3, level: 'new', focus: 'upper', perDay: 5 }
    expect(buildExtraDay(plan, a, 'shoulders').day).toBeUndefined()
    const moved = buildExtraDay(plan, a, 'shoulders', new Date(), 8000, [{ session: 'Upper body B', id: 'lateral', remove: true }])
    expect(moved.day.map((e) => e.id)).toContain('shoulder-press')
    expect(moved.plan.sessions.map((d) => d.name)).toContain('Chest, back & arms')
  })
  test('the chat offers the move on its own when the plain new day cannot fit', () => {
    const mk = (n, l) => ({ name: n, exercises: l.map(([id, k]) => ({ id, sets: k, reps: 12, kg: 10 })) })
    const fullPlan = [mk('Upper body A', [['chest-press', 4], ['lat-pull', 3], ['shoulder-press', 4], ['cable-row', 3], ['curl', 3]]), mk('Arms, legs & glutes', [['leg-press', 3], ['rdl', 3], ['hip-thrust-machine', 4], ['calf', 3], ['pushdown', 3]]), mk('Upper body B', [['bench-incline', 4], ['db-row', 3], ['lateral', 4], ['hammer', 3], ['leg-raise', 3]])]
    const real = { planAnswers: { perWeek: 3, level: 'new', focus: 'upper', perDay: 5 }, fullPlan }
    const r = cleanAnswer({ answer: 'A day.\nSay OK for the first.', planOptions: [{ label: 'x', addDay: 'shoulders', changes: [] }] }, real)
    expect(r.planOptions).toHaveLength(1)
    expect(r.planOptions[0].changes[0]).toMatchObject({ remove: true })
    expect(r.planOptions[0].label).toMatch(/moving .* off /)
    expect(r.planOptions[0].addDay.map((e) => e.id)).toContain('shoulder-press')
  })
})

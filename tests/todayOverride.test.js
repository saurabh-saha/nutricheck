import { describe, expect, test } from 'vitest'
import { adaptToday } from '../src/utils/adaptToday.js'
import { hydratePlan } from '../src/utils/gymPlan.js'
import { cleanAnswer } from '../netlify/lib/ask.mjs'

const plan = hydratePlan({ sessions: [{ name: 'Upper body A', exercises: [{ id: 'pushup', sets: [{ reps: 12, kg: null }, { reps: 12, kg: null }, { reps: 12, kg: null }] }] }] })
const today = new Date(2026, 11, 15, 9)

describe('swap today (from the chat)', () => {
  test('an override for today replaces the session as it is; for another day it is ignored', () => {
    const override = { date: '2026-12-15', exercises: [{ id: 'squat', sets: [{ reps: 10, kg: 40 }, { reps: 10, kg: 40 }] }] }
    const got = adaptToday({ plan, todayIndex: 0, today, override })
    expect(got.session.name).toBe('Upper body A')
    expect(got.session.exercises.map((e) => [e.id, e.sets, e.kg])).toEqual([['squat', 2, 40]])
    const old = adaptToday({ plan, todayIndex: 0, today, override: { ...override, date: '2026-12-14' } })
    expect(old.session.exercises.map((e) => e.id)).toEqual(['pushup'])
  })
  test('the saved plan object is not changed', () => {
    const before = JSON.stringify(plan)
    adaptToday({ plan, todayIndex: 0, today, override: { date: '2026-12-15', exercises: [{ id: 'squat', sets: [{ reps: 8, kg: null }] }] } })
    expect(JSON.stringify(plan)).toBe(before)
  })
  test('the server keeps only known exercises, clamps numbers, and needs two', () => {
    const r = cleanAnswer({ answer: 'Try this.', plan: { exercises: [{ id: 'pushup', sets: 99, reps: 12, kg: 0 }, { id: 'nope', sets: 3, reps: 10 }, { id: 'squat', sets: 3, reps: 10, kg: 40 }] } })
    expect(r.plan.exercises).toEqual([{ id: 'pushup', sets: 6, reps: 12, kg: null }, { id: 'squat', sets: 3, reps: 10, kg: 40 }])
    expect(cleanAnswer({ answer: 'x', plan: { exercises: [{ id: 'pushup', sets: 3, reps: 10 }] } }).plan).toBeNull()
  })
})

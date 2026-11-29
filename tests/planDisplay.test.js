import { describe, test, expect } from 'vitest'
import { daySummary } from '../src/utils/planDisplay.js'

const ex = (id, part, sets) => ({ id, part, sets, setsDetail: Array.from({ length: sets }, () => ({ reps: 10, kg: 20 })) })
const session = { name: 'Chest & arms', exercises: [ex('chest-press', 'chest', 4), ex('fly', 'chest', 3), ex('curl', 'arms', 3)] }
const card = (exerciseId, category, n, kind = 'reps') => ({ exerciseId, category, kind, sets: Array.from({ length: n }, () => ({ reps: 10, kg: 20 })) })

describe('day summary', () => {
  test('planned sets, done sets and a row per body part', () => {
    const s = daySummary(session, [card('chest-press', 'chest', 3), card('curl', 'arms', 1)])
    expect(s.planned).toBe(10)
    expect(s.done).toBe(4)
    expect(s.total).toBe(4)
    expect(s.rows).toEqual([{ part: 'chest', done: 3, planned: 7 }, { part: 'arms', done: 1, planned: 3 }])
  })

  test('sets past the plan do not fill the ring; they still count in the total', () => {
    const s = daySummary(session, [card('curl', 'arms', 5)])
    expect(s.rows.find((r) => r.part === 'arms')).toEqual({ part: 'arms', done: 3, planned: 3 })
    expect(s.done).toBe(3)
    expect(s.total).toBe(5)
  })

  test('a body part logged outside the plan gets its own row with nothing planned', () => {
    const s = daySummary(session, [card('lat-pull', 'back', 2)])
    expect(s.rows.at(-1)).toEqual({ part: 'back', done: 2, planned: 0 })
    expect(s.done).toBe(0)
    expect(s.total).toBe(2)
  })

  test('cardio is not strength sets', () => {
    expect(daySummary(session, [card('run', 'other', 1, 'time')]).total).toBe(0)
  })

  test('no plan: just what was logged', () => {
    const s = daySummary(null, [card('chest-press', 'chest', 3), card('curl', 'arms', 2)])
    expect(s.planned).toBe(null)
    expect(s.done).toBe(5)
    expect(s.rows).toEqual([{ part: 'chest', done: 3, planned: 0 }, { part: 'arms', done: 2, planned: 0 }])
    expect(daySummary(null, []).rows).toEqual([])
  })
})

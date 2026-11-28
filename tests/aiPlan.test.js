import { describe, test, expect } from 'vitest'
import { sanitizeAiPlan, AI_MAX_EXERCISES, AI_MAX_SETS } from '../src/utils/aiPlan.js'

const known = ['chest-press', 'fly', 'lat-pull', 'leg-press', 'squat', 'curl', 'hammer', 'pushdown', 'bench-incline', 'cable-row']

describe('AI plan check', () => {
  test('a good answer passes through, sets as pairs or objects', () => {
    const r = sanitizeAiPlan({
      note: 'Chest and arms first.', perWeek: 2, parts: { chest: { days: 1 }, legs: { days: 1 } },
      sessions: [
        { name: 'Chest & arms', exercises: [{ id: 'chest-press', sets: [[12, 30], [10, 35], [8, 40], [6, 45]] }, { id: 'curl', sets: [{ reps: 12, kg: 12.5 }] }] },
        { name: 'Legs', exercises: [{ id: 'leg-press', sets: [[12, null], [10, null]] }] },
      ],
    }, known)
    expect(r.sessions).toHaveLength(2)
    expect(r.sessions[0].exercises[0].sets).toEqual([{ reps: 12, kg: 30 }, { reps: 10, kg: 35 }, { reps: 8, kg: 40 }, { reps: 6, kg: 45 }])
    expect(r.sessions[1].exercises[0].sets[0].kg).toBe(null)
    expect(r.parts.chest.days).toBe(1)
    expect(r.parts.back.days).toBe(0)
    expect(r.perWeek).toBe(2)
    expect(r.note).toBe('Chest and arms first.')
  })

  test('unknown exercises, duplicates and empty days are dropped', () => {
    const r = sanitizeAiPlan({ sessions: [
      { name: 'A', exercises: [{ id: 'made-up', sets: [[10, 5]] }, { id: 'curl', sets: [[10, 10]] }, { id: 'curl', sets: [[10, 12]] }] },
      { name: 'B', exercises: [{ id: 'nope', sets: [[10, 5]] }] },
    ] }, known)
    expect(r.sessions).toHaveLength(1)
    expect(r.sessions[0].exercises.map((e) => e.id)).toEqual(['curl'])
    expect(r.sessions[0].exercises[0].sets[0].kg).toBe(10) // the first, not the duplicate
  })

  test('at most 6 exercises a day, 4 sets each, sane reps and weights', () => {
    const many = known.map((id) => ({ id, sets: [[10, 5], [10, 5], [10, 5], [10, 5], [10, 5], [10, 5]] }))
    const r = sanitizeAiPlan({ sessions: [{ name: 'Big', exercises: many }] }, known)
    expect(r.sessions[0].exercises).toHaveLength(AI_MAX_EXERCISES)
    r.sessions[0].exercises.forEach((e) => expect(e.sets.length).toBeLessThanOrEqual(AI_MAX_SETS))
    const wild = sanitizeAiPlan({ sessions: [{ exercises: [{ id: 'curl', sets: [[500, 9999], [0, -4], ['x', 1], [12, 'abc']] }] }] }, known)
    expect(wild.sessions[0].exercises[0].sets).toEqual([{ reps: 30, kg: 300 }, { reps: 1, kg: 0 }, { reps: 12, kg: null }])
    expect(wild.sessions[0].name).toBe('Day 1')
  })

  test('days per part are capped by the days there are; nonsense is rejected', () => {
    const r = sanitizeAiPlan({ parts: { chest: { days: 9 }, back: 2 }, perWeek: 99, sessions: [{ exercises: [{ id: 'curl', sets: [[10, 5]] }] }] }, known)
    expect(r.parts.chest.days).toBe(1)
    expect(r.parts.back.days).toBe(1)
    expect(r.perWeek).toBe(7)
    expect(sanitizeAiPlan(null, known)).toBe(null)
    expect(sanitizeAiPlan([], known)).toBe(null)
    expect(sanitizeAiPlan({ sessions: [] }, known)).toBe(null)
    expect(sanitizeAiPlan({ sessions: 'x' }, known)).toBe(null)
  })

  test('the note and names lose markup characters', () => {
    const r = sanitizeAiPlan({ note: '<b>Hi</b> "there"', sessions: [{ name: '`Day` <1>', exercises: [{ id: 'curl', sets: [[10, 5]] }] }] }, known)
    expect(r.note).toBe('bHi/b there')
    expect(r.sessions[0].name).toBe('Day 1')
  })
})

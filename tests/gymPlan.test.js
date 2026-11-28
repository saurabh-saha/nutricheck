import { describe, test, expect } from 'vitest'
import { suggestDays, weeklySets, buildPlan, PARTS, UPPER, LOWER } from '../src/utils/gymPlan.js'

const parts = (days, kg = {}) => Object.fromEntries(PARTS.map((p) => [p, { days: days[p] ?? 0, kg: kg[p] ?? '' }]))

describe('gym plan', () => {
  test('balanced: about twice a week each; the focus gets one more and the rest one', () => {
    expect(Object.values(suggestDays({ perWeek: 4 }))).toEqual([2, 2, 2, 2, 2, 2])
    const up = suggestDays({ perWeek: 5, focus: 'upper' })
    UPPER.forEach((p) => expect(up[p]).toBe(3))
    LOWER.forEach((p) => expect(up[p]).toBe(1))
    const lo = suggestDays({ perWeek: 4, focus: 'lower' })
    LOWER.forEach((p) => expect(lo[p]).toBe(3))
    UPPER.forEach((p) => expect(lo[p]).toBe(1))
    // two days a week is full body twice, whatever the focus
    expect(Object.values(suggestDays({ perWeek: 2, focus: 'upper' }))).toEqual([2, 2, 2, 2, 2, 2])
    expect(Object.values(suggestDays({ perWeek: 1 }))).toEqual([1, 1, 1, 1, 1, 1])
  })

  test('weekly sets follow experience and focus', () => {
    expect(weeklySets({ level: 'new' }).chest).toBe(8)
    expect(weeklySets({ level: 'regular' }).chest).toBe(12)
    const w = weeklySets({ level: 'some', focus: 'upper' })
    expect(w.chest).toBe(14)
    expect(w.legs).toBe(7)
    expect(weeklySets({ level: 'new', focus: 'upper' }).legs).toBe(6) // never below 6
  })

  test('days nothing landed on are dropped, and counted', () => {
    const up = suggestDays({ perWeek: 5, focus: 'upper' })
    const plan = buildPlan({ perWeek: 5, focus: 'upper', parts: parts(up) })
    expect(plan.sessions.every((s) => s.exercises.length > 0)).toBe(true)
    expect(plan.sessions.length + plan.unused).toBe(5)
    expect(plan.unused).toBeGreaterThan(0)
    const full = buildPlan({ perWeek: 4, parts: parts(suggestDays({ perWeek: 4 })) })
    expect(full.unused).toBe(0)
  })

  test('no training days, no plan', () => { expect(buildPlan({ perWeek: 0, parts: parts({}) })).toBe(null) })

  test('every body part lands on exactly its number of days, spread apart', () => {
    const d = { chest: 2, back: 2, shoulders: 2, arms: 2, legs: 2, glutes: 2 }
    const plan = buildPlan({ perWeek: 4, parts: parts(d) })
    expect(plan.sessions).toHaveLength(4)
    PARTS.forEach((p) => expect(plan.sessions.filter((s) => s.parts.includes(p))).toHaveLength(2))
    // chest twice in 4 days is never back to back
    const chestDays = plan.sessions.map((s, i) => (s.parts.includes('chest') ? i : -1)).filter((i) => i >= 0)
    expect(chestDays[1] - chestDays[0]).toBe(2)
  })

  test('a part with 0 days is left out; days are capped at the training days', () => {
    const plan = buildPlan({ perWeek: 3, parts: parts({ chest: 5, back: 1 }) })
    expect(plan.sessions.filter((s) => s.parts.includes('chest'))).toHaveLength(3)
    expect(plan.sessions.every((s) => !s.parts.includes('legs'))).toBe(true)
  })

  test('starting weights come from the main lift; bodyweight stays 0; unknown stays null', () => {
    const plan = buildPlan({ perWeek: 1, parts: parts({ chest: 1, legs: 1 }, { chest: 30 }), level: 'regular' })
    const ex = plan.sessions[0].exercises
    const bench = ex.find((e) => e.id === 'bench')
    expect(bench.kg).toBe(30)
    expect(bench.reps).toBe(10)
    const withLegs = buildPlan({ perWeek: 1, level: 'regular', parts: parts({ legs: 1 }, { legs: 100 }) }).sessions[0].exercises
    expect(withLegs[0].id).toBe('leg-press')
    expect(withLegs[0].kg).toBe(100)
    expect(withLegs.find((e) => e.id === 'squat')?.kg ?? 55).toBe(55)
    const press = ex.find((e) => e.id === 'leg-press')
    expect(press.kg).toBe(null)
    const bw = ex.find((e) => e.id === 'pushup')
    if (bw) expect(bw.kg).toBe(0)
  })

  test('sets add up near the weekly target and the main lift always comes first', () => {
    const plan = buildPlan({ perWeek: 4, level: 'some', parts: parts({ chest: 2, back: 2, legs: 2 }, { chest: 40 }) })
    expect(plan.weeklySets.chest).toBeGreaterThanOrEqual(8)
    expect(plan.weeklySets.chest).toBeLessThanOrEqual(12)
    plan.sessions.forEach((s) => {
      const chest = s.exercises.filter((e) => e.part === 'chest')
      if (chest.length) expect(chest[0].id).toBe('bench')
    })
  })

  test('sessions are named by what they hold; repeats get A and B', () => {
    const plan = buildPlan({ perWeek: 4, parts: parts({ chest: 2, shoulders: 2, arms: 2, back: 2, legs: 2, glutes: 2 }) })
    expect(plan.sessions.map((s) => s.name).every(Boolean)).toBe(true)
    const names = plan.sessions.map((s) => s.name)
    expect(new Set(names).size).toBe(names.length) // all distinct after A/B
    const upperOnly = buildPlan({ perWeek: 1, parts: parts({ chest: 1, shoulders: 1, arms: 1 }) })
    expect(upperOnly.sessions[0].name).toBe('Push')
    const pull = buildPlan({ perWeek: 1, parts: parts({ back: 1, arms: 1 }) })
    expect(pull.sessions[0].name).toBe('Pull')
    const lower = buildPlan({ perWeek: 1, parts: parts({ legs: 1, glutes: 1 }) })
    expect(lower.sessions[0].name).toBe('Lower body')
  })
})

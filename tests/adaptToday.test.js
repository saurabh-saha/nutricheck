import { describe, it, expect } from 'vitest'
import { adaptToday } from '../src/utils/adaptToday.js'
import { templatePlan, PRESETS } from '../src/utils/planFix.js'
import { hydratePlan } from '../src/utils/gymPlan.js'

const KG = { chest: 40, back: 45, shoulders: 25, arms: 12.5, legs: 100, glutes: 60 }
const upper = PRESETS[1].answers // 4 days: Mon Chest & arms, Tue Back & shoulders, Thu Legs & glutes, Fri Upper body
const plan = hydratePlan(templatePlan({ ...upper, kg: KG }))
const tue = new Date('2026-12-01T09:00:00') // a Tuesday
const log = (date, exerciseId, category, n, kg = 30) => ({ id: `${date}-${exerciseId}`, date, exerciseId, category, kind: 'reps', amount: { sets: Array.from({ length: n }, () => ({ reps: 10, kg })) } })
const setsBy = (session) => session.exercises.reduce((m, e) => ({ ...m, [e.part]: (m[e.part] || 0) + e.sets }), {})
const weekPlan = (p) => plan.sessions.flatMap((s) => s.exercises).filter((e) => e.part === p).reduce((t, e) => t + e.sets, 0)
const laterPlan = (p) => plan.sessions.slice(2).flatMap((s) => s.exercises).filter((e) => e.part === p).reduce((t, e) => t + e.sets, 0) // Thu, Fri

describe("today's workout follows the week", () => {
  it('on the first day of the week, today is the plan as it is', () => {
    const mon = new Date('2026-11-30T09:00:00')
    const { session, changes } = adaptToday({ plan, todayIndex: 0, entries: [], today: mon, perDay: 5 })
    expect(session.exercises.map((e) => [e.id, e.sets])).toEqual(plan.sessions[0].exercises.map((e) => [e.id, e.sets]))
    expect(changes).toEqual([])
  })
  it('a missed Monday: Tuesday stays within your limits and says what is behind', () => {
    const { session, changes } = adaptToday({ plan, todayIndex: 1, entries: [], today: tue, perDay: 5 })
    expect(session.exercises.length).toBeLessThanOrEqual(5)
    expect(session.exercises.reduce((t, e) => t + e.sets, 0)).toBeLessThanOrEqual(20)
    expect(changes.join(' ')).toMatch(/Chest: \d+ sets behind, and today is full/)
    // With room for 6 a day, some of it is caught up today.
    const six = adaptToday({ plan, todayIndex: 1, entries: [], today: tue, perDay: 6 })
    expect(six.changes.join(' ')).toMatch(/added to catch up/)
  })

  // Saurabh's Monday: chest press 2 sets, lat pulldown 4, shoulder press 4, pushdown 4, curls 4.
  const monday = [
    log('2026-11-30', 'chest-press', 'chest', 2), log('2026-11-30', 'lat-pull', 'back', 4), log('2026-11-30', 'shoulder-press', 'shoulders', 4),
    log('2026-11-30', 'pushdown', 'arms', 4), log('2026-11-30', 'curl', 'arms', 4),
  ]
  const { session, changes } = adaptToday({ plan, todayIndex: 1, entries: monday, today: tue, perDay: 5 })
  const by = setsBy(session)

  it('back and shoulders done Monday: fewer sets today, and the lifts already done go first', () => {
    expect(by.back).toBe(Math.max(0, weekPlan('back') - 4 - laterPlan('back')))
    expect(by.shoulders).toBe(Math.max(0, weekPlan('shoulders') - 4 - laterPlan('shoulders')))
    expect(session.exercises.map((e) => e.id)).not.toContain('lat-pull')
    expect(session.exercises.map((e) => e.id)).not.toContain('shoulder-press')
  })
  it('chest, behind for the week, is added today so the week still adds up', () => {
    expect(by.chest).toBeGreaterThan(0)
    expect((by.chest || 0) + 2 + laterPlan('chest')).toBeGreaterThanOrEqual(weekPlan('chest') - 1)
  })
  it('arms, already covered by Monday and Friday, get nothing extra today', () => {
    expect(by.arms || 0).toBe(0)
  })
  it('stays within the day limits and says what changed', () => {
    expect(session.exercises.length).toBeLessThanOrEqual(5)
    expect(session.exercises.reduce((t, e) => t + e.sets, 0)).toBeLessThanOrEqual(20)
    expect(changes.join(' ')).toMatch(/Back: .*fewer sets/)
    expect(changes.join(' ')).toMatch(/Chest: \d+ sets added/)
  })
  it('never adds a muscle trained hard yesterday', () => {
    // Chest skipped all week, then 4 hard sets on Thursday: Friday doesn't pile more chest on top of its plan.
    const fri = new Date('2026-12-04T09:00:00')
    const t = adaptToday({ plan, todayIndex: 3, entries: [log('2026-12-03', 'chest-press', 'chest', 4)], today: fri, perDay: 5 })
    const planned = plan.sessions[3].exercises.filter((e) => e.part === 'chest').reduce((n, e) => n + e.sets, 0)
    expect(setsBy(t.session).chest || 0).toBeLessThanOrEqual(planned)
  })
  it('a set logged for yesterday lowers today\'s plan, on purpose (F-021)', () => {
    const base = adaptToday({ plan, todayIndex: 1, entries: [], today: tue, perDay: 5 })
    const withYesterday = adaptToday({ plan, todayIndex: 1, entries: [log('2026-11-30', 'lat-pull', 'back', 4)], today: tue, perDay: 5 })
    expect(setsBy(withYesterday.session).back || 0).toBeLessThan(setsBy(base.session).back)
    expect(withYesterday.changes.join(' ')).toMatch(/Back: .*fewer sets/)
  })
  it('marks each adjusted exercise with why, for the icon beside it', () => {
    const marks = session.exercises.filter((e) => e.adjust).map((e) => [e.part, e.adjust.kind])
    expect(marks).toContainEqual(['back', 'less'])
    expect(marks).toContainEqual(['shoulders', 'less'])
    expect(marks).toContainEqual(['chest', 'more'])
    expect(session.exercises.find((e) => e.part === 'back').adjust.text).toMatch(/fewer back sets today: you did 4 already \(Mon\)/)
  })
  it('a free slot is filled by bringing work forward from a later day, never arms after a hard arm day', () => {
    expect(session.exercises.length).toBe(5) // at most 5 a day: today stays a full workout
    const ahead = session.exercises.filter((e) => e.adjust?.kind === 'ahead')
    expect(ahead.length).toBeGreaterThan(0)
    ahead.forEach((e) => {
      expect(e.part).not.toBe('arms') // 8 hard arm sets on Monday
      expect(e.adjust.text).toMatch(/Brought forward from (Thu|Fri)/)
    })
    expect(session.exercises.reduce((t, e) => t + e.sets, 0)).toBeLessThanOrEqual(20)
  })
  it('the brought-forward work makes that later day lighter when it comes', () => {
    const ahead = session.exercises.filter((e) => e.adjust?.kind === 'ahead')
    const thu = new Date('2026-12-03T09:00:00')
    const done = [...monday, ...ahead.map((e) => log('2026-12-01', e.id, e.part, e.sets))]
    const t = adaptToday({ plan, todayIndex: 2, entries: done, today: thu, perDay: 5 })
    const part = ahead[0].part
    const planned = plan.sessions[2].exercises.filter((e) => e.part === part).reduce((n, e) => n + e.sets, 0)
    const now = t.session.exercises.filter((e) => e.part === part && e.adjust?.kind !== 'ahead').reduce((n, e) => n + e.sets, 0)
    expect(now).toBeLessThan(planned)
  })
  it('the big lifts still come first', () => {
    const ids = session.exercises.map((e) => e.id)
    const firstIso = ids.findIndex((id) => ['lateral', 'crunch', 'leg-raise', 'russian', 'bicycle', 'fly', 'curl', 'pushdown', 'hammer', 'skull'].includes(id))
    expect(ids.slice(firstIso).some((id) => ['chest-press', 'cable-row', 'db-row', 'bench-incline'].includes(id))).toBe(false)
  })
})

describe('F-402: what is already logged today is never taken out of today\'s list', () => {
  it('sets done today stay in the plan even when the week so far says "fewer sets"', () => {
    const chestEx = plan.sessions[0].exercises.find((e) => e.part === 'chest')
    const entries = [
      log('2026-12-01', chestEx.id, 'chest', 4), // today
      log('2026-11-30', chestEx.id, 'chest', 8), log('2026-11-29', 'bench-press', 'chest', 8), // plenty of chest earlier this week
    ]
    const { session } = adaptToday({ plan, todayIndex: 0, entries, today: tue, perDay: 5 })
    const ex = session.exercises.find((e) => e.id === chestEx.id)
    expect(ex.sets).toBeGreaterThanOrEqual(4)
  })
})

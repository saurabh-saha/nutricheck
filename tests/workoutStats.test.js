import { describe, test, expect } from 'vitest'
import { entryStats, dayTotals, weekSeries, monthGrid, workoutDaysInWeek, weekStreak, exerciseSummaries, recordsBroken, lastSession, epley, ymd } from '../src/utils/workoutStats.js'

const lift = (id, date, sets, extra = {}) => ({ id: `${id}-${date}-${Math.random()}`, exerciseId: id, name: id, category: 'chest', kind: 'reps', amount: { sets }, calories: 20, date, createdAt: 1, ...extra })
const run = (date) => ({ id: `run-${date}`, exerciseId: 'run', name: 'Run', category: 'other', kind: 'time', amount: { minutes: 20 }, calories: 190, date, createdAt: 1 })

describe('workout stats', () => {
  test('volume is reps x kg across sets; bodyweight adds reps only', () => {
    const e = lift('bench', '2026-11-20', [{ reps: 10, kg: 40 }, { reps: 8, kg: 50 }, { reps: 12, kg: 0 }])
    const s = entryStats(e)
    expect(s.volume).toBe(10 * 40 + 8 * 50)
    expect(s.reps).toBe(30)
    expect(s.sets).toBe(3)
    expect(s.topKg).toBe(50)
    expect(entryStats(run('2026-11-20')).volume).toBe(0)
  })

  test('estimated 1RM', () => {
    expect(epley(100, 1)).toBe(100)
    expect(Math.round(epley(100, 5))).toBe(117)
    expect(epley(0, 10)).toBe(0)
  })

  test('day totals ignore cardio volume but count the calories', () => {
    const t = dayTotals([lift('bench', 'd', [{ reps: 10, kg: 40 }]), run('d')])
    expect(t).toMatchObject({ volume: 400, sets: 1, reps: 10, exercises: 2, burned: 210 })
  })

  test('week series covers 7 days ending today', () => {
    const today = new Date(2026, 10, 28)
    const w = weekSeries([lift('bench', '2026-11-28', [{ reps: 5, kg: 60 }]), lift('bench', '2026-11-20', [{ reps: 5, kg: 60 }])], today)
    expect(w).toHaveLength(7)
    expect(w[6]).toMatchObject({ date: '2026-11-28', volume: 300 })
    expect(w[0].date).toBe('2026-11-22')
    expect(w.reduce((t, d) => t + d.volume, 0)).toBe(300)
  })

  test('month grid starts on Monday and marks workout days', () => {
    const g = monthGrid([run('2026-11-03')], 2026, 10) // Nov 2026 starts on a Sunday
    expect(g.filter((c) => c === null)).toHaveLength(6)
    expect(g.filter(Boolean)).toHaveLength(30)
    expect(g.find((c) => c?.date === '2026-11-03').count).toBe(1)
  })

  test('weekly goal and streak', () => {
    const today = new Date(2026, 10, 28) // Saturday; this week is Mon 23rd
    const days = ['2026-11-23', '2026-11-25', '2026-11-26', '2026-11-16', '2026-11-18', '2026-11-19', '2026-11-09']
    const entries = days.map(run)
    expect(workoutDaysInWeek(entries, today)).toBe(3)
    expect(weekStreak(entries, 3, today)).toBe(2) // this week and last; the week of the 9th has one
    expect(weekStreak(entries, 4, today)).toBe(0)
    expect(weekStreak(entries.slice(3), 3, today)).toBe(1) // unfinished week does not break it
  })

  test('exercise summary, last session and records', () => {
    const a = lift('bench', '2026-11-10', [{ reps: 8, kg: 50 }])
    const b = lift('bench', '2026-11-17', [{ reps: 8, kg: 55 }, { reps: 6, kg: 60 }])
    const [s] = exerciseSummaries([a, b, run('2026-11-17')])
    expect(s).toMatchObject({ exerciseId: 'bench', sessions: 2, heaviest: 60, lastDate: '2026-11-17' })
    expect(s.history.map((h) => h.date)).toEqual(['2026-11-10', '2026-11-17'])
    expect(lastSession([a, b], 'bench').id).toBe(b.id)
    const c = lift('bench', '2026-11-24', [{ reps: 5, kg: 65 }])
    expect(recordsBroken([a, b], c)).toEqual({ heaviest: true, e1rm: true })
    expect(recordsBroken([a, b], lift('bench', '2026-11-24', [{ reps: 5, kg: 40 }]))).toEqual({ heaviest: false, e1rm: false })
    expect(recordsBroken([], c)).toEqual({ heaviest: false, e1rm: false })
  })

  test('ymd is local', () => { expect(ymd(new Date(2026, 0, 5))).toBe('2026-01-05') })
})

import { groupLogs, progressFor, setsSummary, muscleWeek, dayStreak, sessionName } from '../src/utils/workoutStats.js'

describe('workout cards', () => {
  const mk = (id, date, sets, createdAt = 1, category = 'chest') => lift(id, date, sets, { category, createdAt })

  test('same exercise on a day merges into one card; cardio stays separate', () => {
    const cards = groupLogs([mk('bench', 'd1', [{ reps: 10, kg: 40 }], 1), mk('bench', 'd1', [{ reps: 9, kg: 40 }], 2), run('d1'), mk('bench', 'd2', [{ reps: 5, kg: 40 }])])
    expect(cards).toHaveLength(3)
    const d1 = cards.find((c) => c.key === 'd1|bench')
    expect(d1.sets).toEqual([{ reps: 10, kg: 40 }, { reps: 9, kg: 40 }])
    expect(d1.volume).toBe(760)
    expect(d1.ids).toHaveLength(2)
  })

  test('progress: PR, beat, match, standard', () => {
    const before = [mk('bench', '2026-11-20', [{ reps: 10, kg: 40 }, { reps: 10, kg: 40 }])]
    const card = (sets) => groupLogs([mk('bench', '2026-11-27', sets)])[0]
    expect(progressFor(before, card([{ reps: 5, kg: 45 }])).text).toBe('🏆 +5 kg PR')
    expect(progressFor(before, card([{ reps: 10, kg: 40 }, { reps: 10, kg: 40 }, { reps: 2, kg: 40 }])).type).toBe('beat')
    expect(progressFor(before, card([{ reps: 10, kg: 40 }, { reps: 10, kg: 40 }])).type).toBe('match')
    expect(progressFor(before, card([{ reps: 5, kg: 40 }])).text).toBe('1 set logged')
    expect(progressFor([], card([{ reps: 5, kg: 40 }])).text).toBe('1 set logged')
    const bw = [mk('pullup', '2026-11-20', [{ reps: 8, kg: 0 }, { reps: 6, kg: 0 }])]
    expect(progressFor(bw, groupLogs([mk('pullup', '2026-11-27', [{ reps: 9, kg: 0 }, { reps: 6, kg: 0 }])])[0]).text).toBe('↑ +1 reps vs last')
  })

  test('set summaries', () => {
    expect(setsSummary([{ reps: 10, kg: 15 }, { reps: 10, kg: 15 }, { reps: 8, kg: 15 }])).toBe('10, 10, 8 × 15 kg')
    expect(setsSummary([{ reps: 10, kg: 0 }, { reps: 9, kg: 0 }])).toBe('10, 9 reps')
    expect(setsSummary([{ reps: 12, kg: 40 }, { reps: 8, kg: 50 }])).toBe('12×40 · 8×50 kg')
    expect(setsSummary([{ reps: 12, kg: 25 }, { reps: 12, kg: 0 }, { reps: 12, kg: 0 }])).toBe('12 × 25 kg · 12 · 12')
  })

  test('muscle week counts the last 7 days and says how long ago', () => {
    const today = new Date(2026, 10, 28)
    const w = muscleWeek([mk('bench', '2026-11-28', [{ reps: 5, kg: 1 }, { reps: 5, kg: 1 }]), mk('bench', '2026-11-20', [{ reps: 5, kg: 1 }]), mk('row', '2026-11-26', [{ reps: 5, kg: 1 }], 1, 'back')], ['chest', 'back', 'legs'], today)
    expect(w).toEqual([{ key: 'chest', sets: 2, lastLabel: 'Today' }, { key: 'back', sets: 1, lastLabel: '2d ago' }, { key: 'legs', sets: 0, lastLabel: '—' }])
  })

  test('day streak counts back from today, or from yesterday while today is empty', () => {
    const today = new Date(2026, 10, 28)
    expect(dayStreak([run('2026-11-28'), run('2026-11-27'), run('2026-11-26'), run('2026-11-24')], today)).toBe(3)
    expect(dayStreak([run('2026-11-27'), run('2026-11-26')], today)).toBe(2)
    expect(dayStreak([run('2026-11-20')], today)).toBe(0)
  })

  test('session name from the groups trained', () => {
    const cards = (...cats) => cats.map((category) => ({ category }))
    expect(sessionName(cards('chest', 'shoulders', 'arms')).title).toBe('Push day')
    expect(sessionName(cards('back', 'arms')).title).toBe('Pull day')
    expect(sessionName(cards('legs')).title).toBe('Leg day')
    expect(sessionName(cards('legs', 'glutes')).title).toBe('Leg day')
    expect(sessionName(cards('legs', 'chest')).title).toBe('Full body')
    expect(sessionName(cards()).title).toBe('Rest day')
    expect(sessionName(cards('chest', 'shoulders')).subtitle).toBe('Chest · Shoulders')
  })
})

import { nextWorkingWeight } from '../src/utils/workoutStats.js'

describe('progression from planned sets', () => {
  const planned = [
    { reps: 12, kg: 30, i: 0, n: 4 }, { reps: 10, kg: 35, i: 1, n: 4 }, { reps: 8, kg: 40, i: 2, n: 4 }, { reps: 6, kg: 45, i: 3, n: 4 },
  ]
  // one log per set, like tapping the tick on each row
  const session = (date, sets, plan = planned) => sets.map((s, i) => lift('bench', date, [s], { planned: [plan[i]], createdAt: i }))

  test('every planned set hit: the working weight goes up 2.5 kg', () => {
    const hit = session('2026-11-20', [{ reps: 12, kg: 30 }, { reps: 10, kg: 35 }, { reps: 8, kg: 40 }, { reps: 6, kg: 45 }])
    expect(nextWorkingWeight(hit, 'bench')).toEqual({ kg: 42.5, up: true, date: '2026-11-20' })
  })

  test('beating the target also counts; a miss keeps the weight', () => {
    const better = session('2026-11-20', [{ reps: 12, kg: 30 }, { reps: 10, kg: 35 }, { reps: 9, kg: 40 }, { reps: 6, kg: 47.5 }])
    expect(nextWorkingWeight(better, 'bench').up).toBe(true)
    const miss = session('2026-11-20', [{ reps: 12, kg: 30 }, { reps: 10, kg: 35 }, { reps: 6, kg: 40 }, { reps: 6, kg: 45 }])
    expect(nextWorkingWeight(miss, 'bench')).toEqual({ kg: 40, up: false, date: '2026-11-20' })
  })

  test('a half-done session, or no planned sets, gives nothing to go on', () => {
    const half = session('2026-11-20', [{ reps: 12, kg: 30 }, { reps: 10, kg: 35 }])
    expect(nextWorkingWeight(half, 'bench')).toBe(null)
    expect(nextWorkingWeight([lift('bench', '2026-11-20', [{ reps: 10, kg: 40 }])], 'bench')).toBe(null)
    expect(nextWorkingWeight([], 'bench')).toBe(null)
  })

  test('only the latest session counts, and the plan travels with the merged card', () => {
    const old = session('2026-11-10', [{ reps: 12, kg: 30 }, { reps: 10, kg: 35 }, { reps: 8, kg: 40 }, { reps: 6, kg: 45 }])
    const newer = session('2026-11-17', [{ reps: 12, kg: 32.5 }, { reps: 10, kg: 37.5 }, { reps: 5, kg: 42.5 }, { reps: 6, kg: 47.5 }], [
      { reps: 12, kg: 32.5, i: 0, n: 4 }, { reps: 10, kg: 37.5, i: 1, n: 4 }, { reps: 8, kg: 42.5, i: 2, n: 4 }, { reps: 6, kg: 47.5, i: 3, n: 4 }])
    expect(nextWorkingWeight([...old, ...newer], 'bench')).toEqual({ kg: 42.5, up: false, date: '2026-11-17' })
    const card = groupLogs(newer)[0]
    expect(card.sets).toHaveLength(4)
    expect(card.planned.map((p) => p.kg)).toEqual([32.5, 37.5, 42.5, 47.5])
  })
})

import { partWeek, partStatus } from '../src/utils/workoutStats.js'
import { plannedVolume, buildPlan as buildPlanFor } from '../src/utils/gymPlan.js'

describe('body parts this week', () => {
  const wed = new Date(2026, 10, 25) // Wednesday; the week is Mon 23rd to Sun 29th
  const chest = (date, sets) => lift('bench', date, sets, { category: 'chest' })

  test('days, sets and volume per part, this week only', () => {
    const e = [chest('2026-11-23', [{ reps: 10, kg: 40 }, { reps: 8, kg: 45 }]), chest('2026-11-25', [{ reps: 10, kg: 40 }]), chest('2026-11-20', [{ reps: 10, kg: 99 }])]
    expect(partWeek(e, ['chest', 'back'], wed)).toEqual({ chest: { days: 2, sets: 3, volume: 1160 }, back: { days: 0, sets: 0, volume: 0 } })
  })

  test('status: done, on track, or behind by the share of the week gone', () => {
    const wedPace = (3 / 7) * 8 // 3.4 sets expected of 8 by Wednesday
    expect(partStatus({ doneSets: 8, plannedSets: 8 }, wed)).toEqual({ state: 'done', toGo: 0 })
    expect(partStatus({ doneSets: 4, plannedSets: 8 }, wed).state).toBe('ontrack')
    expect(partStatus({ doneSets: 1, plannedSets: 8 }, wed)).toEqual({ state: 'behind', toGo: 7 })
    expect(wedPace).toBeGreaterThan(3)
    expect(partStatus({ doneSets: 1, plannedSets: 8 }, new Date(2026, 10, 23)).state).toBe('ontrack') // Monday
    expect(partStatus({ doneSets: 5, plannedSets: 8 }, new Date(2026, 10, 29)).state).toBe('behind') // Sunday
    expect(partStatus({ doneSets: 0, plannedSets: 0 }, wed).state).toBe('none')
  })

  test('planned weekly volume from the plan', () => {
    const parts = { chest: { days: 1, kg: 40 }, back: { days: 1, kg: '' }, shoulders: { days: 0 }, arms: { days: 0 }, legs: { days: 0 }, glutes: { days: 0 } }
    const plan = buildPlanFor({ perWeek: 1, level: 'some', parts })
    const v = plannedVolume(plan)
    expect(v.chest).toBeGreaterThan(0)
    expect(v.back).toBe(0) // no weight known
  })
})

import { deriveBaseWeights } from '../src/utils/workoutStats.js'
import { mainEquivalent } from '../src/utils/gymPlan.js'

describe('weights from the log', () => {
  const today = new Date(2026, 10, 29)
  const set = (id, date, sets, category = 'chest') => lift(id, date, sets, { category })

  test('which lifts belong to which part, and how they compare', () => {
    expect(mainEquivalent('chest', 'chest-press')).toBe(1)
    expect(mainEquivalent('chest', 'bench-incline')).toBe(0.35)
    expect(mainEquivalent('chest', 'pushup')).toBe(null) // bodyweight
    expect(mainEquivalent('chest', 'squat')).toBe(null)
    expect(mainEquivalent('legs', 'leg-press')).toBe(1)
  })

  test('the 10-rep weight comes from the best recent set', () => {
    // 40 kg for 10 reps is 40 kg for 10 reps
    const w = deriveBaseWeights([set('chest-press', '2026-11-25', [{ reps: 10, kg: 40 }])], today)
    expect(w.chest).toBe(40)
    expect(w.back).toBe(null)
    // 50 kg for 6 reps is a bit more than 40 for 10: about 45
    expect(deriveBaseWeights([set('chest-press', '2026-11-25', [{ reps: 6, kg: 50 }])], today).chest).toBe(45)
  })

  test('other lifts of the part count through their ratio; the best set wins', () => {
    // incline dumbbell press is 0.35 of the chest press: 14 kg for 10 reps is a 40 kg chest press
    expect(deriveBaseWeights([set('bench-incline', '2026-11-25', [{ reps: 10, kg: 14 }])], today).chest).toBe(40)
    const both = deriveBaseWeights([set('chest-press', '2026-11-20', [{ reps: 10, kg: 30 }]), set('chest-press', '2026-11-25', [{ reps: 10, kg: 35 }])], today)
    expect(both.chest).toBe(35)
  })

  test('old history, bodyweight sets and long sets are ignored', () => {
    expect(deriveBaseWeights([set('chest-press', '2026-08-01', [{ reps: 10, kg: 40 }])], today).chest).toBe(null) // over 8 weeks ago
    expect(deriveBaseWeights([set('chest-press', '2026-11-25', [{ reps: 10, kg: 0 }])], today).chest).toBe(null)
    expect(deriveBaseWeights([set('chest-press', '2026-11-25', [{ reps: 25, kg: 20 }])], today).chest).toBe(null)
    expect(deriveBaseWeights([], today)).toEqual({ chest: null, back: null, shoulders: null, arms: null, legs: null, glutes: null })
  })
})

import { weeklySeries, changeVsLast } from '../src/utils/workoutStats.js'

describe('progress over the weeks', () => {
  const today = new Date(2026, 10, 29) // Sunday; this week is Mon 23rd to Sun 29th
  const e = (date, kg, category = 'chest') => lift('chest-press', date, [{ reps: 10, kg }], { category })

  test('eight Monday-to-Sunday weeks, oldest first, current week last', () => {
    const w = weeklySeries([e('2026-11-29', 40), e('2026-11-23', 40), e('2026-11-22', 30), e('2026-10-05', 20)], today)
    expect(w).toHaveLength(8)
    expect(w[7]).toMatchObject({ start: '2026-11-23', volume: 800, sets: 2 })
    expect(w[6]).toMatchObject({ start: '2026-11-16', volume: 300 })
    expect(w[0].start).toBe('2026-10-05')
    expect(w[0].volume).toBe(200)
    expect(w.reduce((t, x) => t + x.volume, 0)).toBe(1300)
  })

  test('change against last week', () => {
    expect(changeVsLast([0, 100, 150])).toEqual({ now: 150, last: 100, change: 50 })
    expect(changeVsLast([100, 80])).toEqual({ now: 80, last: 100, change: -20 })
    expect(changeVsLast([0, 0, 120]).change).toBe(null) // nothing last week to compare to
    expect(changeVsLast([]).change).toBe(null)
  })
})

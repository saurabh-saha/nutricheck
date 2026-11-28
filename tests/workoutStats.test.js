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

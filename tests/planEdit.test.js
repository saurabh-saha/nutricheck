import { describe, test, expect } from 'vitest'
import { buildPlan, dehydratePlan, hydratePlan, planEdit, PARTS, MAX_DAYS } from '../src/utils/gymPlan.js'

const parts = (days, kg = {}) => Object.fromEntries(PARTS.map((p) => [p, { days: days[p] ?? 0, kg: kg[p] ?? '' }]))
const base = () => dehydratePlan(buildPlan({ perWeek: 2, parts: parts({ chest: 2, back: 2 }, { chest: 40 }) }))

describe('editing a plan', () => {
  test('a built plan survives the round trip and hydrates for the app', () => {
    const built = buildPlan({ perWeek: 2, parts: parts({ chest: 2, back: 2 }, { chest: 40 }) })
    const back = hydratePlan(dehydratePlan(built))
    expect(back.sessions.map((s) => s.exercises.map((e) => e.id))).toEqual(built.sessions.map((s) => s.exercises.map((e) => e.id)))
    expect(back.weeklySets).toEqual(built.weeklySets)
    expect(back.days).toEqual(built.days)
    const bench = back.sessions[0].exercises.find((e) => e.id === 'bench')
    expect(bench.setsDetail.map((x) => x.kg)).toEqual(built.sessions[0].exercises.find((e) => e.id === 'bench').setsDetail.map((x) => x.kg))
    expect(bench.pyramid).toBe(true)
    expect(bench.name).toBe('Bench press')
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

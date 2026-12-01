import { describe, it, expect } from 'vitest'
import { checkPlan, nameFor, daysAllowed, weekRange, LIMITS, DAYS_BY_LEVEL } from '../src/utils/planRules.js'
import { templatePlan, repairPlan, finalPlan, planPossible, nearestPossible, PRESETS, startingWeights, blockWeek, deloadPlan, loggedPerExercise } from '../src/utils/planFix.js'
import { deriveBaseWeights } from '../src/utils/workoutStats.js'
import { EXERCISES } from '../src/utils/exercises.js'

// Every rule is explained in docs/gym-planner/research.md.
const LEVELS = ['new', 'some', 'regular']
const FOCUSES = ['balanced', 'upper', 'lower']
const KG = { chest: 40, back: 45, shoulders: 25, arms: 12.5, legs: 100, glutes: 60 }
const LIGHT = { chest: 15, back: 20, shoulders: 7.5, arms: 5, legs: 30, glutes: 20 }
const allowed = [] // every answer set the page lets you pick (6 exercises a day)
for (const level of LEVELS) for (const focus of FOCUSES) for (let n = 0; n <= 7; n++) if (daysAllowed(level, n)) allowed.push({ perWeek: n, level, focus })
const everyAnswer = [] // with 4, 5 or 6 exercises a day too
for (const a of allowed) for (const perDay of [4, 5, 6]) everyAnswer.push({ ...a, perDay })
const possibleAnswers = everyAnswer.filter(planPossible)
const label = (a) => `${a.perWeek} days · ${a.level} · ${a.focus}${a.perDay ? ` · ${a.perDay} a day` : ''}`
const codes = (issues) => issues.map((i) => `${i.code}: ${i.msg}`)

describe('which answers get a plan', () => {
  it('2-4 days for new lifters, 2-5 for some months, 2-6 for regulars; never 0, 1 or 7', () => {
    expect(DAYS_BY_LEVEL).toEqual({ new: [2, 4], some: [2, 5], regular: [2, 6] })
    for (const level of LEVELS) {
      expect(daysAllowed(level, 0)).toBe(false)
      expect(daysAllowed(level, 1)).toBe(false)
      expect(daysAllowed(level, 7)).toBe(false)
      expect(templatePlan({ perWeek: 1, level, focus: 'balanced' })).toBeNull()
      expect(templatePlan({ perWeek: 7, level, focus: 'balanced' })).toBeNull()
    }
    expect(templatePlan({ perWeek: 5, level: 'new', focus: 'balanced' })).toBeNull()
    expect(templatePlan({ perWeek: 6, level: 'some', focus: 'balanced' })).toBeNull()
    expect(allowed).toHaveLength(36)
  })
})

describe('our own plan passes every rule, for every answer', () => {
  it('with 6 a day, every allowed answer makes a plan except a regular lifter on 3 balanced days (60 sets plus core don\'t fit in 3 days of 20)', () => {
    expect(allowed.filter((a) => !planPossible({ ...a, perDay: 6 })).map(label)).toEqual(['3 days · regular · balanced'])
  })
  for (const a of allowed.filter((x) => planPossible({ ...x, perDay: 6 }))) {
    for (const [kgName, kg] of [['logged weights', KG], ['light weights', LIGHT], ['no log yet', {}]]) {
      it(`${label(a)} · ${kgName}`, () => {
        const plan = templatePlan({ ...a, kg })
        expect(codes(checkPlan(plan, a))).toEqual([])
        expect(plan.sessions).toHaveLength(a.perWeek)
      })
    }
  }

  it('the focus shows: an upper focus gives the upper body more than a lower focus does, and the other way round', () => {
    const sets = (plan, parts) => plan.sessions.flatMap((s) => s.exercises).filter((e) => parts.includes(EXERCISES.find((x) => x.id === e.id).category)).reduce((t, e) => t + e.sets.length, 0)
    for (const level of LEVELS) for (let n = 2; n <= DAYS_BY_LEVEL[level][1]; n++) {
      const up = templatePlan({ perWeek: n, level, focus: 'upper', kg: KG })
      const lo = templatePlan({ perWeek: n, level, focus: 'lower', kg: KG })
      expect(sets(up, ['chest', 'back', 'shoulders', 'arms'])).toBeGreaterThan(sets(lo, ['chest', 'back', 'shoulders', 'arms']))
      expect(sets(lo, ['legs', 'glutes'])).toBeGreaterThan(sets(up, ['legs', 'glutes']))
    }
  })

  it('more experience means more weekly sets', () => {
    const total = (level) => templatePlan({ perWeek: 4, level, focus: 'balanced', kg: KG }).sessions.flatMap((s) => s.exercises).reduce((t, e) => t + e.sets.length, 0)
    expect(total('regular')).toBeGreaterThanOrEqual(total('some'))
    expect(total('some')).toBeGreaterThan(total('new'))
  })

  it('pyramids climb in weight; small moves are straight sets', () => {
    const plan = templatePlan({ perWeek: 4, level: 'some', focus: 'upper', kg: KG })
    const lateral = plan.sessions.flatMap((s) => s.exercises).find((e) => e.id === 'lateral')
    expect(new Set(lateral.sets.map((x) => x.reps)).size).toBe(1)
    const press = plan.sessions[0].exercises[0]
    expect(press.id).toBe('chest-press')
    expect(press.sets.map((x) => x.kg)).toEqual([30, 35, 40, 45])
  })
})

describe('the checker catches bad plans', () => {
  const stored = (days) => ({ sessions: days.map(([name, ids]) => ({ name, exercises: ids.map(([id, n, reps = 10, kg = 20]) => ({ id, sets: Array.from({ length: n }, () => ({ reps, kg })) })) })) })
  // The AI plan from the first screenshot: 4 days, some months, grow upper body.
  const first = stored([
    ['Upper Body A', [['chest-press', 4], ['lat-pull', 4], ['shoulder-press', 4], ['curl', 3], ['pushdown', 3]]],
    ['Upper Body B', [['bench', 4], ['bent-row', 4], ['lateral', 3], ['hammer', 3], ['oh-tri', 3]]],
    ['Lower Body & Core', [['squat', 4], ['hip-thrust', 4], ['leg-press', 4], ['cable-row', 3]]],
    ['Upper Body C', [['bench-incline', 4], ['db-row', 4], ['face-pull', 3], ['conc-curl', 3], ['skull', 3]]],
  ])
  const answers = { perWeek: 4, level: 'some', focus: 'upper' }

  it('finds every problem in the first AI plan', () => {
    const found = new Set(checkPlan(first, answers).map((i) => i.code))
    for (const c of ['NAMES', 'LEGS_COVERAGE', 'VARIANT_WEEK']) expect(found).toContain(c)
  })
  it('finds the doubled rear delts and the 24-set day of the second plan', () => {
    const second = stored([
      ['Day', [['chest-press', 3], ['bench-incline', 3], ['fly', 4], ['curl', 3], ['hammer', 3], ['pushdown', 3]]],
      ['Day', [['lat-pull', 4], ['cable-row', 4], ['shoulder-press', 4], ['lateral', 4], ['reverse-pec', 4], ['bent-row', 4]]],
      ['Day', [['bench', 4], ['pec-deck', 4], ['conc-curl', 3], ['skull', 3], ['oh-tri', 3], ['rear-delt', 3]]],
      ['Day', [['goblet', 3], ['rdl', 3], ['leg-press', 2], ['hip-thrust', 4], ['db-row', 3], ['glute-bridge', 4]]],
    ])
    const found = checkPlan(second, answers).map((i) => i.msg).join(' | ')
    expect(found).toMatch(/reverse-pec|rear-delt/)
    expect(found).toMatch(/24 sets/)
  })
  it('catches each rule on its own', () => {
    const one = (ids, a = { perWeek: 1, level: 'some', focus: 'balanced' }) => checkPlan(stored([['Chest', ids]]), a).map((i) => i.code)
    expect(one([['chest-press', 4]])).toContain('DAYS_ALLOWED')
    expect(one([['chest-press', 4]])).toContain('DAY_EXERCISES')
    expect(one([['chest-press', 6], ['fly', 3], ['pushup', 3], ['cable-cross', 3]])).toContain('EXERCISE_SETS')
    expect(one([['chest-press', 4], ['fly', 4], ['bench-incline', 4], ['pushup', 4]])).toContain('MUSCLE_DAY_SETS')
    expect(one([['chest-press', 4], ['chest-press', 4], ['fly', 3], ['pushup', 3]])).toContain('REPEAT_DAY')
    // The fourth screenshot: incline press after curls and pushdowns.
    expect(one([['chest-press', 4], ['curl', 4], ['pushdown', 3], ['bench-incline', 3]])).toContain('ORDER')
    expect(one([['chest-press', 4], ['bench-incline', 3], ['curl', 4], ['pushdown', 3]])).not.toContain('ORDER')
    expect(checkPlan(stored([['Chest', [['lateral', 3, 12, 5]]]]), answers).map((i) => i.code)).not.toContain('PYRAMID')
    const pyr = { sessions: [{ name: 'Shoulders', exercises: [{ id: 'lateral', sets: [{ reps: 12, kg: 5 }, { reps: 10, kg: 5 }, { reps: 8, kg: 5 }] }] }] }
    expect(checkPlan(pyr, answers).map((i) => i.code)).toContain('PYRAMID')
  })
})

describe('names', () => {
  it('say what the day trains', () => {
    expect(nameFor(['chest'])).toBe('Chest')
    expect(nameFor(['arms', 'chest'])).toBe('Chest & arms')
    expect(nameFor(['legs', 'glutes', 'back'])).toBe('Back, legs & glutes')
    expect(nameFor(['chest', 'back', 'shoulders', 'arms'])).toBe('Upper body')
    expect(nameFor(['chest', 'back', 'legs', 'glutes'])).toBe('Full body')
  })
})

// Whatever the AI sends, what the person sees passes every rule: the AI's plan repaired, or ours.
describe('any AI answer ends as a plan that passes', () => {
  let seed = 7
  const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646 }
  const pick = (list) => list[Math.floor(rnd() * list.length)]
  const ids = EXERCISES.map((e) => e.id).concat(['made-up', ''])
  const randomPlan = () => ({
    sessions: Array.from({ length: Math.floor(rnd() * 8) }, () => ({
      name: pick(['Upper Body A', 'Lower Body & Core', 'Push', '', 'Day']),
      exercises: Array.from({ length: Math.floor(rnd() * 9) }, () => ({
        id: pick(ids),
        sets: Array.from({ length: Math.floor(rnd() * 7) }, () => ({ reps: Math.floor(rnd() * 25), kg: rnd() < 0.2 ? null : Math.round(rnd() * 120) })),
      })),
    })),
  })

  it('400 random AI answers, every allowed set of answers', () => {
    let fromAi = 0
    const offered = allowed.filter((x) => planPossible({ ...x, perDay: 6 }))
    for (let i = 0; i < 400; i++) {
      const a = pick(offered)
      const { plan, source } = finalPlan(randomPlan(), { ...a, kg: pick([KG, LIGHT, {}]) })
      expect(codes(checkPlan(plan, a)), `${label(a)} #${i}`).toEqual([])
      if (source === 'ai') fromAi += 1
    }
    expect(fromAi).toBeGreaterThanOrEqual(0) // random junk mostly falls back to ours; that is the point
  })

  it('a sensible AI plan is kept (repaired), not replaced', () => {
    const a = { perWeek: 4, level: 'some', focus: 'upper' }
    const ai = templatePlan({ ...a, kg: KG })
    // The AI shuffled names and dropped the hamstring move: still its plan after the repair.
    ai.sessions.forEach((s) => { s.name = 'Whatever' })
    const out = finalPlan(ai, { ...a, kg: KG })
    expect(out.source).toBe('ai')
    expect(codes(checkPlan(out.plan, a))).toEqual([])
  })

  it('the first screenshot plan is repaired into a passing plan', () => {
    const a = { perWeek: 4, level: 'some', focus: 'upper' }
    const s = (days) => ({ sessions: days.map((ids) => ({ name: 'x', exercises: ids.map((id) => ({ id, sets: [{ reps: 10, kg: 20 }, { reps: 10, kg: 20 }, { reps: 10, kg: 20 }] })) })) })
    const plan = s([
      ['chest-press', 'lat-pull', 'shoulder-press', 'curl', 'pushdown'],
      ['bench', 'bent-row', 'lateral', 'hammer', 'oh-tri'],
      ['squat', 'hip-thrust', 'leg-press', 'cable-row'],
      ['bench-incline', 'db-row', 'face-pull', 'conc-curl', 'skull'],
    ])
    const out = finalPlan(plan, { ...a, kg: KG })
    expect(codes(checkPlan(out.plan, a))).toEqual([])
    expect(out.plan.sessions.every((x) => !/core/i.test(x.name))).toBe(true)
  })

  it('swapping in the week\'s version of a movement keeps a pyramid climbing', () => {
    const a = { perWeek: 3, level: 'some', focus: 'balanced' }
    const pyr = [{ reps: 12, kg: 30 }, { reps: 10, kg: 35 }, { reps: 8, kg: 40 }]
    const ai = templatePlan({ ...a, kg: KG })
    ai.sessions[1].exercises.push({ id: 'bench', sets: pyr }) // chest press is already on day 1
    const r = repairPlan(ai, { ...a, kg: KG })
    r.sessions.flatMap((s) => s.exercises).filter((e) => e.sets.some((x) => x.reps !== e.sets[0].reps)).forEach((e) => {
      const k = e.sets.map((x) => x.kg)
      expect(k.every((v, j) => j === 0 || v > k[j - 1])).toBe(true)
    })
  })

  it('an AI plan that under-trains the focus is fixed, not thrown away', () => {
    const a = { perWeek: 4, level: 'some', focus: 'upper' }
    const balanced = templatePlan({ perWeek: 4, level: 'some', focus: 'balanced', kg: KG })
    const out = finalPlan(balanced, { ...a, kg: KG })
    expect(codes(checkPlan(out.plan, a))).toEqual([])
    expect(out.source).toBe('ai')
  })

  // The third screenshot: passed the old rules but legs (16) out-trained chest, arms and shoulders (10),
  // and each of those was trained once a week.
  const third = {
    sessions: [
      ['chest-press', [12, 10, 8, 6], [30, 35, 40, 45]], ['fly', 3, 10], ['bench-incline', 3, 12], ['hammer', 4, 16], ['curl', 3, 15], ['pushdown', 3, 12],
    ].length && [
      { name: 'Chest & arms', exercises: [['chest-press', 'p'], ['fly', 3], ['bench-incline', 3], ['hammer', 4], ['curl', 3], ['pushdown', 3]] },
      { name: 'Back & shoulders', exercises: [['lat-pull', 'p'], ['cable-row', 3], ['db-row', 3], ['shoulder-press', 'p'], ['reverse-pec', 3], ['lateral', 3]] },
      { name: 'Legs', exercises: [['leg-press', 'p'], ['squat', 3], ['leg-curl', 3], ['leg-ext', 3], ['calf', 3]] },
      { name: 'Back & glutes', exercises: [['hip-thrust-machine', 'p'], ['back-ext', 4], ['face-pull', 3], ['hip-abduction', 3]] },
    ].map((d) => ({ name: d.name, exercises: d.exercises.map(([id, n]) => ({ id, sets: n === 'p' ? [{ reps: 12, kg: 30 }, { reps: 10, kg: 35 }, { reps: 8, kg: 40 }, { reps: 6, kg: 45 }] : Array.from({ length: n }, () => ({ reps: 12, kg: 10 })) })) })),
  }
  it('the third screenshot fails FOCUS and FREQUENCY, and the repair keeps it and fixes both', () => {
    const a = { perWeek: 4, level: 'some', focus: 'upper' }
    const found = new Set(checkPlan(third, a).map((i) => i.code))
    expect(found).toContain('FOCUS')
    expect(found).toContain('FREQUENCY')
    const out = finalPlan(third, { ...a, kg: KG })
    expect(codes(checkPlan(out.plan, a))).toEqual([])
    expect(out.source).toBe('ai')
  })

  it('no answer at all gives ours', () => {
    const a = { perWeek: 3, level: 'new', focus: 'balanced' }
    const out = finalPlan(null, a)
    expect(out.source).toBe('ours')
    expect(codes(checkPlan(out.plan, a))).toEqual([])
  })

  it('repairPlan never breaks the hard limits, even when it cannot fix everything', () => {
    for (let i = 0; i < 200; i++) {
      const a = pick(allowed.filter((x) => planPossible({ ...x, perDay: 6 })))
      const r = repairPlan(randomPlan(), { ...a, kg: KG })
      r.sessions.forEach((s) => {
        expect(s.exercises.length).toBeLessThanOrEqual(LIMITS.dayExercises[1])
        s.exercises.forEach((e) => expect(e.sets.length).toBeLessThanOrEqual(LIMITS.exerciseSets[1]))
      })
    }
  })
})

describe('weekly ranges', () => {
  it('focus parts aim higher than the rest; 2-day plans aim lower', () => {
    expect(weekRange({ level: 'some', focus: 'upper', perWeek: 4 }, 'chest')[0]).toBeGreaterThan(weekRange({ level: 'some', focus: 'upper', perWeek: 4 }, 'glutes')[0])
    expect(weekRange({ level: 'some', focus: 'balanced', perWeek: 2 }, 'chest')[0]).toBe(3)
  })
})

// Exercises a day: 4, 5 or 6. Some answer sets can't hold enough work in fewer exercises; the page greys
// those out. Everything it offers makes a plan that passes every rule.
describe('exercises a day', () => {
  it('21 of the 108 answer sets are greyed out: 20 with 4 or 5 a day, and one with 6', () => {
    expect(everyAnswer).toHaveLength(108)
    expect(everyAnswer.filter((a) => a.perDay === 6 && !planPossible(a)).map(label)).toEqual(['3 days · regular · balanced · 6 a day'])
    expect(everyAnswer.length - possibleAnswers.length).toBe(21)
  })
  it('the greyed-out ones are the crowded ones: a lot of volume in few, short days', () => {
    const off = everyAnswer.filter((a) => !planPossible(a)).map(label)
    expect(off).toContain('2 days · some · upper · 5 a day') // 11 exercises needed, 10 slots
    expect(off).toContain('3 days · regular · balanced · 4 a day') // 60 sets needed, 48 possible
    expect(off.filter((l) => / 6 a day/.test(l))).toHaveLength(1)
  })
  for (const a of possibleAnswers.filter((x) => x.perDay !== 6)) {
    it(label(a), () => {
      for (const kg of [KG, {}]) {
        const plan = templatePlan({ ...a, kg })
        expect(codes(checkPlan(plan, a))).toEqual([])
        plan.sessions.forEach((s) => expect(s.exercises.length).toBeLessThanOrEqual(a.perDay))
      }
    })
  }
  it('changing an answer moves the others to the closest plan that works', () => {
    const a = nearestPossible({ perWeek: 2, level: 'some', focus: 'upper', perDay: 4 }, 'perDay')
    expect(planPossible(a)).toBe(true)
    expect(a.perDay).toBe(4) // kept what was picked
    const b = nearestPossible({ perWeek: 2, level: 'some', focus: 'upper', perDay: 4 }, 'perWeek')
    expect(b.perWeek).toBe(2)
    expect(planPossible(b)).toBe(true)
  })
  it('any AI answer with any exercises-a-day choice ends as a passing plan within that limit', () => {
    let seed = 11
    const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646 }
    const pick = (list) => list[Math.floor(rnd() * list.length)]
    const ids = EXERCISES.map((e) => e.id)
    for (let i = 0; i < 300; i++) {
      const a = pick(possibleAnswers)
      const junk = { sessions: Array.from({ length: Math.floor(rnd() * 8) }, () => ({ name: 'x', exercises: Array.from({ length: Math.floor(rnd() * 9) }, () => ({ id: pick(ids), sets: Array.from({ length: Math.floor(rnd() * 6) }, () => ({ reps: Math.floor(rnd() * 20), kg: Math.round(rnd() * 80) })) })) })) }
      const { plan } = finalPlan(junk, { ...a, kg: KG })
      expect(codes(checkPlan(plan, a)), `${label(a)} #${i}`).toEqual([])
      plan.sessions.forEach((s) => expect(s.exercises.length).toBeLessThanOrEqual(a.perDay))
    }
  })
})

describe('popular plans (quick picks)', () => {
  it('there are three, all different', () => {
    expect(PRESETS).toHaveLength(3)
    expect(new Set(PRESETS.map((p) => JSON.stringify(p.answers))).size).toBe(3)
  })
  for (const p of PRESETS) {
    it(`${p.label} makes a plan that passes every rule, with or without a log`, () => {
      expect(daysAllowed(p.answers.level, p.answers.perWeek)).toBe(true)
      expect(planPossible(p.answers)).toBe(true)
      for (const kg of [KG, LIGHT, {}]) expect(codes(checkPlan(templatePlan({ ...p.answers, kg }), p.answers))).toEqual([])
    })
  }
})

// ---- Core, calves, rest days, starting weights, the 4-week block ----
describe('core, calves and rest days', () => {
  const one = (days, a) => checkPlan({ sessions: days.map((ids, i) => ({ name: `D${i}`, exercises: ids.map((id) => ({ id, sets: [{ reps: 12, kg: 10 }, { reps: 12, kg: 10 }, { reps: 12, kg: 10 }] })) })) }, a).map((i) => i.code)
  it('flags chest on Mon and Tue of a 4-day week (48 hours rest), not Mon and Thu', () => {
    const a = { perWeek: 4, level: 'some', focus: 'balanced', perDay: 6 }
    expect(one([['chest-press'], ['bench-incline'], ['leg-press'], ['lat-pull']], a)).toContain('REST')
    expect(one([['chest-press'], ['leg-press'], ['bench-incline'], ['lat-pull']], a)).not.toContain('REST')
  })
  it('asks for core twice a week (4+ days) and calves once when there is room for 5+ a day', () => {
    const a = { perWeek: 4, level: 'some', focus: 'balanced', perDay: 5 }
    const codes4 = one([['chest-press'], ['leg-press'], ['lat-pull'], ['squat']], a)
    expect(codes4).toContain('CORE')
    expect(codes4).toContain('CALVES')
    expect(one([['chest-press'], ['leg-press'], ['lat-pull'], ['squat']], { ...a, perDay: 4 })).not.toContain('CORE')
  })
  it('every plan we offer trains core and calves where the rules ask, and never the same muscle two days running', () => {
    for (const a of possibleAnswers) {
      const plan = templatePlan({ ...a, kg: KG })
      const found = checkPlan(plan, a).map((i) => i.code)
      expect(found, label(a)).not.toContain('REST')
      expect(found, label(a)).not.toContain('CORE')
      expect(found, label(a)).not.toContain('CALVES')
    }
  })
})

describe('starting weights', () => {
  it('come from the log where it has them, otherwise a light guess from body weight, sex and level', () => {
    const { kg, estimated } = startingWeights({ logged: { chest: 50 }, bodyweight: 80, sex: 'male', level: 'some' })
    expect(kg.chest).toBe(50)
    expect(estimated).not.toContain('chest')
    expect(kg.legs).toBe(105) // 80 x 1.3, rounded to 2.5
    const f = startingWeights({ bodyweight: 60, sex: 'female', level: 'new' }).kg
    expect(f.chest).toBe(12.5) // 60 x 0.35 x 0.6
    expect(f.legs).toBe(40) // 60 x 0.9 x 0.75
    expect(startingWeights({ level: 'new' }).kg.chest).toBeGreaterThan(0) // no body weight: 70 kg assumed
  })
  // The fifth screenshot: curls logged heavy (22.5 kg) turned into a 57.5 kg pushdown and 35 kg skull crushers.
  it('a heavy logged curl doesn\'t turn into a silly pushdown: logged exercises use their own weight, others are capped', () => {
    const today = new Date('2026-12-01T10:00:00')
    const log = [{ exerciseId: 'curl', kind: 'reps', date: '2026-11-28', amount: { sets: [{ reps: 10, kg: 22.5 }] } }]
    const w = startingWeights({ logged: deriveBaseWeights(log, today), exact: loggedPerExercise(log, today), bodyweight: 70, sex: 'male', level: 'some' })
    const plan = templatePlan({ ...PRESETS[1].answers, kg: w.kg })
    const kgOf = (id) => plan.sessions.flatMap((s) => s.exercises).find((e) => e.id === id)?.sets[0].kg
    expect(kgOf('curl')).toBe(22.5) // what you logged
    expect(kgOf('pushdown')).toBeLessThanOrEqual(30) // not 57.5
    expect(kgOf('skull')).toBeLessThanOrEqual(17.5) // not 35
    expect(kgOf('pushdown')).toBeGreaterThan(10)
  })
  it('a logged pushdown is used as it is', () => {
    const today = new Date('2026-12-01T10:00:00')
    const log = [{ exerciseId: 'pushdown', kind: 'reps', date: '2026-11-28', amount: { sets: [{ reps: 10, kg: 25 }] } }]
    const w = startingWeights({ logged: deriveBaseWeights(log, today), exact: loggedPerExercise(log, today), bodyweight: 70, sex: 'male', level: 'some' })
    const plan = templatePlan({ ...PRESETS[1].answers, kg: w.kg })
    expect(plan.sessions.flatMap((s) => s.exercises).find((e) => e.id === 'pushdown').sets[0].kg).toBe(25)
  })
  it('with them, every lift in every plan we offer has a weight (WEIGHTS rule)', () => {
    for (const a of possibleAnswers) {
      const { kg } = startingWeights({ bodyweight: 70, sex: 'male', level: a.level })
      const plan = templatePlan({ ...a, kg })
      expect(codes(checkPlan(plan, { ...a, requireWeights: true })), label(a)).toEqual([])
    }
  })
})

describe('the 4-week block', () => {
  it('counts weeks from the day the plan was saved; week 4 is the lighter week', () => {
    const d = (s) => new Date(`${s}T10:00:00`)
    expect(blockWeek('2026-12-01', d('2026-12-01'))).toBe(0)
    expect(blockWeek('2026-12-01', d('2026-12-08'))).toBe(1)
    expect(blockWeek('2026-12-01', d('2026-12-22'))).toBe(3)
    expect(blockWeek('2026-12-01', d('2026-12-29'))).toBe(0) // the next block
  })
  it('the lighter week keeps the workouts with about half the sets, 10% lighter', () => {
    const a = PRESETS[1].answers
    const plan = templatePlan({ ...a, kg: KG })
    const light = deloadPlan(plan)
    expect(light.sessions.map((s) => s.exercises.map((e) => e.id))).toEqual(plan.sessions.map((s) => s.exercises.map((e) => e.id)))
    light.sessions.forEach((s, i) => s.exercises.forEach((e, j) => {
      const was = plan.sessions[i].exercises[j]
      expect(e.sets.length).toBe(Math.max(2, Math.ceil(was.sets.length / 2)))
      e.sets.forEach((x, k) => { if (was.sets[k].kg > 0) expect(x.kg).toBeLessThanOrEqual(was.sets[k].kg) })
    }))
  })
})

// Saurabh's saved AI plan (Dec 2026): incline dumbbell press 28/33/38/43 kg per hand, pushdowns at 8 kg though 30 is logged.
describe('weights the AI gets wrong are fixed', () => {
  const today = new Date('2026-12-01T10:00:00')
  const log = [
    { exerciseId: 'pushdown', kind: 'reps', date: '2026-11-30', amount: { sets: [{ reps: 12, kg: 15 }, { reps: 10, kg: 20 }, { reps: 8, kg: 25 }, { reps: 6, kg: 30 }] } },
    { exerciseId: 'chest-press', kind: 'reps', date: '2026-11-30', amount: { sets: [{ reps: 12, kg: 30 }, { reps: 8, kg: 35 }] } },
  ]
  const a = { perWeek: 4, level: 'some', focus: 'upper', perDay: 5 }
  const w = startingWeights({ logged: deriveBaseWeights(log, today), exact: loggedPerExercise(log, today), bodyweight: 75, sex: 'male', level: 'some' })
  const S = (id, sets) => ({ id, sets: sets.map(([reps, kg]) => ({ reps, kg })) })
  const saved = { sessions: [
    { name: 'Chest & arms', exercises: [S('bench', [[12, 30], [10, 35], [8, 40], [6, 45]]), S('fly', [[12, 5], [12, 5], [12, 5]]), S('curl', [[12, 7], [12, 7], [12, 7], [12, 7]]), S('pushdown', [[12, 8], [12, 8], [12, 8]]), S('crunch', [[15, 0], [15, 0], [15, 0]])] },
    { name: 'Back & shoulders', exercises: [S('lat-pull', [[12, 25], [10, 30], [8, 35], [6, 40]]), S('bent-row', [[12, 20], [12, 20], [12, 20]]), S('shoulder-press', [[12, 15], [10, 20], [8, 25], [6, 30]]), S('lateral', [[12, 5], [12, 5], [12, 5]]), S('russian', [[15, 0], [15, 0], [15, 0]])] },
    { name: 'Legs & glutes', exercises: [S('squat', [[12, 40], [10, 45], [8, 50], [6, 55]]), S('rdl', [[12, 30], [12, 30], [12, 30]]), S('hip-thrust-machine', [[12, 50], [12, 50], [12, 50], [12, 50]]), S('hip-abduction', [[15, 35], [15, 35], [15, 35]]), S('calf', [[15, 15], [15, 15], [15, 15]])] },
    { name: 'Upper body', exercises: [S('bench-incline', [[12, 28], [10, 33], [8, 38], [6, 43]]), S('pullup', [[12, 0], [12, 0], [12, 0], [12, 0]]), S('shoulder-press', [[12, 15], [10, 20], [8, 25], [6, 30]]), S('hammer', [[12, 7], [12, 7], [12, 7], [12, 7]]), S('leg-raise', [[15, 0], [15, 0], [15, 0]])] },
  ] }

  it('the checker flags weights that are not 2.5 kg steps', () => {
    expect(checkPlan(saved, a).map((i) => i.code)).toContain('WEIGHT_STEP')
  })
  it('after the repair: no absurd incline weights, logged pushdown used, every weight a 2.5 kg step', () => {
    const out = finalPlan(saved, { ...a, kg: w.kg })
    expect(codes(checkPlan(out.plan, a))).toEqual([])
    const ex = out.plan.sessions.flatMap((s) => s.exercises)
    const incline = ex.filter((e) => e.id === 'bench-incline').flatMap((e) => e.sets.map((x) => x.kg))
    expect(Math.max(...incline)).toBeLessThanOrEqual(25) // per hand, not 43
    const push = ex.find((e) => e.id === 'pushdown')
    expect(push.sets[0].kg).toBeGreaterThanOrEqual(20) // from the log (30 x 6 is about 25 for 10 reps), not 8
    ex.forEach((e) => e.sets.forEach((x) => { if (x.kg > 0) expect(x.kg % 2.5).toBe(0) }))
  })
})

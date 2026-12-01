import { describe, it, expect } from 'vitest'
import { FORM_TIPS, formTipsFor } from '../src/utils/formTips.js'
import { templatePlan, PRESETS } from '../src/utils/planFix.js'
import { daysAllowed } from '../src/utils/planRules.js'
import { EXERCISES } from '../src/utils/exercises.js'

describe('form tips', () => {
  it('every exercise a plan can include has 3-4 tips and what it works', () => {
    const ids = new Set()
    for (const level of ['new', 'some', 'regular']) for (const focus of ['balanced', 'upper', 'lower']) for (const perDay of [4, 5, 6]) for (let n = 2; n <= 6; n++) {
      if (!daysAllowed(level, n)) continue
      templatePlan({ perWeek: n, level, focus, perDay })?.sessions.forEach((s) => s.exercises.forEach((e) => ids.add(e.id)))
    }
    PRESETS.forEach((p) => templatePlan(p.answers).sessions.forEach((s) => s.exercises.forEach((e) => ids.add(e.id))))
    expect(ids.size).toBeGreaterThan(20)
    for (const id of ids) {
      const t = formTipsFor(id)
      expect(t, id).not.toBeNull()
      expect(t.tips.length, id).toBeGreaterThanOrEqual(3)
      expect(t.tips.length, id).toBeLessThanOrEqual(4)
      expect(t.works.length, id).toBeGreaterThanOrEqual(3)
    }
  })
  it('only real exercise ids', () => {
    const known = new Set(EXERCISES.map((e) => e.id))
    Object.keys(FORM_TIPS).forEach((id) => expect(known.has(id), id).toBe(true))
  })
})

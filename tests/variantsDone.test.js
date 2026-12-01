import { describe, it, expect } from 'vitest'
import { doneSets } from '../src/utils/planDisplay.js'
import { variantGroup, partOf } from '../src/utils/planRules.js'
import { exerciseById } from '../src/utils/exercises.js'

const card = (exerciseId, n) => ({ exerciseId, kind: 'reps', sets: Array.from({ length: n }, () => ({ reps: 10, kg: 5 })) })

describe('a version of the same movement counts', () => {
  it('cable lateral raise is its own exercise for the shoulders', () => {
    expect(exerciseById('cable-lateral').name).toBe('Cable lateral raise')
    expect(partOf('cable-lateral')).toBe('shoulders')
    expect(variantGroup('lateral')).toContain('cable-lateral')
  })
  it('cable lateral raise sets count toward the planned lateral raise', () => {
    expect(doneSets({ id: 'lateral' }, [card('cable-lateral', 3)])).toBe(3)
  })
  it('chest press sets count toward a planned bench press', () => {
    expect(doneSets({ id: 'bench' }, [card('chest-press', 4)])).toBe(4)
  })
  it('unrelated exercises do not count', () => {
    expect(doneSets({ id: 'lateral' }, [card('curl', 3)])).toBe(0)
    expect(doneSets({ id: 'curl' }, [card('curl', 2)])).toBe(2)
  })
})

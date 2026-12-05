import { describe, expect, test } from 'vitest'
import { weightGrams, convertAmount, amountFromGrams, countUnitFor, nutritionFor } from '../src/utils/units.js'
import { breakdownTotal } from '../src/utils/multiFood.js'

const curry = {
  name: 'Chana and Matar Curry',
  per100g: { calories: 88, protein: 4, carbs: 12, fat: 3 },
  unitGrams: { bowl: 250, plate: 300 },
  defaultUnit: 'bowl',
}

describe('weight of an amount', () => {
  test('count units use the food\'s grams per unit', () => {
    expect(weightGrams(curry, 1, 'bowl')).toBe(250)
    expect(weightGrams(curry, 1.5, 'bowl')).toBe(375)
  })
  test('grams are exact; ml and unknown units have no weight', () => {
    expect(weightGrams(curry, 330, 'g')).toBe(330)
    expect(weightGrams(curry, 200, 'ml')).toBeNull()
    expect(weightGrams(curry, 1, 'piece')).toBeNull()
    expect(weightGrams({ nutrition: { calories: 1 } }, 1, 'bowl')).toBeNull()
  })
})

describe('changing the weight rescales everything', () => {
  test('macros scale in proportion to grams', () => {
    const full = nutritionFor(curry, 250, 'g')
    const half = nutritionFor(curry, 125, 'g')
    expect(full).toEqual({ calories: 220, protein: 10, carbs: 30, fat: 8 })
    expect(half.calories).toBe(110)
    expect(half.protein).toBe(5)
    expect(nutritionFor(curry, 250, 'g')).toEqual(nutritionFor(curry, 1, 'bowl'))
  })
  test('breakdown totals follow the edited grams', () => {
    const rows = [{ item: curry, quantity: 500, unit: 'g', removed: false }]
    expect(breakdownTotal(rows).calories).toBe(440)
  })
})

describe('switching unit keeps the weight', () => {
  test('bowl to grams and back', () => {
    expect(convertAmount(curry, 1, 'bowl', 'g')).toEqual({ quantity: 250, unit: 'g' })
    expect(convertAmount(curry, 500, 'g', 'bowl')).toEqual({ quantity: 2, unit: 'bowl' })
    expect(convertAmount(curry, 330, 'g', 'bowl')).toEqual({ quantity: 1.25, unit: 'bowl' })
  })
  test('never drops below a quarter', () => {
    expect(convertAmount(curry, 10, 'g', 'bowl').quantity).toBe(0.25)
  })
  test('unknown grams gives null so callers fall back', () => {
    expect(convertAmount(curry, 1, 'bowl', 'piece')).toBeNull()
  })
  test('countUnitFor picks a unit with known grams', () => {
    expect(countUnitFor(curry)).toBe('bowl')
    expect(countUnitFor({ per100g: { calories: 1 }, unitGrams: { piece: 50 } })).toBe('piece')
  })
})

describe('typed grams', () => {
  test('accepts whole grams, clamps, rejects junk', () => {
    expect(amountFromGrams('280')).toEqual({ quantity: 280, unit: 'g' })
    expect(amountFromGrams('280.6')).toEqual({ quantity: 281, unit: 'g' })
    expect(amountFromGrams('99999').quantity).toBe(5000)
    expect(amountFromGrams('')).toBeNull()
    expect(amountFromGrams('0')).toBeNull()
  })
})

import { describe, expect, test } from 'vitest'
import { fuzzyFilter } from '../src/utils/fuzzy.js'
import { parseFoodQuery, inferUnit, nutritionFor } from '../src/utils/units.js'

const names = ['paneer', 'Palak Paneer', 'Chicken Biryani', 'Veg Biryani', 'kunafa', 'egg', 'Boiled Eggs', 'rasmalai']

describe('fuzzy dish search', () => {
  test.each([
    ['panner', 'paneer'],
    ['biriyani', 'Chicken Biryani'],
    ['kunafah', 'kunafa'],
    ['egs', 'Boiled Eggs'],
    ['ras malai', 'rasmalai'],
  ])('%s finds %s', (q, expected) => {
    expect(fuzzyFilter(q, names)).toContain(expected)
  })

  test('short words do not match inside other words', () => {
    expect(fuzzyFilter('egg', names)).not.toContain('Veg Biryani')
  })

  test('nonsense matches nothing', () => {
    expect(fuzzyFilter('xyz', names)).toEqual([])
  })
})

describe('amounts from the query', () => {
  test('quantity, unit and food are separated', () => {
    expect(parseFoodQuery('200g paneer')).toEqual({ quantity: 200, unit: 'g', food: 'paneer' })
    expect(parseFoodQuery('2 eggs')).toEqual({ quantity: 2, unit: null, food: 'eggs' })
  })
  test('units are inferred from the food', () => {
    expect(inferUnit('eggs')).toBe('piece')
    expect(inferUnit('masala chai')).toBe('cup')
    expect(inferUnit('biriyani')).toBe('plate')
  })
  test('rescaling uses per-100 g data', () => {
    const egg = { per100g: { calories: 155 }, unitGrams: { piece: 50, bowl: 200 } }
    expect(nutritionFor(egg, 4, 'piece').calories).toBe(310)
    expect(nutritionFor(egg, 100, 'g').calories).toBe(155)
  })
})

describe('parseFoodQuery: other ways of writing an amount (F-400, F-430, F-431, F-414)', () => {
  const p = parseFoodQuery
  test('2x roti', () => expect(p('2x roti')).toEqual({ quantity: 2, unit: null, food: 'roti' }))
  test('1.5L milk', () => expect(p('1.5L milk')).toEqual({ quantity: 1500, unit: 'ml', food: 'milk' }))
  test('1.5 L milk', () => expect(p('1.5 L milk')).toEqual({ quantity: 1500, unit: 'ml', food: 'milk' }))
  test('4 oz paneer', () => expect(p('4 oz paneer')).toEqual({ quantity: 113.4, unit: 'g', food: 'paneer' }))
  test('8 fl oz milk', () => expect(p('8 fl oz milk')).toEqual({ quantity: 236.56, unit: 'ml', food: 'milk' }))
  test('1/2 bowl dal', () => expect(p('1/2 bowl dal')).toEqual({ quantity: 0.5, unit: 'bowl', food: 'dal' }))
  test('1,5 bowl dal', () => expect(p('1,5 bowl dal')).toEqual({ quantity: 1.5, unit: 'bowl', food: 'dal' }))
  test('count words after the food are the unit', () => {
    expect(p('2 dhokla pieces')).toEqual({ quantity: 2, unit: 'piece', food: 'dhokla' })
    expect(p('3 roti pcs')).toEqual({ quantity: 3, unit: 'piece', food: 'roti' })
    expect(p('4 bread slices')).toEqual({ quantity: 4, unit: 'piece', food: 'bread' })
    expect(p('5 samosa nos')).toEqual({ quantity: 5, unit: 'piece', food: 'samosa' })
    expect(p('3 slices of bread')).toEqual({ quantity: 3, unit: 'piece', food: 'bread' })
  })
  test('rejects zero, negative, huge and tiny amounts with a message', () => {
    for (const t of ['0 roti', '-2 roti', '999999999 roti', '0.0000001 roti', '9999 g rice', '60 bowl dal']) {
      const r = p(t)
      expect(r.quantity, t).toBeNull()
      expect(r.error, t).toBeTruthy()
    }
  })
  test('sane amounts have no error', () => { expect(p('100 eggs').error).toBeUndefined(); expect(p('5000g rice').quantity).toBe(5000) })
})

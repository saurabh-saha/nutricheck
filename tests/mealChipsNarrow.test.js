import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'

// F-507: the four meal chips must not overflow a 320 px phone: two columns when narrow, four from 380 px.
test('the meal chips wrap to two columns on narrow phones', () => {
  const src = readFileSync('src/components/DishInput.jsx', 'utf8')
  const row = src.split('\n').find((l) => l.includes('aria-label="Meal"'))
  expect(row).toMatch(/grid-cols-2/)
  expect(row).toMatch(/min-\[380px\]:grid-cols-4/)
  expect(row).not.toMatch(/\bgrid-cols-4 gap-1/)
})

import { describe, expect, test } from 'vitest'
import { LADDERS, dayOf, daysBetween, decideSend, waitDays } from '../netlify/lib/cadence.mjs'

const at = (iso) => new Date(iso)
const L = LADDERS.reminder

describe('ladder', () => {
  test('weekly, 2 weeks, monthly, 2 months, 4 months, then every 6 months', () => {
    expect([1, 2, 3, 4, 5, 6, 7, 20].map((n) => waitDays(n))).toEqual([7, 14, 30, 60, 120, 180, 180, 180])
    expect(waitDays(0)).toBe(0)
    expect(L).toEqual([7, 14, 30, 60, 120, 180])
  })
})

describe('decideSend', () => {
  test('nobody emailed yet: send, and the next wait is the first rung', () => {
    const d = decideSend({ now: at('2026-11-24T04:30:00Z') })
    expect(d).toMatchObject({ send: true, reason: 'first', count: 0 })
    expect(d.next).toMatchObject({ count: 1, lastSentAt: '2026-11-24T04:30:00.000Z' })
  })

  test.each([
    [1, 7], [2, 14], [3, 30], [4, 60], [5, 120], [6, 180], [9, 180],
  ])('after %i unanswered emails, due exactly %i days later', (count, days) => {
    const state = { count, lastSentAt: '2026-01-01T04:30:00.000Z' }
    const before = new Date(Date.parse('2026-01-01T12:00:00Z') + (days - 1) * 86400000)
    const due = new Date(Date.parse('2026-01-01T12:00:00Z') + days * 86400000)
    expect(decideSend({ state, now: before })).toMatchObject({ send: false, reason: 'waiting', waitDays: days })
    const d = decideSend({ state, now: due })
    expect(d).toMatchObject({ send: true, reason: 'due' })
    expect(d.next.count).toBe(count + 1)
  })

  test('engagement on or after the last send resets to the top', () => {
    const state = { count: 5, lastSentAt: '2026-01-01T04:30:00.000Z' }
    const now = at('2026-01-10T04:30:00Z')
    expect(decideSend({ state, lastEngagementAt: '2026-01-01', now })).toMatchObject({ reset: true, count: 0, send: true })
    expect(decideSend({ state, lastEngagementAt: '2025-12-31', now })).toMatchObject({ reset: false, count: 5, send: false })
    expect(decideSend({ state, lastEngagementAt: at('2026-01-05T09:00:00Z'), now }).next.count).toBe(1)
  })

  test('boundaries: 6 days no, 7 days yes', () => {
    const state = { count: 1, lastSentAt: '2026-03-01T04:30:00.000Z' }
    expect(decideSend({ state, now: at('2026-03-07T14:30:00Z') }).send).toBe(false)
    expect(decideSend({ state, now: at('2026-03-08T04:30:00Z') }).send).toBe(true)
    expect(decideSend({ state, now: at('2026-03-08T14:30:00Z') }).send).toBe(true)
  })

  test('days are counted in the time zone: 23:30 UTC is already tomorrow in Kolkata', () => {
    const state = { count: 1, lastSentAt: '2026-03-01T04:30:00.000Z' }
    // 2026-03-07T20:00Z is 2026-03-08 01:30 IST: seven calendar days on.
    expect(decideSend({ state, now: at('2026-03-07T20:00:00Z') }).send).toBe(true)
    expect(decideSend({ state, now: at('2026-03-07T20:00:00Z'), timeZone: 'UTC' }).send).toBe(false)
    expect(dayOf(at('2026-03-07T20:00:00Z'))).toBe('2026-03-08')
    expect(dayOf(at('2026-03-07T20:00:00Z'), 'America/Los_Angeles')).toBe('2026-03-07')
  })

  test('a send recorded only in the log counts as an unanswered email', () => {
    const d = decideSend({ state: null, lastSentLogAt: '2026-03-01', now: at('2026-03-05T04:30:00Z') })
    expect(d).toMatchObject({ send: false, count: 1, waitDays: 7 })
    const stale = { count: 2, lastSentAt: '2026-02-01T00:00:00.000Z' }
    expect(decideSend({ state: stale, lastSentLogAt: '2026-03-01', now: at('2026-03-05T04:30:00Z') })).toMatchObject({ count: 3, waitDays: 30, send: false })
  })

  test('another email type can use its own ladder', () => {
    const d = decideSend({ state: { count: 1, lastSentAt: '2026-03-01T00:00:00Z' }, ladder: [2, 4], now: at('2026-03-03T06:00:00Z') })
    expect(d).toMatchObject({ send: true, waitDays: 2 })
  })

  test('junk input does not throw', () => {
    expect(decideSend({ state: { count: 'x', lastSentAt: 'nope' }, lastEngagementAt: 'bad', now: at('2026-03-03T06:00:00Z') }).send).toBe(true)
    expect(daysBetween('2026-03-01', '2026-03-08')).toBe(7)
  })
})

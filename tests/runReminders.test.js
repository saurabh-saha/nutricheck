import { describe, expect, test } from 'vitest'
import { runReminders } from '../netlify/lib/reminders.mjs'

// Minimal firebase-admin Firestore stand-in: users, their intakeHistory, and
// the reminderLog markers, with create() failing when the doc already exists.
const makeDb = (users) => {
  const marks = new Set()
  const writes = []
  const snap = (docs) => ({ docs, size: docs.length })
  const rows = (uid, sub) => {
    if (sub === 'reminderLog') {
      return [...marks].filter((m) => m.startsWith(`${uid}/reminderLog/`)).map((m) => ({ id: m.split('/')[2], data: () => ({}) }))
    }
    const list = sub === 'intakeHistory' ? users[uid].history : users[uid][sub]
    return (list || []).map((d) => ({ id: d.id, data: () => d }))
  }
  return {
    marks,
    writes,
    failStateWrites: false,
    collection(name) {
      if (name !== 'users') throw new Error(`unexpected collection ${name}`)
      const db = this
      return {
        get: async () => snap(Object.entries(users).map(([id, u]) => ({ id, data: () => u.doc }))),
        doc: (uid) => ({
          get: async () => ({ data: () => users[uid].doc }),
          set: async (data) => {
            if (db.failStateWrites) throw new Error('write failed')
            writes.push({ uid, data })
          },
          collection: (sub) => ({
            get: async () => snap(rows(uid, sub)),
            doc: (key) => ({
              create: async () => {
                const full = `${uid}/${sub}/${key}`
                if (marks.has(full)) {
                  const err = new Error('entity already exists')
                  err.code = 6
                  throw err
                }
                marks.add(full)
              },
              delete: async () => void marks.delete(`${uid}/${sub}/${key}`),
            }),
          }),
        }),
      }
    },
  }
}

const evening = new Date('2026-11-24T14:30:00Z') // 20:00 IST
// Someone who logged a snack today: active, so they keep the normal reminders.
const user = (email) => ({ doc: { authInfo: { email }, recommendedIntake: { calories: 2000 } }, history: [{ date: '2026-11-24', nutrition: { calories: 100 } }] })

describe('runReminders delivers once', () => {
  test('a second run of the same schedule sends nothing', async () => {
    const db = makeDb({ u1: user('a@example.com') })
    const sentTo = []
    const send = async (to) => void sentTo.push(to)

    const first = await runReminders({ db, send, now: evening })
    expect(first).toMatchObject({ bucket: 'evening', eligible: 1, sent: 1, skipped: 0 })

    const second = await runReminders({ db, send, now: evening })
    expect(second).toMatchObject({ eligible: 1, sent: 0, skipped: 1 })
    expect(sentTo).toEqual(['a@example.com'])
  })

  test('two user docs with the same address get one email', async () => {
    const db = makeDb({ u1: user('a@example.com'), u2: user('A@Example.com ') })
    const sentTo = []
    await runReminders({ db, send: async (to) => void sentTo.push(to), now: evening })
    expect(sentTo).toEqual(['a@example.com'])
  })

  test('a failed send is not marked as delivered', async () => {
    const db = makeDb({ u1: user('a@example.com') })
    const failing = await runReminders({ db, send: async () => { throw new Error('smtp down') }, now: evening })
    expect(failing).toMatchObject({ sent: 0, skipped: 0 })
    expect(db.marks.size).toBe(0)

    const sentTo = []
    await runReminders({ db, send: async (to) => void sentTo.push(to), now: evening })
    expect(sentTo).toEqual(['a@example.com'])
  })

  test('a dry run claims nothing', async () => {
    const db = makeDb({ u1: user('a@example.com') })
    await runReminders({ db, send: async () => {}, now: evening, dryRun: true })
    expect(db.marks.size).toBe(0)
  })
})

// ---------- people who are not logging ----------
const quiet = (email, extra = {}) => ({
  doc: { authInfo: { email }, recommendedIntake: { calories: 2000 }, createdAt: new Date('2026-01-01T00:00:00Z'), ...extra.doc },
  history: [{ date: '2026-11-01', nutrition: { calories: 500 } }], // last log: 23 days ago
  ...extra.rest,
})
const morning = (day) => new Date(`${day}T04:30:00Z`) // 10:00 IST
const evenAt = (day) => new Date(`${day}T14:30:00Z`)

describe('runReminders slows down for people who are not logging', () => {
  test('the first email goes out, then nothing for a week', async () => {
    const db = makeDb({ u1: quiet('a@example.com') })
    const sentTo = []
    const send = async (to) => void sentTo.push(to)

    await runReminders({ db, send, now: morning('2026-11-24') })
    expect(sentTo).toHaveLength(1)
    expect(db.writes[0].data.emailCadence.reminder).toMatchObject({ count: 1 })

    // Following days (with the saved state on the user doc): held.
    const users = { u1: quiet('a@example.com', { doc: { emailCadence: db.writes[0].data.emailCadence } }) }
    const db2 = makeDb(users)
    db2.marks.add('u1/reminderLog/2026-11-24-morning')
    for (const day of ['2026-11-25', '2026-11-27', '2026-11-30']) {
      const r = await runReminders({ db: db2, send, now: morning(day) })
      expect(r).toMatchObject({ sent: 0, held: 1 })
    }
    expect(sentTo).toHaveLength(1)

    // Day 7: due again; the next wait is 14 days.
    const r = await runReminders({ db: db2, send, now: morning('2026-12-01') })
    expect(r.sent).toBe(1)
    expect(db2.writes.at(-1).data.emailCadence.reminder.count).toBe(2)
  })

  test('no evening email for someone who is not logging', async () => {
    const db = makeDb({ u1: quiet('a@example.com') })
    const sentTo = []
    const r = await runReminders({ db, send: async (to) => void sentTo.push(to), now: evenAt('2026-11-24') })
    expect(r).toMatchObject({ sent: 0, held: 1 })
    expect(sentTo).toEqual([])
  })

  test('logging anything since the last email puts them back at the top', async () => {
    const state = { count: 4, lastSentAt: '2026-10-01T05:00:00.000Z' }
    const db = makeDb({ u1: quiet('a@example.com', { doc: { emailCadence: { reminder: state } }, rest: { exercises: [{ id: 'x', date: '2026-10-20' }] } }) })
    const sentTo = []
    await runReminders({ db, send: async (to) => void sentTo.push(to), now: morning('2026-11-24') })
    expect(sentTo).toHaveLength(1)
    expect(db.writes[0].data.emailCadence.reminder.count).toBe(1)
  })

  test('water logs and sign-ins count as engagement too', async () => {
    const state = { count: 5, lastSentAt: '2026-10-01T05:00:00.000Z' }
    const water = quiet('w@example.com', { doc: { emailCadence: { reminder: state } }, rest: { water: [{ id: '2026-10-15', ml: 500 }] } })
    const visit = quiet('v@example.com', { doc: { emailCadence: { reminder: state }, authInfo: { email: 'v@example.com', lastLoginAt: 'Wed, 21 Oct 2026 10:00:00 GMT' } } })
    const db = makeDb({ w: water, v: visit })
    await runReminders({ db, send: async () => {}, now: morning('2026-11-24') })
    expect(db.writes.map((w) => w.data.emailCadence.reminder.count)).toEqual([1, 1])
  })

  test('someone quiet for months waits 180 days', async () => {
    const state = { count: 6, lastSentAt: '2026-06-01T05:00:00.000Z' }
    const db = makeDb({ u1: quiet('a@example.com', { doc: { emailCadence: { reminder: state } }, rest: { history: [] } }) })
    const sentTo = []
    const send = async (to) => void sentTo.push(to)
    expect((await runReminders({ db, send, now: morning('2026-11-24') })).held).toBe(1) // 176 days
    expect((await runReminders({ db, send, now: morning('2026-11-28') })).sent).toBe(1) // 180 days
  })

  test('a lost state write does not bring back daily emails', async () => {
    const db = makeDb({ u1: quiet('a@example.com') })
    db.failStateWrites = true
    const sentTo = []
    const send = async (to) => void sentTo.push(to)
    const first = await runReminders({ db, send, now: morning('2026-11-24') })
    expect(first.sent).toBe(1) // the email still went out
    const next = await runReminders({ db, send, now: morning('2026-11-25') })
    expect(next).toMatchObject({ sent: 0, held: 1 }) // the reminderLog marker holds it back
    expect(sentTo).toHaveLength(1)
  })

  test('reminders switched off are respected', async () => {
    const db = makeDb({ u1: quiet('a@example.com', { doc: { reminders: { email: false } } }) })
    const r = await runReminders({ db, send: async () => { throw new Error('must not send') }, now: morning('2026-11-24') })
    expect(r).toMatchObject({ eligible: 0, sent: 0 })
  })

  test('someone who signs up today and has not logged waits a day', async () => {
    const db = makeDb({ u1: quiet('a@example.com', { doc: { createdAt: new Date('2026-11-24T02:00:00Z') }, rest: { history: [] } }) })
    const r = await runReminders({ db, send: async () => { throw new Error('must not send') }, now: morning('2026-11-24') })
    expect(r).toMatchObject({ held: 1, sent: 0 })
  })
})

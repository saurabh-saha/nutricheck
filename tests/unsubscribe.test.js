import { describe, expect, test, vi } from 'vitest'
import { signToken, verifyToken, unsubscribeUrl } from '../netlify/lib/unsubscribe.mjs'
import { mailOptions } from '../netlify/lib/services.mjs'
import { buildEmail, runReminders } from '../netlify/lib/reminders.mjs'

vi.mock('../netlify/lib/services.mjs', async (orig) => ({ ...(await orig()), getDb: () => { throw new Error('no db') } }))
const { handle } = await import('../netlify/functions/unsubscribe.mjs')

const SECRET = 'test-secret-value'
const fakeDb = () => {
  const sets = []
  return { sets, collection: () => ({ doc: (uid) => ({ set: async (data, opts) => void sets.push({ uid, data, opts }) }) }) }
}
const req = (url, method = 'GET') => new Request(url, { method })

describe('F-501: signed unsubscribe link', () => {
  test('a valid signature verifies', () => { expect(verifyToken('uid12345', signToken('uid12345', SECRET), SECRET)).toBe(true) })
  test('a tampered signature, another uid, another secret and an empty secret all fail', () => {
    const t = signToken('uid12345', SECRET)
    expect(verifyToken('uid12345', t.slice(0, -2) + 'AA', SECRET)).toBe(false)
    expect(verifyToken('uid99999', t, SECRET)).toBe(false)
    expect(verifyToken('uid12345', t, 'other-secret')).toBe(false)
    expect(verifyToken('uid12345', t, '')).toBe(false)
    expect(verifyToken('uid12345', '', SECRET)).toBe(false)
    expect(verifyToken('../x', signToken('../x', SECRET), SECRET)).toBe(false)
  })
  test('the url carries uid and signature, and without a secret there is no url', () => {
    const u = new URL(unsubscribeUrl('uid12345', { secret: SECRET, base: 'https://x.test' }))
    expect(u.pathname).toBe('/.netlify/functions/unsubscribe')
    expect(verifyToken(u.searchParams.get('u'), u.searchParams.get('t'), SECRET)).toBe(true)
    const err = vi.spyOn(console, 'error').mockImplementation(() => {})
    expect(unsubscribeUrl('uid12345', { secret: '' })).toBeNull()
    err.mockRestore()
  })
})

describe('F-501: the unsubscribe function', () => {
  const link = (uid = 'uid12345', secret = SECRET) => `https://x.test/.netlify/functions/unsubscribe?u=${uid}&t=${signToken(uid, secret)}`
  test('GET with a valid link turns email reminders off and says so, without a login', async () => {
    const db = fakeDb()
    const res = await handle(req(link()), { db, secret: SECRET })
    expect(res.status).toBe(200)
    expect(await res.text()).toMatch(/You are unsubscribed[\s\S]*Settings/)
    expect(db.sets).toEqual([{ uid: 'uid12345', data: { reminders: { email: false } }, opts: { merge: true } }])
  })
  test('the mail app one-click POST does the same', async () => {
    const db = fakeDb()
    expect((await handle(req(link(), 'POST'), { db, secret: SECRET })).status).toBe(200)
    expect(db.sets).toHaveLength(1)
  })
  test('a link for another uid, a tampered one or a wrong secret changes nothing', async () => {
    const db = fakeDb()
    const forged = `https://x.test/f?u=uid99999&t=${signToken('uid12345', SECRET)}`
    expect((await handle(req(forged), { db, secret: SECRET })).status).toBe(400)
    expect((await handle(req(link('uid12345', 'wrong')), { db, secret: SECRET })).status).toBe(400)
    expect((await handle(req(link()), { db, secret: '' })).status).toBe(400)
    expect(db.sets).toEqual([])
  })
  test('an invalid link answers 400 without ever creating the database (no service account needed)', async () => {
    const db = vi.fn(() => { throw new Error('FIREBASE_SERVICE_ACCOUNT is not set') })
    for (const url of ['https://x.test/f?u=fakeuid&t=bad', 'https://x.test/f', `https://x.test/f?u=uid12345&t=${signToken('uid12345', 'other')}`]) {
      const res = await handle(req(url), { db, secret: SECRET })
      expect(res.status).toBe(400)
      expect(await res.text()).toMatch(/This link is not valid/)
    }
    expect(db).not.toHaveBeenCalled()
  })
  test('a valid link with no service account answers the friendly 500 page, not a crash', async () => {
    const db = () => { throw new Error('FIREBASE_SERVICE_ACCOUNT is not set') }
    const err = vi.spyOn(console, 'error').mockImplementation(() => {})
    const res = await handle(req(link()), { db, secret: SECRET })
    err.mockRestore()
    expect(res.status).toBe(500)
    expect(await res.text()).toMatch(/Something went wrong/)
  })
  test('a function that returns a database works for a valid link', async () => {
    const fake = fakeDb()
    expect((await handle(req(link()), { db: () => fake, secret: SECRET })).status).toBe(200)
    expect(fake.sets).toHaveLength(1)
  })
  test('a Firestore failure is reported, not hidden', async () => {
    const db = { collection: () => ({ doc: () => ({ set: async () => { throw new Error('down') } }) }) }
    const err = vi.spyOn(console, 'error').mockImplementation(() => {})
    expect((await handle(req(link()), { db, secret: SECRET })).status).toBe(500)
    err.mockRestore()
  })
})

describe('F-501: headers and plain-text part', () => {
  test('mail options carry List-Unsubscribe, the one-click post header and the text part', () => {
    const o = mailOptions({ from: 'a', to: 'b', subject: 's', html: '<p>x</p>', text: 'x', unsubscribeUrl: 'https://x.test/u' })
    expect(o.headers).toEqual({ 'List-Unsubscribe': '<https://x.test/u>', 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' })
    expect(o.text).toBe('x')
  })
  test('without a link there are no unsubscribe headers', () => { expect(mailOptions({ from: 'a', to: 'b', subject: 's', html: 'h' }).headers).toBeUndefined() })
  test('the email footer uses the link and has a text version', () => {
    const e = buildEmail({ bucket: 'evening', today: '2026-11-24', hour: 20, history: [], unsubscribeUrl: 'https://x.test/u?a=1&t=2' })
    expect(e.html).toContain('Unsubscribe with one click')
    expect(e.html).toContain('https://x.test/u?a=1&amp;t=2')
    expect(e.text).toContain('Unsubscribe with one click: https://x.test/u?a=1&t=2')
    expect(buildEmail({ bucket: 'evening', today: '2026-11-24', hour: 20, history: [] }).html).toContain('Turn off reminders in Settings')
  })
})

describe('F-502, F-506: reminder rules', () => {
  test('F-506: no "pick an idea below" when there are no ideas, and yes when there are', () => {
    const none = buildEmail({ bucket: 'evening', today: '2026-11-24', hour: 20, history: [] })
    expect(none.html).not.toMatch(/pick an idea below/)
    const some = buildEmail({ bucket: 'evening', today: '2026-11-24', hour: 20, history: [], ideas: [{ name: 'Curd', quantity: 1, unit: 'bowl', nutrition: { calories: 90, protein: 5 } }] })
    expect(some.html).toMatch(/pick an idea below/)
  })
})

const makeDb = (users) => ({
  collection: () => ({
    get: async () => ({ docs: Object.entries(users).map(([id, u]) => ({ id, data: () => u.doc })), size: Object.keys(users).length }),
    doc: (uid) => ({ get: async () => ({ data: () => users[uid].doc }), set: async () => {}, collection: (sub) => ({
      get: async () => ({ docs: (sub === 'intakeHistory' ? users[uid].history : []).map((d, i) => ({ id: String(i), data: () => d })) }),
      doc: () => ({ create: async () => {}, delete: async () => {} }),
    }) }),
  }),
})
describe('F-502: the morning reminder is skipped when something is already logged today', () => {
  const morning = new Date('2026-11-24T04:30:00Z') // 10:00 IST, day 2026-11-24
  const doc = { authInfo: { email: 'a@example.com' }, recommendedIntake: { calories: 2000 } }
  test('nothing yesterday, one entry today: no email', async () => {
    const db = makeDb({ user0001: { doc, history: [{ date: '2026-11-24', nutrition: { calories: 200 } }, { date: '2026-11-20', nutrition: { calories: 200 } }] } })
    const sent = []
    const r = await runReminders({ db, send: async (to) => void sent.push(to), now: morning })
    expect(sent).toEqual([]); expect(r.eligible).toBe(0)
  })
  test('nothing yesterday and nothing today: the email is sent', async () => {
    const db = makeDb({ user0001: { doc, history: [{ date: '2026-11-22', nutrition: { calories: 200 } }] } })
    const sent = []
    await runReminders({ db, send: async (to) => void sent.push(to), now: morning })
    expect(sent).toEqual(['a@example.com'])
  })
  test('the sender gets the text part and the unsubscribe link when REMINDER_SECRET is set', async () => {
    vi.stubEnv('REMINDER_SECRET', SECRET)
    const db = makeDb({ user0001: { doc, history: [{ date: '2026-11-22', nutrition: { calories: 200 } }] } })
    const calls = []
    await runReminders({ db, send: async (...a) => void calls.push(a), now: morning })
    vi.unstubAllEnvs()
    const [, , html, extra] = calls[0]
    expect(extra.text).toMatch(/Unsubscribe with one click/)
    expect(verifyToken('user0001', new URL(extra.unsubscribeUrl).searchParams.get('t'), SECRET)).toBe(true)
    expect(html).toContain('Unsubscribe with one click')
  })
})

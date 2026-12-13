import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'

vi.mock('../src/utils/firebaseConfig', () => ({ auth: { currentUser: null } }))
const { getDishSuggestionsFromGemini, isOffline, OFFLINE_MESSAGE } = await import('../src/utils/gemini.jsx')

const setOnline = (v) => Object.defineProperty(navigator, 'onLine', { value: v, configurable: true })
const ask = async () => {
  const p = getDishSuggestionsFromGemini('dal', 1, 'bowl', []).catch((e) => e)
  await vi.advanceTimersByTimeAsync(20000)
  return p
}

describe('F-500: offline lookup message', () => {
  beforeEach(() => { vi.useFakeTimers(); vi.spyOn(console, 'error').mockImplementation(() => {}) })
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); vi.restoreAllMocks(); setOnline(true) })

  test('says you look offline and that entries are saved, not that the AI is busy', async () => {
    setOnline(false)
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))
    const err = await ask()
    expect(err.message).toBe(OFFLINE_MESSAGE)
    expect(err.message).toMatch(/offline[\s\S]*saved on this phone/)
    expect(err.message).not.toMatch(/busy/)
  })
  test('a network TypeError while the browser claims to be online is also offline', async () => {
    setOnline(true)
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))
    expect((await ask()).message).toBe(OFFLINE_MESSAGE)
  })
  test('a real 503 or 429 keeps the busy wording', async () => {
    setOnline(true)
    for (const status of [503, 429]) {
      vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status, json: async () => ({ error: 'x' }) }))
      const err = await ask()
      expect(err.message).not.toBe(OFFLINE_MESSAGE)
      if (status === 503) expect(err.message).toMatch(/busy/)
    }
  })
  test('isOffline ignores HTTP errors', () => { setOnline(true); expect(isOffline(Object.assign(new Error('x'), { status: 503 }))).toBe(false) })
})

import { describe, it, expect, beforeEach, vi } from 'vitest'
import { checkVideos, knownVideos, videoUrl } from '../src/utils/videos.js'

describe('which exercises have a video', () => {
  beforeEach(() => { localStorage.clear(); vi.restoreAllMocks() })

  it('asks the bucket for each exercise and remembers the answer', async () => {
    const fetch = vi.fn(async (url) => ({ ok: url.endsWith('/lat-pull.mp4'), status: url.endsWith('/lat-pull.mp4') ? 200 : 404 }))
    vi.stubGlobal('fetch', fetch)
    const has = await checkVideos(['lat-pull', 'bent-row'])
    expect([...has]).toEqual(['lat-pull'])
    expect(fetch).toHaveBeenCalledWith(videoUrl('lat-pull'), expect.objectContaining({ method: 'HEAD' }))
    expect([...knownVideos()]).toEqual(['lat-pull'])
    // Within 6 hours it doesn't ask again.
    await checkVideos(['lat-pull', 'bent-row'])
    expect(fetch).toHaveBeenCalledTimes(2)
  })
  it('a new clip shows up once the 6 hours pass', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, status: 404 })))
    await checkVideos(['bent-row'], 0)
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, status: 200 })))
    expect([...(await checkVideos(['bent-row'], 7 * 60 * 60 * 1000))]).toEqual(['bent-row'])
  })
  it('offline or a network error: keeps what it knew', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, status: 200 })))
    await checkVideos(['squat'], 0)
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('offline') }))
    expect([...(await checkVideos(['squat'], 9 * 60 * 60 * 1000))]).toEqual(['squat'])
  })
})

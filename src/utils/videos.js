// Exercise videos: one short clip per exercise in the R2 bucket, named by exercise id (lat-pull.mp4).
// The app asks the bucket which of today's exercises have a clip, remembers the answer on this device,
// and saves today's clips on the phone so they play at the gym without signal.
export const VIDEO_BASE = import.meta.env.VITE_VIDEO_BASE || "https://pub-f616be8e9b3147ea8fd7502e3845f43b.r2.dev";
export const VIDEO_CACHE = "exercise-videos"; // the service worker's cache for clips (vite.config.js)
const KEY = "nutricheck-videos-seen"; // { [id]: { has: bool, at: ms } }
const RECHECK_MS = 6 * 60 * 60 * 1000; // ask the bucket again after 6 hours (a new clip shows up the same day)

export const videoUrl = (id) => `${VIDEO_BASE}/${id}.mp4`;

const read = () => { try { return JSON.parse(localStorage.getItem(KEY) || "{}") || {}; } catch { return {}; } };
const write = (v) => { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* storage full or blocked */ } };

/** The exercises we last saw a clip for. -> Set of ids */
export const knownVideos = () => new Set(Object.entries(read()).filter(([, v]) => v.has).map(([id]) => id));

/** Ask the bucket which of these exercises have a clip (answers older than 6 h only). Offline: what we knew. -> Set */
export async function checkVideos(ids, now = Date.now()) {
  const seen = read();
  const due = [...new Set(ids)].filter((id) => !seen[id] || now - seen[id].at > RECHECK_MS);
  if (due.length && (typeof navigator === "undefined" || navigator.onLine)) {
    await Promise.all(due.map(async (id) => {
      try {
        const res = await fetch(videoUrl(id), { method: "HEAD", cache: "no-store" });
        if (res.ok || res.status === 404) seen[id] = { has: res.ok, at: now };
      } catch { /* network trouble: keep the old answer */ }
    }));
    write(seen);
  }
  return new Set(ids.filter((id) => seen[id]?.has));
}

/** Whether a clip is saved on this phone. */
export async function isSavedOffline(id) {
  try { return Boolean(await (await caches.open(VIDEO_CACHE)).match(videoUrl(id))); } catch { return false; }
}

/** Save clips on this phone (on a good connection): fetched in full so they play offline. -> ids saved */
export async function saveForOffline(ids) {
  if (typeof caches === "undefined" || !navigator.onLine || navigator.connection?.saveData) return [];
  const cache = await caches.open(VIDEO_CACHE);
  const saved = [];
  for (const id of ids) {
    const url = videoUrl(id);
    try {
      if (await cache.match(url)) { saved.push(id); continue; }
      const res = await fetch(url, { mode: "cors" });
      if (res.ok) { await cache.put(url, res.clone()); saved.push(id); }
    } catch { /* try again next time */ }
  }
  return saved;
}

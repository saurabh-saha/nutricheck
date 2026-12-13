// Scroll position per history entry (F-721). The router gives every entry a `key`; we keep the last scrollY seen for each, so Back (a POP)
// puts the person where they left, and a new page (PUSH) starts at the top. Kept in sessionStorage so a reload keeps it too.
const STORE = "nutricheck-scroll-v2";
const MAX = 60; // entries kept

export function createScrollStore(storage = globalThis.sessionStorage) {
  let map = {};
  try { map = JSON.parse(storage.getItem(STORE) || "{}") || {}; } catch { map = {}; }
  const keys = () => Object.keys(map);
  return {
    get: (key) => (Number.isFinite(map[key]) ? map[key] : null),
    set(key, y) {
      map[key] = Math.max(0, Math.round(y));
      const k = keys();
      if (k.length > MAX) delete map[k[0]];
      try { storage.setItem(STORE, JSON.stringify(map)); } catch { /* private mode: it lasts until reload */ }
    },
  };
}

/** What a navigation should do with the scroll. -> "restore" | "top" | "keep". */
export function scrollAction({ type, prev, next }) {
  if (type === "POP") return "restore";
  if (next.hash) return "keep"; // an in-page anchor
  if (prev && prev.pathname === next.pathname) {
    if (type === "REPLACE" || prev.search === next.search) return "keep"; // ?day= / ?filter= changes, or the same link again: stay put
  }
  return "top";
}

/**
 * Scroll to y once the page is tall enough (its content may still be loading), checking for up to `wait` ms; keeps it there while the content settles,
 * and stops the moment the person scrolls themselves. Returns a cancel function. env: { win, doc } for tests.
 */
export function restoreScroll(y, { wait = 1500, step = 50, win = window, doc = document } = {}) {
  if (!(y > 0)) { win.scrollTo(0, 0); return () => {}; }
  const start = Date.now();
  let done = false, timer = 0;
  const room = () => doc.documentElement.scrollHeight - win.innerHeight;
  const stop = () => { done = true; clearTimeout(timer); ["wheel", "touchstart", "keydown", "mousedown"].forEach((e) => win.removeEventListener(e, stop)); };
  ["wheel", "touchstart", "keydown", "mousedown"].forEach((e) => win.addEventListener(e, stop, { passive: true }));
  const tick = () => {
    if (done) return;
    const late = Date.now() - start >= wait;
    if (room() >= y) { if (Math.abs(win.scrollY - y) > 2) win.scrollTo(0, y); }
    else if (late) { win.scrollTo(0, Math.max(0, room())); stop(); return; } // never got that tall: as far as it goes
    if (late) { stop(); return; }
    timer = setTimeout(tick, step);
  };
  tick();
  return stop;
}

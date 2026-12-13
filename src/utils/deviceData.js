// What NutriCheck keeps on a device, and what an explicit logout removes. Pure and storage-injected (no Firebase import)
// so tests can run it against fake storage. The full inventory is in docs/device-data.md: keep the two in step.

/** localStorage keys that survive logout: preferences and device-level attribution, nothing about a person's health or food. */
export const KEEP_LOCAL_KEYS = [
  "nutricheck-theme", // dark / light
  "nutricheck-country", // supplement country (a region choice, not personal data)
  "nutricheck-videos-seen", // which public exercise clips exist (no person data)
  "campaign", // first-touch ad campaign for analytics (utm tags only)
  "nutricheck-install-dismissed", // the person said no to the install card: not asked again
  "visits", // day-level return-visit counter for analytics
];

/** Entries written while signed out; they are copied to the account on the next login and then removed. Still here = not backed up. */
export const GUEST_DATA_KEYS = [
  "nutricheck-guest-entries",
  "nutricheck-guest-exercises",
  "nutricheck-guest-favorites",
];

/** Longest we wait for pending account writes at logout before warning the person. */
export const SYNC_TIMEOUT_MS = 6000;

const sizeOf = (raw) => {
  try {
    const v = JSON.parse(raw);
    if (Array.isArray(v)) return v.length;
    if (v && typeof v === "object") return Object.keys(v).length;
    return v ? 1 : 0;
  } catch { return 0; }
};

/** How many items sit in the guest keys (food, exercises, favourites) that no account has received yet. */
export function unsyncedGuestCount(storage = globalThis.localStorage) {
  let n = 0;
  for (const key of GUEST_DATA_KEYS) {
    try { n += sizeOf(storage.getItem(key)); } catch { /* storage blocked */ }
  }
  return n;
}

/** Remove every key of a Storage except those in `keep`. Returns the keys it removed. */
export function clearStorage(storage, keep = []) {
  const removed = [];
  try {
    for (const key of Object.keys(storage)) { // Object.keys works on real Storage and on the test fake
      if (keep.includes(key)) continue;
      storage.removeItem(key);
      removed.push(key);
    }
  } catch { /* storage blocked */ }
  return removed;
}

/** Wait for `pending` (a promise of the account's writes reaching the server) for at most `ms`. -> "synced" | "timeout" | "error" */
export async function waitForSync(pending, ms = SYNC_TIMEOUT_MS) {
  let timer;
  try {
    const out = await Promise.race([
      Promise.resolve(pending).then(() => "synced"),
      new Promise((resolve) => { timer = setTimeout(() => resolve("timeout"), ms); }),
    ]);
    return out;
  } catch { return "error"; } finally { clearTimeout(timer); }
}

/**
 * Is it safe to log out and wipe this device? `waitPending` is () => Promise (Firestore's waitForPendingWrites).
 * -> { ok, sync, guestItems }. ok is false when writes did not finish in time or guest data is still on the device.
 * Signed out (no account): nothing to wait for, so only the guest items count.
 */
export async function checkBeforeLogout({ waitPending, storage = globalThis.localStorage, ms = SYNC_TIMEOUT_MS } = {}) {
  const sync = waitPending ? await waitForSync(waitPending(), ms) : "synced";
  const guestItems = unsyncedGuestCount(storage);
  return { ok: sync === "synced" && guestItems === 0, sync, guestItems };
}

/** The sentence shown when logout would lose data. */
export function unsyncedMessage({ sync, guestItems }) {
  const parts = [];
  if (guestItems > 0) parts.push(`${guestItems} item${guestItems === 1 ? "" : "s"} saved on this device have not been backed up`);
  if (sync !== "synced") parts.push("your latest changes could not be confirmed as saved (are you offline?)");
  return `${parts.join(", and ")}. If you log out now they will be deleted from this device.`;
}

/** Delete the IndexedDB databases Firestore may have made for offline use (none today; this keeps it safe if persistence is ever turned on). */
export async function dropFirestoreDatabases(idb = globalThis.indexedDB) {
  try {
    const dbs = (await idb?.databases?.()) || [];
    await Promise.all(dbs.filter((d) => d.name?.startsWith("firestore/")).map((d) => new Promise((resolve) => {
      const req = idb.deleteDatabase(d.name);
      req.onsuccess = req.onerror = req.onblocked = () => resolve();
    })));
  } catch { /* not supported */ }
}

/**
 * Remove everything NutriCheck stored for the person on this device: all localStorage (except the keep list), all
 * sessionStorage, Firestore's offline databases. Never call this from a reload or token refresh: only an explicit logout.
 * The service worker caches are left alone: they hold the app itself and public exercise clips, nothing personal.
 */
export async function wipeDeviceData({ local = globalThis.localStorage, session = globalThis.sessionStorage, idb = globalThis.indexedDB } = {}) {
  const cleared = clearStorage(local, KEEP_LOCAL_KEYS);
  clearStorage(session);
  await dropFirestoreDatabases(idb);
  return cleared;
}

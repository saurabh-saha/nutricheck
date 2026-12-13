// Download everything NutriCheck holds about the person, or erase it. Pure: Firestore and storage are passed in, so tests use fakes.
//
//   fs      { get(path) -> data | null, list(path) -> [{ id, data }], remove(path) }   path = ["users", uid, "water", "2026-12-13"]
//   storage a Storage (localStorage)
// What lives under users/{uid}: the user document (profile, goals, favourites, reminder choice) and these subcollections.
import { KEEP_LOCAL_KEYS, clearStorage } from "./deviceData.js";

export const COLLECTIONS = ["intakeHistory", "exercises", "water", "meditation", "healthSupplements", "healthMeta"];
export const HEALTH_PEOPLE = "healthPeople"; // healthPeople/{id} and healthPeople/{id}/reports/{reportId}
export const RECENT_LOGIN_MS = 5 * 60 * 1000; // Firebase asks for a login this recent before deleting an account

const parse = (raw) => { try { return JSON.parse(raw); } catch { return raw; } };

/** Every key on this device that belongs to the person (everything except the keep list: theme, country, analytics tags). */
export function deviceSnapshot(storage = globalThis.localStorage) {
  const out = {};
  try {
    for (const key of Object.keys(storage)) if (!KEEP_LOCAL_KEYS.includes(key)) out[key] = parse(storage.getItem(key));
  } catch { /* storage blocked */ }
  return out;
}

/** -> { app, exportedAt, signedIn, device, account? }. Guests: the device only. Signed in: the account (and the device copy). */
export async function exportData({ fs, uid = null, storage = globalThis.localStorage, now = new Date() } = {}) {
  const data = { app: "NutriCheck", exportedAt: now.toISOString(), signedIn: Boolean(uid), device: deviceSnapshot(storage) };
  if (!uid) return data;
  const account = { profile: await fs.get(["users", uid]) };
  for (const name of COLLECTIONS) account[name] = await fs.list(["users", uid, name]);
  const people = await fs.list(["users", uid, HEALTH_PEOPLE]);
  account.healthPeople = [];
  for (const p of people) account.healthPeople.push({ ...p, reports: await fs.list(["users", uid, HEALTH_PEOPLE, p.id, "reports"]) });
  data.account = account;
  return data;
}

/** "nutricheck-2026-12-13.json" */
export const exportFileName = (now = new Date()) => `nutricheck-data-${now.toISOString().slice(0, 10)}.json`;

/** True when the last sign-in is recent enough for Firebase to allow deleting the account. */
export const loginIsRecent = (lastSignInTime, now = Date.now()) => {
  const t = Date.parse(lastSignInTime);
  return Number.isFinite(t) && now - t <= RECENT_LOGIN_MS;
};

/** Erase the account's documents (in this order, the user document last) and then this device's copy. -> { removed: number } */
export async function eraseData({ fs, uid = null, storage = globalThis.localStorage } = {}) {
  let removed = 0;
  if (uid) {
    const del = async (path) => { await fs.remove(path); removed += 1; };
    const people = await fs.list(["users", uid, HEALTH_PEOPLE]);
    for (const p of people) {
      for (const r of await fs.list(["users", uid, HEALTH_PEOPLE, p.id, "reports"])) await del(["users", uid, HEALTH_PEOPLE, p.id, "reports", r.id]);
      await del(["users", uid, HEALTH_PEOPLE, p.id]);
    }
    for (const name of COLLECTIONS) for (const d of await fs.list(["users", uid, name])) await del(["users", uid, name, d.id]);
    await del(["users", uid]);
  }
  clearStorage(storage, KEEP_LOCAL_KEYS);
  return { removed };
}

export const DELETE_MESSAGES = {
  recentLogin: "For your safety, log in again, then try deleting your account again. Nothing was deleted.",
  failed: "Couldn't delete everything. Please try again.",
};

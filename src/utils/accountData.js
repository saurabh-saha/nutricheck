// Download everything NutriCheck holds about the person, or erase it. Pure: Firestore and storage are passed in, so tests use fakes.
//
//   fs      { get(path) -> data | null, list(path) -> [{ id, data }], remove(path) }   path = ["users", uid, "water", "2026-12-13"]
//   storage a Storage (localStorage)
// What lives under users/{uid}: the user document (profile, goals, favourites, reminder choice) and these subcollections.
import { KEEP_LOCAL_KEYS, clearStorage } from "./deviceData.js";

export const COLLECTIONS = ["intakeHistory", "exercises", "water", "meditation", "healthSupplements", "healthMeta", "weight", "goalScores"];
// Written by the server (reminder emails) under users/{uid}. The browser may not be allowed to read or delete them, so they are
// handled best-effort: a refusal skips that collection and never stops the export or the erase.
export const SERVER_COLLECTIONS = ["reminderLog", "supplementReminderLog"];
export const HEALTH_PEOPLE = "healthPeople"; // healthPeople/{id} and healthPeople/{id}/reports/{reportId}
// The app writes only healthPeople/me/reports/{id}, never a healthPeople/me document, and Firestore does not list a parent that has
// no document of its own. So the owner is always visited, plus any other person the listing does find.
export const OWNER_ID = "me";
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

/** "me" first, then every other person document the listing returns. */
const personIds = async (fs, uid) => {
  const listed = await fs.list(["users", uid, HEALTH_PEOPLE]);
  return [OWNER_ID, ...listed.map((p) => p.id).filter((id) => id !== OWNER_ID)];
};

/** -> { app, exportedAt, signedIn, device, account? }. Guests: the device only. Signed in: the account (and the device copy). */
/** Estimated days an earlier version wrote are not part of an export (F-759b). */
const recordedOnly = (data) => {
  const dev = data.device?.["nutricheck-goal-scores"];
  if (dev && typeof dev === "object" && !Array.isArray(dev)) data.device["nutricheck-goal-scores"] = Object.fromEntries(Object.entries(dev).filter(([, v]) => !(v && v.backfilled === true)));
  if (Array.isArray(data.account?.goalScores)) data.account.goalScores = data.account.goalScores.filter((d) => !(d?.data && d.data.backfilled === true));
  return data;
};
export async function exportData({ fs, uid = null, storage = globalThis.localStorage, now = new Date() } = {}) {
  const data = { app: "NutriCheck", exportedAt: now.toISOString(), signedIn: Boolean(uid), device: deviceSnapshot(storage) };
  if (!uid) return recordedOnly(data);
  const account = { profile: await fs.get(["users", uid]) };
  for (const name of COLLECTIONS) account[name] = await fs.list(["users", uid, name]);
  for (const name of SERVER_COLLECTIONS) account[name] = await fs.list(["users", uid, name]).catch(() => []);
  account.healthPeople = [];
  for (const id of await personIds(fs, uid)) {
    account.healthPeople.push({ id, data: await fs.get(["users", uid, HEALTH_PEOPLE, id]), reports: await fs.list(["users", uid, HEALTH_PEOPLE, id, "reports"]) });
  }
  data.account = account;
  return recordedOnly(data);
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
    for (const id of await personIds(fs, uid)) {
      for (const r of await fs.list(["users", uid, HEALTH_PEOPLE, id, "reports"])) await del(["users", uid, HEALTH_PEOPLE, id, "reports", r.id]);
      if (await fs.get(["users", uid, HEALTH_PEOPLE, id])) await del(["users", uid, HEALTH_PEOPLE, id]); // the owner has no document of its own
    }
    for (const name of SERVER_COLLECTIONS) {
      try { for (const d of await fs.list(["users", uid, name])) await del(["users", uid, name, d.id]); } catch { /* not allowed from the browser: skipped */ }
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

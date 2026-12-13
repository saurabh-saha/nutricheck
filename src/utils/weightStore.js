// Weight check-ins on this device first, mirrored to Firestore users/{uid}/weight/{date} when signed in (F-726).
// The profile's current weight always follows the latest remaining check-in (syncProfile).
import { getFirestore, collection, getDocs, doc, setDoc, deleteDoc } from "firebase/firestore";
import { getAuth } from "firebase/auth";
import { shareInflight } from "./inflight.js";
import { safeSetItem } from "./safeStorage.js";
import { loadProfile, saveProfile } from "./profile.js";
import { normalizeLog, mergeLogs, backfillFromProfile, upsertCheckIn, removeCheckIn, moveCheckIn, latestCheckIn, dayKey, lockInfo, CheckInLockedError } from "./weightLog.js";

const db = getFirestore();
const auth = getAuth();
export const WEIGHT_KEY = "nutricheck-weight";

const readLocal = () => { try { return normalizeLog(JSON.parse(localStorage.getItem(WEIGHT_KEY) || "{}")); } catch { return {}; } };
export const WEIGHT_EVENT = "nutricheck-weight";
const writeLocal = (map, notify = false) => {
  try { safeSetItem(WEIGHT_KEY, JSON.stringify(map)); } catch { /* private mode */ }
  if (notify) { try { window.dispatchEvent(new Event(WEIGHT_EVENT)); } catch { /* no window */ } } // only real changes: readers refetch on it
};

async function getWeightLogRaw() {
  let map = readLocal();
  const user = auth.currentUser;
  if (user) {
    try {
      const snap = await getDocs(collection(db, "users", user.uid, "weight"));
      const remote = Object.fromEntries(snap.docs.map((d) => [d.id, d.data()]));
      const merged = mergeLogs(map, remote); // guest or offline check-ins go up to the account (newest write of a day wins)
      for (const [date, v] of Object.entries(merged)) if (!remote[date] || remote[date].createdAt !== v.createdAt) setDoc(doc(db, "users", user.uid, "weight", date), { date, ...v }).catch(() => {});
      map = merged;
    } catch (err) { console.error("Couldn't load weight check-ins from your account:", err); }
  }
  if (!Object.keys(map).length) {
    // An older profile that only knows its latest weight: that is the first check-in.
    const first = backfillFromProfile(await loadProfile().catch(() => null), dayKey(new Date()));
    if (Object.keys(first).length) { map = first; }
  }
  writeLocal(map);
  return map;
}
const uidKey = () => getAuth().currentUser?.uid ?? "guest";
export const getWeightLog = shareInflight(getWeightLogRaw, uidKey);

async function pushDay(date, entry) {
  const user = auth.currentUser;
  if (!user) return;
  try {
    if (entry) await setDoc(doc(db, "users", user.uid, "weight", date), { date, ...entry });
    else await deleteDoc(doc(db, "users", user.uid, "weight", date));
  } catch (err) { console.error("Couldn't save the weight check-in to your account:", err); }
}

/** The profile's weight and "last updated" follow the latest remaining check-in (nothing left: the profile is left as it is). */
async function syncProfile(map) {
  const last = latestCheckIn(map);
  if (!last) return;
  const p = await loadProfile().catch(() => null);
  if (!p || (Number(p.weight) === last.kg && p.weightUpdatedAt && dayKey(new Date(p.weightUpdatedAt)) === last.date)) return;
  await saveProfile({ ...p, weight: last.kg, weightUpdatedAt: new Date(`${last.date}T12:00:00`).toISOString() }).catch(() => {});
}

/** Can a check-in dated `date` be saved? A new one waits a week after the last (F-730); changing an existing entry is always allowed. -> lockInfo + allowed */
export async function checkInStatus(date = dayKey(new Date())) {
  const base = await getWeightLog();
  const info = lockInfo(base, dayKey(new Date()));
  return { ...info, allowed: !info.locked || Boolean(base[date]) };
}

/** Add or replace the check-in for a day. Returns the new log. Rejects with CheckInLockedError for a NEW entry inside the weekly lock (the data layer enforces it, no screen can skip it). */
export async function saveCheckIn(date, kg, { from = null } = {}) {
  const base = await getWeightLog();
  const info = lockInfo(base, dayKey(new Date()));
  if (info.locked && !base[date]) throw new CheckInLockedError(info);
  const next = from && from !== date ? moveCheckIn(base, from, date, kg) : upsertCheckIn(base, date, kg);
  writeLocal(next, true);
  if (from && from !== date) await pushDay(from, null);
  await pushDay(date, next[date]);
  await syncProfile(next);
  return next;
}

export async function deleteCheckIn(date) {
  const next = removeCheckIn(await getWeightLog(), date);
  writeLocal(next, true);
  await pushDay(date, null);
  await syncProfile(next);
  return next;
}

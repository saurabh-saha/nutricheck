// Meditation per day: { minutes, logs: [{ id, minutes, at }] } (see meditationMath).
// On this device first (works offline and for guests); when signed in it is also mirrored to Firestore
// users/{uid}/meditation/{date}. The daily goal is kept on the device and, when a profile exists, in it too.
import { getFirestore, collection, getDocs, doc, setDoc } from "firebase/firestore";
import { getAuth } from "firebase/auth";
import { normalizeDay, meditationGoalOf } from "./meditationMath";
import { loadProfile, saveProfile } from "./profile";
import { shareInflight } from "./inflight.js";
import { mergeLogDays } from "./mergeLogDays.js";
import { safeSetItem } from "./safeStorage.js";

const db = getFirestore();
const auth = getAuth();
const KEY = "nutricheck-meditation";
const MERGED_KEY = "nutricheck-meditation-merged"; // uid whose account this device's days were last merged into (cleared by logout)
const GOAL_KEY = "nutricheck-meditation-goal";

const readLocal = () => {
  try {
    const map = JSON.parse(localStorage.getItem(KEY) || "{}");
    if (!map || typeof map !== "object" || Array.isArray(map)) return {};
    return Object.fromEntries(Object.entries(map).map(([date, v]) => [date, normalizeDay(v)]));
  } catch {
    return {};
  }
};
const writeLocal = (map) => { try { safeSetItem(KEY, JSON.stringify(map)); } catch { /* private mode */ } };

/** This device's days merged with the account's by session id. Pure, for tests. */
export function mergeDays(local, remote, opts) {
  return mergeLogDays(local, remote, normalizeDay, opts).merged;
}

/** { "2026-12-02": { minutes, logs }, ... }. Never throws. */
async function getMeditationDaysRaw() {
  const local = readLocal();
  const user = auth.currentUser;
  if (!user) return local;
  try {
    const snap = await getDocs(collection(db, "users", user.uid, "meditation"));
    const remote = Object.fromEntries(snap.docs.map((d) => [d.id, normalizeDay(d.data())]));
    const first = localStorage.getItem(MERGED_KEY) !== user.uid;
    const { merged, changed } = mergeLogDays(local, remote, normalizeDay, { unionLocal: first });
    const mark = () => { try { safeSetItem(MERGED_KEY, user.uid); } catch { /* private mode */ } };
    Promise.all(changed.map((date) => setDoc(doc(db, "users", user.uid, "meditation", date), merged[date]))).then(mark).catch(() => {});
    if (!changed.length && first) mark();
    writeLocal(merged);
    return merged;
  } catch (err) {
    console.error("Couldn't load meditation from your account:", err);
    return local;
  }
}

/** Save one day. The device is always updated; the account is best effort. */
export async function saveMeditationDay(date, day) {
  const saved = normalizeDay(day);
  writeLocal({ ...readLocal(), [date]: saved });
  const user = auth.currentUser;
  if (user) {
    try { await setDoc(doc(db, "users", user.uid, "meditation", date), saved); }
    catch (err) { console.error("Couldn't save meditation to your account:", err); }
  }
  return saved;
}

/** The daily goal in minutes: the account's profile first, else this device. */
async function getMeditationGoalRaw() {
  let local = null;
  try { local = localStorage.getItem(GOAL_KEY); } catch { /* ignore */ }
  const profile = await loadProfile().catch(() => null);
  return meditationGoalOf(profile?.meditationGoal ?? local);
}

/** Save the goal on the device; also into the profile when there is one (so it follows the account). */
export async function saveMeditationGoal(minutes) {
  const goal = meditationGoalOf(minutes);
  try { safeSetItem(GOAL_KEY, String(goal)); } catch { /* private mode */ }
  try {
    const profile = await loadProfile();
    if (profile) await saveProfile({ ...profile, meditationGoal: goal });
  } catch (err) { console.error("Couldn't save the meditation goal to your account:", err); }
  return goal;
}

// Widgets on Home ask for these at the same moment: share one request (see inflight.js).
const uidKey = () => getAuth().currentUser?.uid ?? "guest";
export const getMeditationDays = shareInflight(getMeditationDaysRaw, uidKey);
export const getMeditationGoal = shareInflight(getMeditationGoalRaw, uidKey);

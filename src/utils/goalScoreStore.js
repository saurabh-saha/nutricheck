// The daily goal score history on this device first, mirrored to Firestore users/{uid}/goalScores/{date} when signed in (F-740), like the weight log.
// The device copy is authoritative: a Firestore failure (the production rules are not verified from this repo) is logged and never blocks anything.
import { getFirestore, collection, getDocs, doc, setDoc, deleteDoc } from "firebase/firestore";
import { getAuth } from "firebase/auth";
import { shareInflight } from "./inflight.js";
import { safeSetItem } from "./safeStorage.js";
import { normalizeScores, mergeScoreLogs, upsertSnapshot, sameSnapshot, dayKey } from "./goalScoreLog.js";

const db = getFirestore();
const auth = getAuth();
export const SCORES_KEY = "nutricheck-goal-scores";
export const SCORES_EVENT = "nutricheck-goal-scores";
export const PURGED_KEY = "goalScoresBackfillPurged"; // JSON list of what was purged of estimated days: "device" and account uids (F-759b)

const readLocal = () => { try { return normalizeScores(JSON.parse(localStorage.getItem(SCORES_KEY) || "{}")); } catch { return {}; } };
const writeLocal = (map) => {
  try { safeSetItem(SCORES_KEY, JSON.stringify(map)); } catch { /* private mode */ }
  try { window.dispatchEvent(new Event(SCORES_EVENT)); } catch { /* no window */ }
};

const purged = () => { try { const v = JSON.parse(localStorage.getItem(PURGED_KEY) || "[]"); return Array.isArray(v) ? v : []; } catch { return []; } };
const markPurged = (scope) => { try { safeSetItem(PURGED_KEY, JSON.stringify([...new Set([...purged(), scope])])); } catch { /* private mode */ } };

/** One-time clean-up of the estimated days an earlier version wrote (F-759b): only entries with backfilled === true are removed, never recorded ones. Idempotent. */
export function purgeLocalBackfill() {
  if (purged().includes("device")) return;
  try {
    const raw = JSON.parse(localStorage.getItem(SCORES_KEY) || "{}");
    const keep = Object.fromEntries(Object.entries(raw && typeof raw === "object" ? raw : {}).filter(([, v]) => !(v && v.backfilled === true)));
    if (Object.keys(keep).length !== Object.keys(raw || {}).length) safeSetItem(SCORES_KEY, JSON.stringify(keep));
    markPurged("device");
  } catch { /* unreadable copy: left for the next load */ }
}

async function getScoresRaw() {
  purgeLocalBackfill(); // device first
  let map = readLocal();
  const user = auth.currentUser;
  if (user) {
    try {
      const snap = await getDocs(collection(db, "users", user.uid, "goalScores"));
      let docs = snap.docs;
      if (!purged().includes(user.uid)) { // the account's cloud copies, best effort: a failure is not fatal and is retried on the next load
        const victims = docs.filter((d) => d.data()?.backfilled === true);
        const results = await Promise.allSettled(victims.map((d) => deleteDoc(doc(db, "users", user.uid, "goalScores", d.id))));
        if (results.every((r) => r.status === "fulfilled")) markPurged(user.uid); else console.error("Couldn't remove some old estimated goal scores from your account; will retry.");
        docs = docs.filter((d) => d.data()?.backfilled !== true);
      }
      const remote = Object.fromEntries(docs.map((d) => [d.id, d.data()]));
      const merged = mergeScoreLogs(map, remote); // guest days go up to the account; the newest updatedAt of a day wins
      for (const [date, v] of Object.entries(merged)) if (!remote[date] || remote[date].updatedAt !== v.updatedAt) setDoc(doc(db, "users", user.uid, "goalScores", date), v).catch((e) => console.error("Couldn't save a goal score to your account:", e));
      if (JSON.stringify(merged) !== JSON.stringify(map)) { map = merged; safeSetItem(SCORES_KEY, JSON.stringify(map)); }
    } catch (err) { console.error("Couldn't load goal scores from your account:", err); }
  }
  return map;
}
export const getGoalScores = shareInflight(getScoresRaw, () => getAuth().currentUser?.uid ?? "guest");

/** Save snapshots (one per day; the same day is overwritten, a future day is refused, an estimate never replaces a real one). Returns the map. */
export async function saveSnapshots(snaps) {
  let map = readLocal();
  const today = dayKey(new Date());
  const changed = [];
  for (const s of snaps) {
    if (sameSnapshot(map[s.date], s)) continue;
    const next = upsertSnapshot(map, s, today);
    if (next !== map) { map = next; changed.push(s.date); }
  }
  if (!changed.length) return map;
  writeLocal(map);
  const user = auth.currentUser;
  if (user) await Promise.all(changed.map((d) => setDoc(doc(db, "users", user.uid, "goalScores", d), map[d]).catch((e) => console.error("Couldn't save the goal score to your account:", e))));
  return map;
}

/** "Clear goal history": the device copy and the account's documents. */
export async function clearGoalScores() {
  const dates = Object.keys(readLocal());
  try { localStorage.removeItem(SCORES_KEY); } catch { /* private mode */ }
  try { window.dispatchEvent(new Event(SCORES_EVENT)); } catch { /* no window */ }
  const user = auth.currentUser;
  if (user) await Promise.all(dates.map((d) => deleteDoc(doc(db, "users", user.uid, "goalScores", d)).catch((e) => console.error("Couldn't clear a goal score in your account:", e))));
}

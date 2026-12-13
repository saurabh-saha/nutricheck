// Water drunk per day, kept as every drink with its time: { ml, logs: [{ id, ml, at }] } (see waterMath).
// On this device first (so it works offline and for guests); when signed in it is also mirrored to Firestore
// users/{uid}/water/{date} so it follows the person to other devices.
import { getFirestore, collection, getDocs, doc, setDoc } from "firebase/firestore";
import { getAuth } from "firebase/auth";
import { normalizeDay } from "./waterMath";
import { shareInflight } from "./inflight.js";
import { mergeLogDays } from "./mergeLogDays.js";
import { safeSetItem } from "./safeStorage.js";

const db = getFirestore();
const auth = getAuth();
const KEY = "nutricheck-water";
const MERGED_KEY = "nutricheck-water-merged"; // uid whose account this device's days were last merged into (cleared by logout with everything else)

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

/** { "2026-12-02": { ml, logs }, ... }: this device's days merged with the account's (drinks are merged by id). Never throws. */
async function getWaterDaysRaw() {
  const local = readLocal();
  const user = auth.currentUser;
  if (!user) return local;
  try {
    const snap = await getDocs(collection(db, "users", user.uid, "water"));
    const remote = Object.fromEntries(snap.docs.map((d) => [d.id, normalizeDay(d.data())]));
    // Guest or offline days go up to the account and are merged by drink id with any day the account already has.
    const first = localStorage.getItem(MERGED_KEY) !== user.uid;
    const { merged, changed } = mergeLogDays(local, remote, normalizeDay, { unionLocal: first });
    writeLocal(merged);
    // Only when every upload went through is the device marked as merged; until then the next load repeats the (idempotent) union.
    Promise.all(changed.map((date) => setDoc(doc(db, "users", user.uid, "water", date), merged[date])))
      .then(() => { try { safeSetItem(MERGED_KEY, user.uid); } catch { /* private mode */ } })
      .catch(() => {});
    if (!changed.length && first) { try { safeSetItem(MERGED_KEY, user.uid); } catch { /* private mode */ } }
    return merged;
  } catch (err) {
    console.error("Couldn't load water from your account:", err);
    return local;
  }
}

/** Save one day. The device is always updated; the account is best effort. Returns the saved day. */
export async function saveWaterDay(date, day) {
  const saved = normalizeDay(day);
  writeLocal({ ...readLocal(), [date]: saved });
  const user = auth.currentUser;
  if (user) {
    try { await setDoc(doc(db, "users", user.uid, "water", date), saved); }
    catch (err) { console.error("Couldn't save water to your account:", err); }
  }
  return saved;
}

// Widgets on Home ask for these at the same moment: share one request (see inflight.js).
const uidKey = () => getAuth().currentUser?.uid ?? "guest";
export const getWaterDays = shareInflight(getWaterDaysRaw, uidKey);

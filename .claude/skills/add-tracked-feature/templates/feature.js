// <Feature> per day, kept as { total, logs: [...] } (see <feature>Math). On this device first (offline, guests);
// when signed in it is also mirrored to Firestore users/{uid}/<feature>/{date}. Nothing here ever throws.
import { getFirestore, collection, getDocs, doc, setDoc } from "firebase/firestore";
import { getAuth } from "firebase/auth";
import { normalizeDay } from "./featureMath";

const db = getFirestore();
const auth = getAuth();
const KEY = "nutricheck-feature"; // rename: nutricheck-<feature>
const COLLECTION = "feature"; // rename: the <feature> subcollection name

const readLocal = () => {
  try {
    const map = JSON.parse(localStorage.getItem(KEY) || "{}");
    if (!map || typeof map !== "object" || Array.isArray(map)) return {};
    return Object.fromEntries(Object.entries(map).map(([date, v]) => [date, normalizeDay(v)]));
  } catch {
    return {};
  }
};
const writeLocal = (map) => { try { localStorage.setItem(KEY, JSON.stringify(map)); } catch { /* private mode */ } };

/** { "2026-12-02": day, ... }: this device's days merged with the account's (the account wins). */
export async function getDays() {
  const local = readLocal();
  const user = auth.currentUser;
  if (!user) return local;
  try {
    const snap = await getDocs(collection(db, "users", user.uid, COLLECTION));
    const remote = Object.fromEntries(snap.docs.map((d) => [d.id, normalizeDay(d.data())]));
    for (const [date, day] of Object.entries(local)) { // device-only days go up to the account
      if (!(date in remote) && day.total > 0) setDoc(doc(db, "users", user.uid, COLLECTION, date), day).catch(() => {});
    }
    const merged = { ...local, ...remote };
    writeLocal(merged);
    return merged;
  } catch (err) {
    console.error("Couldn't load from your account:", err);
    return local;
  }
}

/** Save one day. The device is always updated; the account is best effort. Returns the saved day. */
export async function saveDay(date, day) {
  const saved = normalizeDay(day);
  writeLocal({ ...readLocal(), [date]: saved });
  const user = auth.currentUser;
  if (user) {
    try { await setDoc(doc(db, "users", user.uid, COLLECTION, date), saved); }
    catch (err) { console.error("Couldn't save to your account:", err); }
  }
  return saved;
}

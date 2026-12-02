// Water drunk per day. Kept on this device first (so it works offline and for guests) and, when signed in,
// mirrored to Firestore users/{uid}/water/{date} so it follows the person to other devices.
import { getFirestore, collection, getDocs, doc, setDoc } from "firebase/firestore";
import { getAuth } from "firebase/auth";
import { addWater } from "./waterMath";

const db = getFirestore();
const auth = getAuth();
const KEY = "nutricheck-water";

const readLocal = () => {
  try {
    const map = JSON.parse(localStorage.getItem(KEY) || "{}");
    return map && typeof map === "object" && !Array.isArray(map) ? map : {};
  } catch {
    return {};
  }
};
const writeLocal = (map) => { try { localStorage.setItem(KEY, JSON.stringify(map)); } catch { /* private mode */ } };

/** { "2026-12-02": 1500, ... }: this device's days merged with the account's (the account wins). Never throws. */
export async function getWaterDays() {
  const local = readLocal();
  const user = auth.currentUser;
  if (!user) return local;
  try {
    const snap = await getDocs(collection(db, "users", user.uid, "water"));
    const remote = Object.fromEntries(snap.docs.map((d) => [d.id, Number(d.data().ml) || 0]));
    // Days only on this device (logged as a guest or offline) go up to the account.
    for (const [date, ml] of Object.entries(local)) {
      if (!(date in remote) && ml > 0) setDoc(doc(db, "users", user.uid, "water", date), { ml }).catch(() => {});
    }
    const merged = { ...local, ...remote };
    writeLocal(merged);
    return merged;
  } catch (err) {
    console.error("Couldn't load water from your account:", err);
    return local;
  }
}

/** Set one day's total (ml). Returns the saved total. The device is always updated; the account is best effort. */
export async function setWater(date, ml) {
  const total = addWater(ml, 0);
  writeLocal({ ...readLocal(), [date]: total });
  const user = auth.currentUser;
  if (user) {
    try { await setDoc(doc(db, "users", user.uid, "water", date), { ml: total }); }
    catch (err) { console.error("Couldn't save water to your account:", err); }
  }
  return total;
}

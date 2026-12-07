// The supplement log, in Firestore under the owner only: users/{uid}/healthSupplements/{id}. The ticks ("taken") live in the same document
// (a small map of dates), so deleting the supplement deletes its history. No analytics, nothing on the device.
import { collection, doc, getDocs, setDoc, deleteDoc } from "firebase/firestore";
import { db, auth } from "../firebaseConfig";
import { cleanSupplement, withTaken } from "./supplements.js";

const col = () => {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error("Sign in first.");
  return collection(db, "users", uid, "healthSupplements");
};

export async function listSupplements() {
  const snap = await getDocs(col());
  return snap.docs.map((d) => ({ id: d.id, ...cleanSupplement(d.data()) })).filter((s) => s.name).sort((a, b) => a.createdAt - b.createdAt);
}
export async function saveSupplement(raw, id = null) {
  const clean = cleanSupplement(raw);
  if (!clean) throw new Error("That supplement is not complete.");
  const sid = id || crypto.randomUUID();
  await setDoc(doc(col(), sid), clean);
  return { id: sid, ...clean };
}
export const deleteSupplement = (id) => deleteDoc(doc(col(), id));
export async function setTaken(supp, date, value) {
  const taken = withTaken(supp.taken, date, value);
  await setDoc(doc(col(), supp.id), { ...cleanSupplement({ ...supp, taken }) });
  return { ...supp, taken };
}
export async function deleteAllSupplements() {
  const snap = await getDocs(col());
  await Promise.all(snap.docs.map((d) => deleteDoc(d.ref)));
}

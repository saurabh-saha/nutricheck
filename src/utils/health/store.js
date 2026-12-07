// Health data in Firestore, owner only, signed in only. Nothing is written to the device and nothing here logs values.
//   users/{uid}/healthMeta/consent
//   users/{uid}/healthPeople/me                      { name, sex, createdAt }  (the account owner; the path keeps room for more people later)
//   users/{uid}/healthPeople/me/reports/{reportId}
import { collection, doc, getDoc, getDocs, setDoc, deleteDoc, writeBatch } from "firebase/firestore";
import { db, auth } from "../firebaseConfig";

export const CONSENT_VERSION = 1;
// Today a NutriCheck account is one person: the owner. Their reports stay under healthPeople/me (where earlier saves already are),
// so more people could be added later without moving any data. There is no person picker in the app.
export const OWNER_ID = "me";

const uid = () => {
  const u = auth.currentUser?.uid;
  if (!u) throw new Error("Sign in first.");
  return u;
};
const ownerRef = () => doc(db, "users", uid(), "healthPeople", OWNER_ID);
const reportsCol = () => collection(db, "users", uid(), "healthPeople", OWNER_ID, "reports");

export async function hasConsent() {
  const snap = await getDoc(doc(db, "users", uid(), "healthMeta", "consent"));
  return snap.exists() && snap.data().version >= CONSENT_VERSION;
}
export const giveConsent = () => setDoc(doc(db, "users", uid(), "healthMeta", "consent"), { version: CONSENT_VERSION, at: Date.now() });

/** The owner's small profile (sex, used for reference food targets). Created on first read. */
export async function getOwner() {
  const snap = await getDoc(ownerRef());
  if (snap.exists()) return { id: OWNER_ID, name: "Me", sex: null, ...snap.data() };
  const fresh = { name: "Me", sex: null, createdAt: Date.now() };
  await setDoc(ownerRef(), fresh);
  return { id: OWNER_ID, ...fresh };
}
export async function saveSex(sex) {
  const owner = await getOwner();
  const next = { name: owner.name, sex: sex === "female" || sex === "male" ? sex : null, createdAt: owner.createdAt || Date.now() };
  await setDoc(ownerRef(), next);
  return { id: OWNER_ID, ...next };
}

export async function listReports() {
  const snap = await getDocs(reportsCol());
  return snap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (b.date || "").localeCompare(a.date || ""));
}
export async function saveReport(report) {
  const id = report.id || crypto.randomUUID();
  const data = { date: report.date, lab: report.lab || null, markers: report.markers, createdAt: report.createdAt || Date.now() };
  await setDoc(doc(reportsCol(), id), data);
  return { id, ...data };
}
export const deleteReport = (id) => deleteDoc(doc(reportsCol(), id));

/** Everything health: every report, the owner's profile, and the consent record. */
export async function deleteAllHealthData() {
  const snap = await getDocs(reportsCol());
  for (let i = 0; i < snap.docs.length; i += 400) {
    const batch = writeBatch(db);
    snap.docs.slice(i, i + 400).forEach((d) => batch.delete(d.ref));
    await batch.commit();
  }
  // Anything left under healthPeople (a person saved by an earlier version) goes too.
  const people = await getDocs(collection(db, "users", uid(), "healthPeople"));
  for (const p of people.docs) {
    if (p.id === OWNER_ID) continue;
    const rs = await getDocs(collection(db, "users", uid(), "healthPeople", p.id, "reports"));
    await Promise.all(rs.docs.map((d) => deleteDoc(d.ref)));
    await deleteDoc(p.ref);
  }
  await deleteDoc(ownerRef());
  await deleteDoc(doc(db, "users", uid(), "healthMeta", "consent"));
}

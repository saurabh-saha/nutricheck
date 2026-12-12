// Health data in Firestore, owner only, signed in only. Nothing is written to the device and nothing here logs values.
//   users/{uid}/healthMeta/consent
//   users/{uid}/healthPeople/me                      (the account owner; the path keeps room for more people later)
//   users/{uid}/healthPeople/me/reports/{reportId}
import { withTimeout } from "../withTimeout.js";
import { collection, doc, getDoc, getDocs, setDoc, deleteDoc, writeBatch } from "firebase/firestore";
import { db, auth } from "../firebaseConfig";
import { deleteAllSupplements } from "./supplementStore.js";
import { cleanInterval } from "./reportCycle.js";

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
export const giveConsent = () => withTimeout(setDoc(doc(db, "users", uid(), "healthMeta", "consent"), { version: CONSENT_VERSION, at: Date.now() }));

export async function listReports() {
  const snap = await getDocs(reportsCol());
  return snap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (b.date || "").localeCompare(a.date || ""));
}
export async function saveReport(report) {
  const id = report.id || crypto.randomUUID();
  const data = { date: report.date, lab: report.lab || null, markers: report.markers, createdAt: report.createdAt || Date.now() };
  await withTimeout(setDoc(doc(reportsCol(), id), data));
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
  await deleteAllSupplements();
  await deleteDoc(ownerRef());
  await deleteDoc(doc(db, "users", uid(), "healthMeta", "consent"));
}

// Goals per lab marker (the "Goal" page of Health): one small document under healthMeta, owner only.
//   users/{uid}/healthMeta/goals  { goals: { [markerKey]: number }, tracked: string[], removed: string[], intervalMonths: 3 | 6 | 12 }
const goalsRef = () => doc(db, "users", uid(), "healthMeta", "goals");
export async function getGoals() {
  const snap = await getDoc(goalsRef());
  const d = snap.exists() ? snap.data() : {};
  return { goals: d.goals && typeof d.goals === "object" ? d.goals : {}, tracked: Array.isArray(d.tracked) ? d.tracked : [], removed: Array.isArray(d.removed) ? d.removed : [], intervalMonths: cleanInterval(d.intervalMonths) };
}
export const saveGoals = (g) => setDoc(goalsRef(), { goals: g.goals || {}, tracked: g.tracked || [], removed: g.removed || [], intervalMonths: cleanInterval(g.intervalMonths) });

// Health data in Firestore, owner only, signed in only. Nothing is written to the device and nothing here logs values.
//   users/{uid}/healthMeta/consent
//   users/{uid}/healthPeople/{personId}
//   users/{uid}/healthPeople/{personId}/reports/{reportId}
import { collection, doc, getDoc, getDocs, setDoc, deleteDoc, writeBatch } from "firebase/firestore";
import { db, auth } from "../firebaseConfig";

export const CONSENT_VERSION = 1;
export const DEFAULT_PERSON = { id: "me", name: "Me", sex: null };
const PERSON_KEY = "nutricheck-health-person"; // the id only: no name, no values

const uid = () => {
  const u = auth.currentUser?.uid;
  if (!u) throw new Error("Sign in first.");
  return u;
};
const peopleCol = () => collection(db, "users", uid(), "healthPeople");
const reportsCol = (pid) => collection(db, "users", uid(), "healthPeople", pid, "reports");

export const rememberPerson = (id) => { try { localStorage.setItem(PERSON_KEY, id); } catch { /* private mode */ } };
export const rememberedPerson = () => { try { return localStorage.getItem(PERSON_KEY); } catch { return null; } };

export async function hasConsent() {
  const snap = await getDoc(doc(db, "users", uid(), "healthMeta", "consent"));
  return snap.exists() && snap.data().version >= CONSENT_VERSION;
}
export const giveConsent = () => setDoc(doc(db, "users", uid(), "healthMeta", "consent"), { version: CONSENT_VERSION, at: Date.now() });

export async function listPeople() {
  const snap = await getDocs(peopleCol());
  const people = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  if (!people.some((p) => p.id === DEFAULT_PERSON.id)) {
    const { id, ...me } = { ...DEFAULT_PERSON, createdAt: Date.now() };
    await setDoc(doc(peopleCol(), id), me);
    people.unshift({ id, ...me });
  }
  return people.sort((a, b) => (a.id === "me" ? -1 : b.id === "me" ? 1 : (a.createdAt || 0) - (b.createdAt || 0)));
}
export async function savePerson(person) {
  const id = person.id || crypto.randomUUID();
  const data = { name: String(person.name || "").trim().slice(0, 30) || "Person", sex: person.sex === "female" || person.sex === "male" ? person.sex : null, createdAt: person.createdAt || Date.now() };
  await setDoc(doc(peopleCol(), id), data);
  return { id, ...data };
}

export async function listReports(personId) {
  const snap = await getDocs(reportsCol(personId));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (b.date || "").localeCompare(a.date || ""));
}
export async function saveReport(personId, report) {
  const id = report.id || crypto.randomUUID();
  const data = { date: report.date, lab: report.lab || null, markers: report.markers, createdAt: report.createdAt || Date.now() };
  await setDoc(doc(reportsCol(personId), id), data);
  return { id, ...data };
}
export const deleteReport = (personId, id) => deleteDoc(doc(reportsCol(personId), id));

/** Delete a person and their reports. "me" stays (a label) but loses its reports. */
export async function deletePerson(personId) {
  const snap = await getDocs(reportsCol(personId));
  for (let i = 0; i < snap.docs.length; i += 400) {
    const batch = writeBatch(db);
    snap.docs.slice(i, i + 400).forEach((d) => batch.delete(d.ref));
    await batch.commit();
  }
  if (personId !== DEFAULT_PERSON.id) await deleteDoc(doc(peopleCol(), personId));
}

/** Everything health: every person's reports, the people, and the consent record. */
export async function deleteAllHealthData() {
  const people = await getDocs(peopleCol());
  for (const p of people.docs) {
    await deletePerson(p.id);
    await deleteDoc(p.ref);
  }
  await deleteDoc(doc(db, "users", uid(), "healthMeta", "consent"));
  try { localStorage.removeItem(PERSON_KEY); } catch { /* ignore */ }
}

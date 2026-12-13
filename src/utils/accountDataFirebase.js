// The Firebase side of accountData.js: a Firestore adapter, the file download and the account deletion.
import { collection, doc, getDoc, getDocs, deleteDoc } from "firebase/firestore";
import { deleteUser } from "firebase/auth";
import { auth, db } from "./firebaseConfig";
import { exportData, exportFileName, eraseData, loginIsRecent, DELETE_MESSAGES } from "./accountData.js";

const fs = {
  get: async (path) => { const s = await getDoc(doc(db, ...path)); return s.exists() ? s.data() : null; },
  list: async (path) => (await getDocs(collection(db, ...path))).docs.map((d) => ({ id: d.id, data: d.data() })),
  remove: (path) => deleteDoc(doc(db, ...path)),
};

/** Builds the JSON and hands it to the browser as a file. */
export async function downloadMyData() {
  const data = await exportData({ fs, uid: auth.currentUser?.uid ?? null });
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
  const a = Object.assign(document.createElement("a"), { href: url, download: exportFileName() });
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Erases the data, then the sign-in itself. Throws Error(message) with a sentence for the person. Nothing is deleted if the login is too old. */
export async function deleteMyAccount() {
  const user = auth.currentUser;
  if (user && !loginIsRecent(user.metadata?.lastSignInTime)) throw new Error(DELETE_MESSAGES.recentLogin);
  try {
    await eraseData({ fs, uid: user?.uid ?? null });
    if (user) await deleteUser(user);
  } catch (err) {
    console.error("Delete account failed:", err?.code || err?.message);
    throw new Error(err?.code === "auth/requires-recent-login" ? DELETE_MESSAGES.recentLogin : DELETE_MESSAGES.failed);
  }
}

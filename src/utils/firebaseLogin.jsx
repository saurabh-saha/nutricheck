import { 
  GoogleAuthProvider, 
  signInWithPopup,
  signOut
} from "firebase/auth";
import { withTimeout } from "./withTimeout";
import { auth, db } from "./firebaseConfig";
import { doc, setDoc, getDoc, serverTimestamp, waitForPendingWrites } from "firebase/firestore";
import { checkBeforeLogout, wipeDeviceData } from "./deviceData";
import { track } from "./track";

const provider = new GoogleAuthProvider();
// Always force account chooser to appear
provider.setCustomParameters({
  prompt: "select_account"
});

let setWelcomeState = null;

export function registerWelcomeHandler(fn) {
  setWelcomeState = fn;
}

export async function loginWithGoogle() {
  try {
    const result = await signInWithPopup(auth, provider);
    const isNew = await createUserIfNew(result.user);
    track(isNew ? "sign_up" : "login", { method: "google" });

    // Trigger welcome modal if handler is set
    if (setWelcomeState) {
      setWelcomeState({
        show: true,
        name: result.user.displayName || result.user.email,
        isNew,
      });
    }
  } catch (error) {
    console.error("Google login error:", error);
  }
}

async function createUserIfNew(user) {
  const ref = doc(db, "users", user.uid);
  const snap = await getDoc(ref);
  const isNew = !snap.exists();
  if (isNew) {
    await setDoc(ref, { createdAt: serverTimestamp() });
  }
  // Keep contact info current (used for email reminders).
  await setDoc(ref, {
    authInfo: {
      uid: user.uid,
      email: user.email || null,
      displayName: user.displayName || null,
      photoURL: user.photoURL || null,
      lastLoginAt: user.metadata?.lastSignInTime || null,
    },
  }, { merge: true });
  return isNew;
}

export async function getReminderSettings() {
  if (!auth.currentUser) return null;
  const snap = await getDoc(doc(db, "users", auth.currentUser.uid));
  return { email: snap.exists() ? snap.data().reminders?.email !== false : true };
}

// Emails a test reminder to the logged-in user's own address.
export async function sendTestReminder() {
  const token = await auth.currentUser?.getIdToken();
  if (!token) throw new Error("Please log in first.");
  const res = await fetch("/.netlify/functions/test-reminder", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}

export async function setEmailReminders(enabled) {
  if (!auth.currentUser) return;
  await withTimeout(setDoc(doc(db, "users", auth.currentUser.uid), { reminders: { email: enabled } }, { merge: true }));
}

/**
 * Step 1 of logging out: wait (briefly) for this account's pending writes, then look for guest data no account has received.
 * -> { ok, sync, guestItems }. When ok is false the caller asks before going on: logout deletes this device's data.
 */
export function prepareLogout() {
  return checkBeforeLogout({ waitPending: auth.currentUser ? () => waitForPendingWrites(db) : null });
}

/**
 * Step 2: sign out, then clear everything NutriCheck stored for the person on this device (see docs/device-data.md).
 * This is the only place that wipes the device, and it only runs on an explicit logout: never on a reload or token refresh.
 * The caller reloads the app afterwards so no old state stays in memory.
 */
export async function logout() {
  await signOut(auth);
  await wipeDeviceData();
}

export async function saveProfileToFirestore(profileData, intake) {
  const user = auth.currentUser;
  if (!user) return;

  const userInfo = {
    uid: user.uid,
    email: user.email || null,
    emailVerified: user.emailVerified || false,
    displayName: user.displayName || null,
    photoURL: user.photoURL || null,
    phoneNumber: user.phoneNumber || user.providerData?.[0]?.phoneNumber || null,
    lastLoginAt: user.metadata?.lastSignInTime || null,
  };


  await setDoc(
    doc(db, "users", auth.currentUser.uid),
    {
      profile: profileData,
      ...(intake !== undefined ? { recommendedIntake: intake } : {}),
      authInfo: userInfo,
      updatedAt: serverTimestamp()
    },
    { merge: true }
  );
}

export async function loadProfileFromFirestore() {
  if (!auth.currentUser) return null;

  const snap = await getDoc(doc(db, "users", auth.currentUser.uid));
  return snap.exists() ? snap.data() : null;
}



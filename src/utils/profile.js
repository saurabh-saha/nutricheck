// The user's body details and goals: Firestore when signed in, this device otherwise.
import { auth } from "./firebaseConfig";
import { saveProfileToFirestore, loadProfileFromFirestore } from "./firebaseLogin";
import { shareInflight } from "./inflight.js";
import { safeSetItem } from "./safeStorage.js";

const KEY = "userProfile";

const fromDevice = () => {
  try { return JSON.parse(localStorage.getItem(KEY) || "null"); } catch { return null; }
};

async function loadProfileRaw() {
  if (auth.currentUser) {
    const data = await loadProfileFromFirestore().catch(() => null);
    if (data?.profile) {
      safeSetItem(KEY, JSON.stringify(data.profile));
      return data.profile;
    }
  }
  return fromDevice();
}

export async function saveProfile(profile, intake) {
  safeSetItem(KEY, JSON.stringify(profile));
  if (auth.currentUser) await saveProfileToFirestore(profile, intake);
}

// Widgets on Home ask for these at the same moment: share one request (see inflight.js).
const uidKey = () => auth.currentUser?.uid ?? "guest";
export const loadProfile = shareInflight(loadProfileRaw, uidKey);

// First-run welcome: who should see it, and what we remember about it. Pure (storage and the account's profile are passed in).
import { ROUTES } from "../routes.js";
import { suggestWater, GLASS_ML } from "./waterMath.js";
import { DEFAULT_MEDITATION_GOAL } from "./meditationMath.js";

export const ONBOARDING_DONE_KEY = "nutricheck-onboarding-done";
export const PROFILE_KEY = "userProfile";
export const OPEN_ONBOARDING_EVENT = "nutricheck:open-onboarding";

// The flag's value: "done" (finished; "1" is the old spelling), "skipped" (skipped as a guest), "skipped:<uid>" (skipped while signed in).
const SKIPPED = "skipped";

/** Pages that never show the welcome. */
export const NO_WELCOME_PATHS = [ROUTES.terms, ROUTES.admin, ROUTES.adminVideos];

export function readProfile(storage = globalThis.localStorage) {
  try { return JSON.parse(storage.getItem(PROFILE_KEY) || "null"); } catch { return null; }
}

export function markOnboarding(kind, uid, storage = globalThis.localStorage) {
  const value = kind === "done" ? "done" : uid ? `${SKIPPED}:${uid}` : SKIPPED;
  try { storage.setItem(ONBOARDING_DONE_KEY, value); } catch { /* private mode */ }
}

/**
 * What the first-run gate should do.
 *   flag       the stored flag value (or null)
 *   localProfile  the profile on this device (or null)
 *   uid        the signed-in account (or null for a guest)
 *   remote     the account's saved document: null = loaded but no profile yet, undefined = could not load (offline), or { profile }
 * -> { show, adopt, upload }: show the welcome; copy the account's profile to the device (adopt); copy the device's profile up to a
 *    brand-new account (upload). An account that already has a profile never sees the welcome.
 */
export function decideFirstRun({ flag = null, localProfile = null, uid = null, remote }) {
  const remoteProfile = remote?.profile || null;
  // replaced: the device had its own goals and the account's were kept instead: the person is told (see GOALS_KEPT_NOTICE).
  if (uid && remoteProfile) return { show: false, adopt: remoteProfile, upload: null, replaced: goalsAreSet(localProfile) && JSON.stringify(localProfile) !== JSON.stringify(remoteProfile) };
  if (uid && remote === undefined) return { show: false, adopt: null, upload: null }; // can't tell: never risk overwriting a real profile
  if (localProfile) return { show: false, adopt: null, upload: uid ? localProfile : null }; // set up as a guest, then signed in to a new account
  if (flag === "done" || flag === "1") return { show: false, adopt: null, upload: null };
  if (flag === `${SKIPPED}:${uid}` && uid) return { show: false, adopt: null, upload: null };
  if (flag === SKIPPED && !uid) return { show: false, adopt: null, upload: null };
  // No flag, or a guest skip followed by a login with a new account: show it once for this account.
  return { show: true, adopt: null, upload: null };
}

/** Shown once when signing in replaced goals set on this device with the account's. */
export const GOALS_KEPT_NOTICE = { title: "Your account's goals were kept", description: "This account already had goals, so we kept them. The goals set on this device were not used. You can change them any time in Goals." };

/** True while no goals were ever set on this device or account: Home then shows a nudge instead of default numbers. */
export const goalsAreSet = (profile) => Boolean(profile && Number(profile.age) > 0 && Number(profile.weight) > 0);

/** Ask the gate to open the welcome (the "Set your goals" nudge on Home). */
export const requestOnboarding = () => window.dispatchEvent(new Event(OPEN_ONBOARDING_EVENT));

/** The other targets set from the onboarding answers: water follows the weight, mind starts at the default. */
export function otherTargets(weightKg) {
  const ml = suggestWater(weightKg);
  return { waterMl: ml, glasses: Math.round(ml / GLASS_ML), mindMin: DEFAULT_MEDITATION_GOAL };
}

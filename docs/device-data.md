# Data NutriCheck keeps on a device

Code: `src/utils/deviceData.js` (the lists and the cleanup), `logout()` / `prepareLogout()` in `src/utils/firebaseLogin.jsx`, the confirm dialog in `src/components/ProfileMenu.jsx`. Tests: `tests/deviceData.test.js`. Keep this file in step with the code when a feature adds a key.

## Logout

1. `prepareLogout()` waits up to 6 s for the account's pending Firestore writes (`waitForPendingWrites`) and checks the guest keys below.
2. Everything saved and no guest data left: logout goes straight on.
3. Writes unconfirmed (offline, slow) or guest data still on the device: a dialog says what would be lost; **Log out anyway** or **Stay logged in**. No dialog otherwise.
4. `logout()` signs out, then `wipeDeviceData()` clears the device, then the app reloads on a signed-out Home (so nothing stays in memory). The next person sees the first-run welcome.

The wipe runs **only** from an explicit logout. A reload, a token refresh or a sign-in on another tab never clears anything (a test checks that `wipeDeviceData` is called from `logout()` alone and `logout()` from the account menu alone).

## localStorage

| Key | What | On logout |
|---|---|---|
| `userProfile` | body details, goals, water/mind goal, gym plan | cleared |
| `recommendedIntake` | daily calorie and macro targets | cleared |
| `nutricheck-onboarding-done` | first-run welcome: `done`, `skipped`, `skipped:<uid>` (old `1` = done) | cleared |
| `nutricheck-guest-entries`, `-guest-exercises`, `-guest-favorites` | food, exercises, favourites logged while signed out (copied to the account on login) | cleared; **warn first** if not empty |
| `nutricheck-weight` | weight check-ins, one per day (mirrored to the account at users/{uid}/weight/{date}) | cleared |
| `nutricheck-goal-scores` | the daily goal score history, one snapshot per day (mirrored to users/{uid}/goalScores/{date}), F-740 | cleared |
| `nutricheck-goal-scores-backfilled` | "1" once the previous 13 days were estimated | cleared |
| `nutricheck-water`, `nutricheck-meditation`, `nutricheck-meditation-goal` | per-day water and meditation, and the mind goal (mirrored to the account) | cleared |
| `nutricheck-goal-tracker-seen` | which Home goal cards were seen or snoozed, and until when (small map, max 40 goals). Includes the Supplements goal (`supplements`) and the daily due-today nudge (`supp-due-<date>`, a new id each day, so old ones age out of the 40) | cleared |
| `nutricheck-custom-exercises` | the person's own exercises | cleared |
| `nutricheck-supplement-ticks` | supplement doses ticked but not yet saved to the account (supplement id, date, time of day only), so today's tick works offline; removed once the save is confirmed | cleared |
| `mealIdeas`, `missFixes` | cached AI suggestions | cleared |
| `weightNudgeSnoozedAt`, `nutricheck-vitamins-open`, `firstFoodTracked` | UI and analytics flags of this person | cleared |
| anything else in localStorage | e.g. a key from a future feature | cleared (the wipe is "everything except the keep list") |
| `nutricheck-theme` | dark / light | **kept** (a device preference) |
| `nutricheck-country` | country used for supplement links | **kept** (a region choice) |
| `nutricheck-videos-seen` | which public exercise clips exist | **kept** (no person data) |
| `campaign`, `visits` | first-touch campaign tags and visit days for analytics | **kept** (device-level, no health or food data) |

## sessionStorage

All cleared: `nutricheck-landing-sent`, `nutricheck-health-filter`, `nutricheck-week-metric`, scroll positions. (They end with the tab anyway.)

## IndexedDB

| Database | What | On logout |
|---|---|---|
| `firebaseLocalStorageDb` (Firebase Auth) | the signed-in user | removed by `signOut()` |
| `firestore/...` | Firestore's offline cache. **Not enabled today** (memory cache only, so pending writes die with the tab); the wipe deletes any such database in case persistence is ever turned on | deleted |
| `firebase-installations-database`, `firebase-heartbeat-database` | Firebase SDK bookkeeping (no health or food data) | left |

## Cache storage / service worker

The service worker (`vite-plugin-pwa`) caches the app files and the public exercise clips (`exercise-videos`). None of it is personal, so logout leaves it, and the installed app keeps working offline for the next person.

## Not covered

- Cookies and storage of Google sign-in and Google Analytics belong to Google; logout does not clear them.
- A local-only water or meditation day that was never uploaded (guest data of those two features is not in the warning count; they upload on the next load while signed in).

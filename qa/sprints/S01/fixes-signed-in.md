# S01 signed-in run: fixes (F-100..F-105)

Branch: `claude/fix-s01-signed-in-failures` (off 537bd90). Numbers follow the run file `qa/runs/2026-12-13-signed-in.md`.

| F | Scenario | Status | Commit | Files | Test added | How re-checked |
|---|---|---|---|---|---|---|
| F-100 | TC-SET-003 reminder switch | fixed | e94af11 | src/utils/withTimeout.js, src/utils/firebaseLogin.jsx | tests/withTimeout.test.js | Unit test only (offline Firestore never rejects; the write now fails after 10 s, so the existing rollback + "Couldn't save that setting" runs). Not re-checked live. |
| F-101 | TC-ADM-005 test reminder 500 | config, not code | none | none | none | Read test-reminder.mjs and services.mjs: the 500 "Email login failed" is the hint for any error mentioning GMAIL; makeSender throws "GMAIL_USER / GMAIL_PASS are not set" when they are missing. Code is correct. |
| F-102 | TC-HLTH-003 consent | fixed | e94af11 | src/utils/health/store.js (giveConsent, saveReport use withTimeout) | tests/withTimeout.test.js | Unit test only. After 10 s the existing toast "Couldn't save your choice" shows and the button returns to "I understand, continue". Not re-checked live. |
| F-103 | TC-HLTH-004 one-line paste | fixed | 7564ad7 | src/utils/health/paste.js | tests/health/paste.test.js | Unit test with the exact scenario line: two markers, own values, ranges, units. |
| F-104 | TC-PER-019 HbA1c | fixed | 7564ad7 | src/utils/health/paste.js | tests/health/paste.test.js | Unit test: HbA1c 5.9 %, 4-5.6, high; Vitamin B12 450 pg/mL also kept. |
| F-105 | TC-HLTH-009 manual value | fixed | 7564ad7 | src/components/health/ReportReview.jsx | none (component has no test harness for this; logic is a one-line check) | Code review only. Not re-checked live. |

## Notes
- Live check was not done: nothing was listening on port 5176 and signing in is the CTO's step. `npm test -- --run`: 1138 pass. `npm run lint`: 9 problems, same as the base.
- Behaviour users will notice: (1) a value that is not a number or is negative now blocks Save with a red message on the row ("The value must be a number, zero or more") instead of turning into 0 or saving; a new row starts empty instead of 0. (2) A write that cannot reach Firestore for 10 s now shows the error instead of waiting forever. The write may still be queued by Firestore and apply later when the device is back online. (3) Lab lines are split at a closing range or ";" when several results share a line.
- Limitation: a hand-typed lab line with a digit right after a name and no separator, like "Ferritin12 ng/mL", is no longer read (a separator or space is now required).

## CTO must check on the QA site (F-101)
Netlify environment variables of the QA site: `GMAIL_USER` and `GMAIL_PASS` (a Gmail app password; spaces are removed by the code), and `ADMIN_EMAILS` (or GMAIL_USER equal to the admin email). Also `FIREBASE_SERVICE_ACCOUNT` if the error text changes. Redeploy after setting them.

## Blocked round 2 (F-300..F-305), same branch
| F | Scenario | Status | Commit | Files | Tests added | How re-checked |
|---|---|---|---|---|---|---|
| F-300 | TC-HYD-012 / TC-PER-014 water | fixed | 42c3471 | src/utils/mergeLogDays.js (new), src/utils/water.js | tests/mergeLogDays.test.js | Unit tests: 500 + 750 = 1250 ml, both drinks listed; second run never doubles. Not live. |
| F-301 | TC-MIND-008 meditation | fixed | 42c3471 | src/utils/meditation.js | tests/mergeLogDays.test.js | Unit test: 10 + 7 = 17 min. Not live. |
| F-302 | TC-PER-014/015 goals | fixed (notice added; account still wins) | eef5d17 | src/utils/firstRun.js, src/components/FirstRunGate.jsx | tests/firstRun.test.js | Unit test on decideFirstRun (replaced flag). Toast not seen live. |
| F-303 | TC-HLTH-006 five reads | app bug, fixed | 348ac39 | netlify/functions/health-parse.mjs, netlify/lib/guard.mjs (forget) | tests/health/parse.test.js | Unit test: 6th paste 429, same id again still 429; a retry of a read paste stays free. |
| F-304 | TC-SCI-037 "<0.5" | fixed | 348ac39 | netlify/lib/healthParse.mjs, src/utils/health/paste.js (prompt rules) | tests/health/parse.test.js | Unit test with a scripted model: the "<0.5" value is moved to skipped and counted; a value also printed plainly is kept. |
| F-305 | TC-SCI-037 "Absent" | fixed | 348ac39 | same | tests/health/parse.test.js, paste.test.js | Unit test: skipped list returned and counted in dropped (never 0); the copy-paste reader warns for each skipped item. |

Notes
- Water/meditation: a device is marked merged per account (keys nutricheck-water-merged, nutricheck-meditation-merged; wiped at logout) only after every upload succeeded. Until then each load re-unions by id (safe to repeat). After it, the account is the truth, so a drink deleted on another device is not resurrected by a stale copy. Foods, exercises and favourites already copy by entry id (setDoc), so they do not have this problem.
- F-303: the old code remembered a paste id before checking the limit, so the refusal made the retry free. Now a refused id is forgotten. Not a scenario error.
- F-304/F-305 depend on the model following the new "skipped" rule; the server also catches a value that appears only as "<x"/">x" in the text. A model that silently omits a qualitative line without listing it still cannot be seen (the server has no list of input lines). The on-device reader already reports unreadable lines.
- Not checked live: needs the QA admin signed in on a fresh guest device and health-parse on the QA site. Users will notice: a toast when the account's goals replace the device's; the "N lines could not be used" note in the AI read for qualitative results and limits; guest water/meditation now adds to the account's.
- Tests 1153 pass; lint 9 problems (same as base).

## Run 2 recheck fixes (F-400..F-433)
Source: `qa/runs/2026-12-13-run2-recheck.md`. All checked by unit tests and `npx vite build`; none seen in a browser. Tests 1184 pass, lint 9 problems (same as base).

| F | Scenario | Status | Commit | Files | Tests | User-visible change |
|---|---|---|---|---|---|---|
| F-400, F-431 | TC-NUT-058, TC-INP-009 | fixed | b7821f5 | src/utils/units.js | tests/fuzzy.test.js | "2x roti", "1.5L milk" (=1500 ml), "4 oz paneer" (=113.4 g), "8 fl oz milk" (=236.56 ml), "1/2 bowl dal", "1,5 bowl dal" read right |
| F-430 | TC-INP-001 | fixed | b7821f5 | units.js, DishInput.jsx | fuzzy.test.js | Zero, negative or absurd amounts show "That amount looks wrong. Use a to b." and nothing is searched. Bounds: g/ml 1 to 5000; bowl/plate/cup 0.1 to 50; pieces and bare counts 0.1 to 100 |
| F-414 | TC-SCI-055 | fixed | b7821f5 | units.js | fuzzy.test.js | "2 dhokla pieces" = 2 piece of dhokla; also pcs, nos, slices ("3 slices of bread") |
| F-432, F-433 | TC-INP-010/012 | fixed (corrected, see note) | 1c75a8a | FoodEditSheet.jsx, ExerciseHistory.jsx, ReportReview.jsx, nutritionTracker.js, exerciseTracker.js, Workout.jsx | tests/noFutureDates.test.js | Date fields have max=today with a message, and the save refuses a later day. CORRECTION: the Body day chip up to 28 days ahead is a feature (planned-workout preview) and is restored (ahead={28}); a future day is read-only with the note "Planned for <date>; you can log it on the day". Only writes dated after today are refused (tests/futureDays.test.jsx) |
| F-416 | TC-PERF-011 | fixed | 1681750 | src/utils/safeStorage.js (new), 18 files switched from localStorage.setItem to safeSetItem | tests/safeStorage.test.js | A toast "Your device storage is full / This was not saved" on a quota error (at most every 3 s). Nothing already saved is touched; the error is re-thrown so existing handling is unchanged. The screen still shows the glass the person just added until reload: only the message is new |
| F-404 | TC-PROF-012 | fixed | 43ffa13 | utils/goals.js (planKeepingGoal), hooks/useGoals.js, components/GoalParts.jsx | tests/goals.test.js | Passing the goal weight keeps the goal, sets maintenance calories (no surplus) and shows "You reached your goal weight... Switch to maintain?" with a button. A goal weight the person moves themselves is a new goal as before |
| F-402 | TC-BODY-034 | partly fixed, needs decision | bec30f9 | utils/adaptToday.js | tests/adaptToday.test.js | Today's list never shrinks below the sets already logged today (that caused "Done 4/1"). By design a session yesterday still reduces today's remaining chest sets ("you did N already"); the scenario says it should not: decide |
| F-403 | TC-BODY-037 | fixed | bac2d53 | AddExerciseDialog.jsx, utils/exercises.js | tests/cardioSearch.test.js | Searching finds walking, running, cycling, swimming, rowing, skipping, stairs, elliptical with no AI (browsing the list is still gym only). Timed cardio has an optional distance (km) that is shown and kept; calories still come from minutes using the existing MET values |
| F-406, F-423 | TC-PER-022, TC-A11Y-005 | fixed | 3b059fc | ProfileMenu.jsx | none (no component test setup for it) | Escape closes the menu and returns focus; Logout and Login with Google are real buttons |
| F-422 | TC-A11Y-004 | fixed | same | Settings.jsx | none | Dark-mode switch is named "Dark mode" |
| F-424 | TC-A11Y-006 | fixed | same | Onboarding.jsx | none | Field errors are role="alert" and linked with aria-describedby |
| F-405 | TC-AUTH-009 | fixed | same | Profile.jsx, ProfileNutrition.jsx | none | Guest banner on /profile and /nutrition/goals |
| F-421 | TC-A11Y-002 | fixed | same | DayBars.jsx | none | Dark-mode chart labels use gray-400 (about 6:1 on the card) |
| F-419 | TC-DATA-009 | fixed | 02b461c | GymPlanner.jsx | none (one line) | A plan's start date is the local day |
| F-415 | TC-SCI-062 | not done | none | utils/entryScale.js | none | Rescale works from the already rounded label each time, so a drift needs the original amounts stored on the entry (a data change). Not a one-line fix |

### Needs a decision (not done, as instructed)
F-427 account delete and data export; F-409/F-410 install prompt and iPhone install guidance; F-429 security headers; F-412 reminder time zones; F-428 Terms analytics wording; F-411 calorie-food page meta lengths; F-413 MET table; F-425 44 px touch targets; F-426 default theme; F-407 copy yesterday; F-401 gym block restart; F-420 reload-on-update guard; F-417 Safari warning copy; F-418 two tabs; F-408. Also F-402 (above).

F-451 (WeekChart.jsx day letters, dark mode): fixed, text-gray-400 in dark mode like DayBars.jsx (F-421).

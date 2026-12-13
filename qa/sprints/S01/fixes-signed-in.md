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

**CTO must set on the QA site (F-501): `REMINDER_SECRET`**, a long random string (for example 32+ random characters). It signs the one-click unsubscribe links. Without it the reminder email goes out with no unsubscribe link or headers (and the server logs "REMINDER_SECRET is not set"); a guessable link is never sent. Optional: `URL` (Netlify sets it) is used as the link's host. Do not change the secret later without knowing that old emails' links stop working.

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

F-451 (WeekChart.jsx day letters, dark mode): fixed in 3881d34, text-gray-400 in dark mode like DayBars.jsx (F-421).

## Decisions batch
The CTO's calls on the "decide" list. Tests 1207 pass, lint 9 problems (same as base), `npx vite build` succeeds.

| F | Item | Status | Commit | Files | Tests | User-visible change |
|---|---|---|---|---|---|---|
| F-427 | Download my data, delete my account and data | built | b444ea6 | src/utils/accountData.js, accountDataFirebase.js (new), pages/Settings.jsx | tests/accountData.test.js (fake Firestore + storage) | Settings has a "Your data" section. Download gives one JSON file (profile, goals, foods, exercises, water, meditation, supplements, health reports, favourites; guests: the device copy). Delete asks first, erases the account's documents (user document last), then the Firebase login, then this device. If the last login is older than 5 minutes nothing is deleted and the person is told to log in again |
| F-409, F-410 | Install app | built | b771807 | utils/install.js, hooks/useInstall.js, components/InstallCard.jsx, Home.jsx, Settings.jsx, main.jsx, deviceData.js | tests/install.test.js | "Install app" button in Settings; a dismissible card on Home from the second visit day (never again once dismissed; the dismissal survives logout); iPhone Safari gets "tap Share, then Add to Home Screen"; nothing when installed |
| F-429 | Security headers | built | 587cac1 | netlify.toml | tests/headers.test.js | none visible. nosniff, X-Frame-Options DENY, Referrer-Policy strict-origin-when-cross-origin, Permissions-Policy camera/microphone/geolocation off; CSP only as Report-Only |
| F-428 | Terms: Analytics and AI | built, NEEDS CTO/LEGAL READ | 40eb8d6 | pages/Terms.jsx | none | New section written from the code: Firebase Analytics events (pages, counts such as ml / minutes / exercise and category, signed-in flag, campaign link, and the food in a search link), Gemini for food text/photos, lab text read on the device first and sent only on "Send to our AI", guest data on device, and the new download/delete |
| F-413 | MET rowing and circuit | built | d314673 | utils/exercises.js | tests/cardioSearch.test.js | Rowing moderate 4.8 (2011 Compendium 02071; 2024 lists 5.0), circuit moderate 4.3 (2011 02035; 2024 lists 5.0). Light values (3.5) are not published figures, only floors below the moderate ones. Calories shown for rowing go down (7.0 to 4.8) and circuit (6.0 to 4.3) |
| F-425 | 44 px touch targets | built | 22a7928 | ~25 components (Header, Layout footer, HomeWidget, GoalTrackerView/GoalParts, AreaMeta, AreaSwitcher, DayChip/DateChip, SelectPill, AddButton, WeekChart, PortionPicker, steppers...) | measured in the browser at 375 px (below) | Controls grow to 44 px high/wide. Measured on Home: 0 controls under 44 px (was 27 of 34); History, Nutrition, Body, Hydration, Mind and Health: none left except the inline "Change your daily ... goal" text links, the segmented metric chips on Nutrition (24 px, now min-h-11 in WeekChart) and the date chip's invisible input (the visible chip is 44). No horizontal overflow at 375 px |
| F-426 | Default theme | built | 1e5dc57 | utils/theme.js, hooks/useDarkMode.js | tests/theme.test.js | First visit follows the phone/computer light or dark setting (dark when it does not say). Only a choice made in Settings is saved, so the default keeps following the device |
| F-411 | Calorie-food page titles and descriptions (TC-GRO-027) | built (moved from deferred) | 7fca3a6 | src/utils/caloriePages.js (titleFor, descriptionFor) | tests/caloriePages.test.js (loops over all 121 foods) | Before: 47 of 121 descriptions over 160 characters (max 180) and 43 titles over 60 (max 69). Now every title is at most 60 and every description 70 to 160 characters (shortest 125), whole sentences only, unique, structured data valid. Wording is the same fullest version that fits; only long ones lose the closing "Serving sizes, per 100 g values and similar foods." or part of it |
| F-402 | Keep current behaviour | decided: no code change | fc67689 | qa/test-cases.md | none | Scenario TC-BODY-034 corrected (see commit). The earlier code change (today never shrinks below sets already logged) stays |

### Deferred to next sprint
F-412 reminder time zones (needs a per-user timezone), F-407 copy yesterday, F-401 gym block restart, F-420 reload-on-update guard, F-417 Safari warning copy, F-418 two tabs, F-415 rescale rounding drift, F-408.

### How the CTO tests account delete (do not use the QA admin account)
Sign in with a throwaway Google account on the QA site or a local build, add a few entries (food, water, a goal), open Settings, Download my data and check the file, then Delete my account and data. Expected: you land on Home signed out with an empty device; signing in again with the same Google account gives a brand-new empty account. To see the recent-login message, sign in, wait over 5 minutes, then delete.

### Risks
- F-427 deletes real data and the Firebase login. Unit tests use fakes only; it has not been run against Firebase. Data written by other server functions outside the listed collections (none found in the code) would stay. The Firestore security rules must allow the owner to delete these documents (the app already deletes health reports and supplements the same way).
- F-429: the Report-Only CSP blocks nothing. After deploy, open the QA site with the console open (sign in with Google, add food, log water, open Health) and look for "[Report Only]" messages, add the missing hosts, then change the header name to Content-Security-Policy. X-Frame-Options DENY means the site cannot be shown in an iframe.
- F-425 changes the height of many controls; look at the QA site on a phone once.

## Persona run fixes (F-500..F-507), same branch
Source: `qa/runs/2026-12-13-persona-run.md`.

| ID | Scenario | Status | Commit | Files | Tests | What a user notices |
|---|---|---|---|---|---|---|
| F-501 | Reminder email unsubscribe | fixed | 7ebacb2 | `netlify/lib/unsubscribe.mjs`, `netlify/functions/unsubscribe.mjs`, `netlify/lib/services.mjs`, `netlify/lib/reminders.mjs`, `netlify/functions/test-reminder.mjs` | `tests/unsubscribe.test.js` (14: valid, invalid, tampered, wrong uid, no secret, fake Firestore sets `reminders.email` false, headers, text part) | The email footer has "Unsubscribe with one click"; mail apps show their own Unsubscribe button. The link works without login and shows "You are unsubscribed. You can turn reminders back on in Settings." |
| F-502 | Morning reminder when already logged | fixed | 7ebacb2 | `netlify/lib/reminders.mjs` | `tests/unsubscribe.test.js` (fake users) | No "you have not logged" email when something is already logged today |
| F-506 | "or pick an idea below" with no ideas | fixed | 7ebacb2 | `netlify/lib/reminders.mjs` | `tests/unsubscribe.test.js` | The phrase appears only when ideas are shown |
| F-503 | Custom rep exercise (cable woodchopper) | fixed | 963c7fb | `src/utils/customExercise.js`, `src/components/AddExerciseDialog.jsx`, `netlify/functions/gemini.mjs` | `tests/customExercise.test.js` (+2) | An AI-added rep exercise is logged as sets x reps x kg. New "Core" chip next to the body parts; "Cardio & other" stays timed. An unrecognised group is still timed |
| F-500 | Offline lookup message | fixed | 2afe891 | `src/utils/gemini.jsx` | `tests/geminiOffline.test.js` (4) | Offline: "You look offline. Your entries are saved on this phone; try again when you're back online." Real 503 keeps the busy text |
| F-507 | Meal chips at 320 px | fixed | b92160a | `src/components/DishInput.jsx` | `tests/mealChipsNarrow.test.js` | Below 380 px the four meal chips are a 2x2 grid; checked at 320 px in the browser, no overflow |
| F-505 | Default target wording (TC-PER-002) | fixed (CTO: build now) | 3760016 | `src/pages/NutritionTracker.jsx` | `tests/defaultTargetLabel.test.jsx` (2) | With no goal set the Nutrition ring reads "/ 2,000 kcal (default)" and "No daily goal yet. Set your goal", the same phrase as the Home tile. With a goal set nothing changes |

### Deferred to next sprint
- F-504 sugar tile for guests (CTO decided: next sprint).

### Risks (persona batch)
- The unsubscribe link acts on GET (as asked), so a mail scanner that prefetches links could unsubscribe someone. The one-click POST header is the safer path for mail apps; if scanners turn out to be a problem, switch the page to a "Confirm" button for GET.
- F-503 trusts the AI's `kind`; if it files a cardio move as `other` + `reps`, it is counted in sets. The Core / Cardio & other chips let the user correct it before adding.

### F-501 follow-up (found on the QA deploy)
`GET/POST /.netlify/functions/unsubscribe?u=fakeuid&t=bad` returned 502 "FIREBASE_SERVICE_ACCOUNT is not set": the default export called `getDb()` before the link was checked. Fixed in 5db99bb: the database is created lazily, only after the signature is valid. Invalid link: always the 400 "This link is not valid" page. Valid link with no service account: the friendly 500 page. Tests in `tests/unsubscribe.test.js` (+3). Checked the other functions: `test-reminder` calls `getDb()` only after the login and admin checks and inside a try; `daily-reminders` calls it inside a try and has no user input; `health-parse`, `supplement-options`, `gemini`, `foods`, `videos` never open Firestore. No change needed there.

### F-600: Download my data and Delete my account skipped lab reports (found on the QA site)
**Cause:** `accountData.js` listed `users/{uid}/healthPeople` and walked the documents it returned. The app never writes a `healthPeople/me` document, only `healthPeople/me/reports/{id}`, and Firestore does not list a parent that has no document of its own. So the export had `healthPeople: []` and the erase would have left every lab report behind. The old test fixture had a `healthPeople/me` document, which real data does not have.
**Fix:** the owner id `me` is always visited, plus any other person the listing finds; reports are listed and deleted directly under `healthPeople/{id}/reports`; the person document is deleted only if it exists. The test fixture now has no `healthPeople/me` document and the fake lists like Firestore.
**Audit of every path the app and server write under `users/{uid}`** (each has an export test and an erase test, `tests/accountData.test.js`):

| Path | Written by | Export | Erase |
|---|---|---|---|
| `users/{uid}` (profile, goals, favourites, reminders, emailCadence) | app, server | yes | yes (last) |
| `intakeHistory`, `exercises`, `water`, `meditation` | app | yes | yes |
| `healthSupplements`, `healthMeta/consent` | app | yes | yes |
| `healthPeople/{id}/reports/{id}` (owner `me` has no document) | app | yes (fixed) | yes (fixed) |
| `reminderLog`, `supplementReminderLog` | server only (reminder emails) | yes, best effort | yes, best effort |

**Deliberately not covered:**
- Top-level `recipes` (`addRecipeWithNormalizedNutrition`): a shared catalogue entry with a dish name, a per-unit nutrition and no user id, so it is not the person's data and cannot be tied to them.
- Netlify Blobs `gemini-usage` (daily AI counters keyed by user id or IP, including the test-reminder counter), `gemini-cache`, `food-catalog`: server storage the browser cannot reach; the counters expire after the day; the cache and catalogue hold no personal data.
- `reminderLog` and `supplementReminderLog` are written only by the server. The repo has no Firestore rules file, so I do not know if the browser may read or delete them. Both are therefore best effort: a refusal skips them and never stops the export or the erase. If the rules refuse, those two small logs (dates and "sent" marks) stay behind after the account is deleted; the CTO should check the rules, or add them to a server-side delete.

### F-450: "250 g paneer" became 250 bowls, 145,000 kcal (found in the run 2 fixes check)
**Cause:** `DishInput.jsx` `choose()` swaps the unit for the picked item's `defaultUnit` ("bowl") unless `amountTouched` is true. A unit typed in the search box ("250 g paneer", also via `?q=`) did not set `amountTouched`, so the typed quantity 250 was kept and the unit changed to bowl. Not caused by the other fixes.
**Fix (cd3bbe8):** a unit that was typed in the search (parsed from the text) now counts as the person's choice (`amountTouched`), so the card keeps 250 g and its calories come from the per-100 g data (290 kcal per 100 g x 2.5 = 725). With no unit typed, the item's default unit is still used. Paths checked: typed query with unit, `?q=&qty=&unit=` link (already set `unitExplicit`, tested), Recent and Favourite cards (use `adoptAmount`, keep their own logged unit), the multi-food line (each row keeps the unit the AI parsed from the line; guarded below) and the edit sheet (rescale from the entry's own unit; guarded below).
**Guard:** `amountLooksWrong()` in `units.js`: more than 5000 g or 5000 ml, or more than 10,000 kcal for one entry, shows "That amount looks wrong. Check the number and the unit." The Add button is disabled in the Add food sheet, the home pick and the multi-food Add are refused with the same message, and the edit sheet cannot Save.
**Tests:** `tests/pickKeepsTypedUnit.test.jsx` (9): 250 g paneer = 725 kcal and "250 g", 200 g dal = 240, 500 ml milk = 300, 2 bowls dal unchanged = 432, no unit typed = 1 bowl default = 580, campaign-link shape, and the guard.

## F-700: CTO request after S01 close: "Needs attention" can be hidden

The Nutrition "Needs attention" card had no way to dismiss it.

- Every easy-fix suggestion has a small X ("Hide this suggestion", 44x44 px) beside Add: hides that suggestion for 7 days (keyed by food name + meal).
- Every low/high nutrient row has an X ("Hide this alert"): hides that nutrient's alert for 3 days, and the easy fixes with it. Fixes the AI does not tag with a nutrient go with the last alert, so they never show under a card with no alerts.
- Lab-report suggestions ("For your lab report") get the same 7-day hide.
- When everything is hidden the amber card disappears; only a small "N hidden. Show again" line stays, so the person can restore (it also shows at the bottom of the card while anything is hidden).
- Stored per device in localStorage (`missHides`, via `safeSetItem`), the same for guests and signed-in people. Expired entries are ignored and cleaned on read/write.
- Hiding changes only what the card shows. The totals and the Home numbers do not read it. `MissesCard` is used only on the Nutrition page (Home has no copy of it).
- Code: `src/utils/missHides.js`, `src/components/MissesCard.jsx`. Tests: `tests/missHides.test.js` (6), `tests/missesCardHide.test.jsx` (4).
- Not checked in the browser (the dev server has no AI function, so there are no easy fixes to see); the component test is the proof.

## F-701: CTO request after S01 close: meal sections can be collapsed

A busy day made the Nutrition page very long.

- Each meal header (Breakfast, Lunch, Snack, Dinner) in `MealsCard` is now a toggle button with a chevron on the left (`aria-expanded`, `aria-controls`, a real button so Enter/Space work, at least 44 px high). The Add link stays beside it, outside the toggle.
- Collapsed: the list is hidden; the header still shows the name and kcal total, plus the entry count ("6 items", "1 item").
- ~~Default is expanded.~~ **Default collapsed, CTO decision after S01 close (2026-12-13, F-701b):** see the F-701b section below. The state is stored per device per meal in localStorage via `safeSetItem`, the same for guests and signed-in people; a new day does not reset it.
- An entry added to a collapsed meal expands it (only when the earlier entries are all still there, so changing day or deleting does not expand anything).
- The chevron turns with `motion-reduce:transition-none`; the list itself has no animation.
- Totals, History, Home and the Add flow are unchanged. The same list does not exist elsewhere as the same component (`DayCard` on Home and the History day view render their own markup), so nothing else got a toggle.
- Code: `src/components/MealsCard.jsx`, `src/utils/mealCollapse.js`. Tests: `tests/mealsCardCollapse.test.jsx` (5).

### F-701b: default collapsed, CTO decision after S01 close (2026-12-13)

- Every meal with entries now loads **collapsed** (`aria-expanded="false"`); the header still shows name, kcal, "N items" and Add. Tap to open; an opened meal stays open on this device.
- Storage now holds **explicit choices only** (`mealExpanded`: `true` = opened, `false` = closed on purpose); unset means collapsed. The old `mealCollapsed` key is no longer read (it only ever recorded collapses, which are the default now).
- Adding an entry to a collapsed meal still opens it (and records the choice).
- A meal with no entries has nothing to expand: a plain header with "Nothing yet" (muted), no chevron, no toggle, and the Add button.
- Tests: `tests/mealsCardCollapse.test.jsx` rewritten (6). Catalogue: TC-NUT-066 added (471 active); no existing scenario assumed the list was expanded on load (adds open the meal).

## F-702: CTO decision after S01 close: the food edit sheet no longer renames

**Replaces the first F-702 version (Try again on a failed rename lookup), which is gone with the rename itself.** After renaming to "paneer tikka masala" the sheet showed "Couldn't save that / Please try again." with the old 725 kcal. The CTO decided the name should not be editable.

- `FoodEditSheet.jsx`: the Food row is plain read-only text (emoji and name, no input, no focus ring, no suggestions) with the hint "To change the food, delete this entry and add a new one." Amount, unit (stepper, number field, gram/piece/cup/plate/bowl), meal and day (max = today) work as before; kcal and macros rescale locally from the entry's own per-100 g or per-unit data, with no AI call. Delete (with its confirm) is unchanged.
- Removed: the rename lookup, its toasts ("Couldn't look up that food", "Couldn't find that food"), and `isRenamed`, `renameQuery`, `renamedEntry` in `entryScale.js`. `updateEntry` is unchanged (future date refused, extras handling kept).
- Save failures (network, permission): the Nutrition and History save handlers now return false instead of a toast or a page error behind the sheet; the sheet stays open and shows `role="alert"` "Couldn't save that change. Check your connection and try again." with a **Try again** button (44 px).
- Save is never disabled without a visible reason: a line under the buttons says why (pick a day, pick today or an earlier day, "That amount looks wrong...", enter an amount).
- **Add food sheet** (`DishInput.jsx`), kept from the first version: a failed search shows an inline alert "Couldn't get nutrition for "X". <reason> Nothing was added." and the main button reads "Try again" (after the cooldown that follows a 429/503: "Try again in Ns"; offline has no cooldown). The notice goes when the text changes or a search starts.
- Supersedes F-007, F-035, F-044 and F-045 (rename behaviour): noted in `fixes.md`. Catalogue: TC-NUT-001, TC-NUT-060, TC-NUT-061, TC-HIST-017 and TC-HIST-018 are retired in `qa/test-cases.md` ("rename removed by CTO decision after S01", 2026-12-13) and the summary counts updated (472 active, 9 retired).
- Tests: `tests/foodEditReadOnlyName.test.jsx` (7: name read-only, amount and unit rescale locally with no AI call, meal and day save, failed save with Try again, Save reason, Delete), `tests/renameFood.test.js` (the helpers are gone, extras still merge), `tests/lookupRetry.test.jsx` (2: Add food sheet after 503 and offline).

## F-703: CTO request after S01 close: the video play badge sits on the icon's right side

On the workout rows (Body page "Today", the plan rows and the gym plan view) the small blue play badge hung below and to the right of the exercise icon. It is now vertically centred on the icon's right edge (`top-1/2 -translate-y-1/2`, `right-[3px]` of the tap area, which puts its centre on the icon's edge) with a 2 px ring in the card colour, in light and dark mode. The row gap (12 to 16 px) leaves the exercise name clear. Only the badge position changed (`WorkoutToday.jsx`, `PlanRows.jsx`, `GymPlanView.jsx`): accessible name ("How to do ...") and tap behaviour are as before. No render test exists for these rows, so none was added; not checked at 320/375 px in a browser.

## F-704: CTO request after S01 close: the + on a workout row logs on the chosen day, with no date of its own

The Add exercise sheet (behind the + on a row, "+ Set", "Add exercise", body-part taps, custom/AI-added exercises and cardio: one sheet, `AddExerciseDialog.jsx`) had its own day chip, so a set could be moved to another day inside the sheet.

- The chip is gone. The sheet header shows plain text "Logging for today", "Logging for yesterday" or "Logging for Sat, 5 Dec": the page's chosen day, fixed when the sheet opens. Nothing in the sheet can change it. If midnight passes while it is open, the set still saves to the day shown.
- All logging (sets, cardio, custom exercises) goes through the one `handleAdd`, which saves to that day. The day comes from the page's day chip (local-day helper `formatDate`/`getTodayDate`, local getters, not `toISOString`), so an evening entry in India lands on the right day. The row counters and History read the entry's date as before.
- A day ahead (planned preview, read-only since 3881d34, F-432/F-433): the rows open the how-to, not the sheet; the page note "Planned for <date>; you can log it on the day." is the visible reason. The sheet itself also refuses a future day (Log button disabled, nothing saved) as a safeguard.
- The History edit of an existing entry is a different component and keeps its day (max = today).
- Tests: `tests/exerciseLogChosenDay.test.jsx` (6: no date input, "Logging for ..." text, yesterday saves yesterday, past day text, midnight while open, future day refused, and the helper at 23:30 and 00:30 IST). Not checked in a browser.

## F-705: CTO request after S01 close: "This week" body-part rows are read-only

The rows in the Body page card "THIS WEEK · WEEK n OF 4" were buttons (tap to add sets). They are now a plain progress display: list items with no button role, no click, no hover or pressed style, no focus stop and no chevron. The subtitle reads "Sets and weight done this week against the plan"; the behind/done legend, numbers, bars and colours are unchanged. Screen readers get one line per row ("Chest, 4 of 10 sets, 400 of 1,370 kg"); the visual copy is `aria-hidden` so it is not read twice. The "Show all" filter and the `onFilter` handler went with the tap; the add-sets sheet itself stays because the Add exercise button, "+ Set" and the plan rows open it. Catalogue: TC-BODY-028 retired ("made read-only by CTO", 2026-12-13), TC-BODY-033 step 1 reworded, counts updated (471 active, 10 retired). Tests: `tests/muscleProgressReadOnly.test.jsx` (2). Code: `MuscleProgress.jsx`, `Workout.jsx`.

## F-706: CTO bug after S01 close: the Home goal carousel's left arrow did nothing on the last card

**Cause.** The arrows scrolled the row to the start of the wanted card, and worked out which card is current from where the row ended up. On a wide screen several cards fit at once (slides are 60% or 48% of the row), so the row stops at its end before the last cards reach their own start. From "All caught up", Previous asked for card 3's start, which is beyond the row's end: the row did not move, and because it was at its end the code kept saying "last card". Dots 2 and 3 had the same problem.

**Fix** (`GoalTrackerView.jsx`).
- An arrow or dot now records the card it asked for, updates the dots at once, and scroll events do not overrule it while the row scrolls there.
- Going back always moves: if the wanted card's start is where the row already is (or beyond its end), it steps back one card width instead.
- The arrows are 44 x 44 px (were 36). They are hidden only at the real start (Previous) and end (Next). Labels "Previous goal" and "Next goal", real buttons (Enter and Space work), arrow keys on the row work; with reduced motion the jump is instant (`behavior: auto`).
- On phones the arrows stay hidden (`sm:` and up): there the row shows one card and swipe and dots are the controls. This was not changed.
- Tests: `tests/goalCarouselArrows.test.jsx` (6, with mocked wide-screen scroll geometry; 3 of them fail on the old code): first card, last card back to the first, dots 2 and 3, keyboard, reduced motion, hit area. Not checked in a browser.

## F-707: CTO request after S01 close: changing weight, height, age or sex asks first and says what it does

On the Profile page ("Your goals", card "You") the four details changed the plan live, with a Save bar after. Now each change is asked about before it is applied.

- **When:** number fields hand their value over only when the person finishes (leaves the box or presses Enter), never per keystroke (typing "174" asks nothing after "1" or "17"); Sex asks on tap. One question per edit (Enter followed by leaving the box does not ask twice).
- **The dialog** (`ProfileChangeDialog.jsx`, `role="alertdialog"`, focus starts on "Keep current", Esc = Keep current, focus stays inside): the change in plain words, with the real before and after numbers from the app's own maths (`bmrOf`, `planKeepingGoal`, `recommendedTargets`, `bmiOf`, `waterGoalOf`, in `src/utils/profileImpact.js`, mirroring how `useGoals` recomputes targets): BMR, daily calories, protein, carbs, fat, fiber, BMI and the water goal, **only the rows that change**. Example (Female to Male, 34 y, 165 cm, 66 kg): "raises your estimated daily calorie need by about 166 kcal". Sex adds "This is used only for calorie and nutrient estimates." Tuned targets keep their own macros and only follow the calories, as on the page.
- **Past days:** there are no per-day goal snapshots, so past days are compared with the current goals. The dialog says so.
- **Weight:** there is no separate weight log in the code; saving a changed weight sets "Updated today" on the weight, and the dialog says that.
- **Apply change** applies the value and saves the goals straight away (once the targets have followed the new plan). **Keep current** changes nothing and the box goes back to the saved value (no write).
- **Implausible values** (existing bounds: age 13 to 100, height 100 to 250 cm, weight 20 to 300 kg; the CTO's wording gave other numbers, the app's own validation wins) show rose text and **Apply change** is disabled.
- **No derived change** (for example the same number, or a tiny weight change that moves nothing): no dialog, saved as it is.
- Only the Profile page edits these four fields (the Nutrition goals page does not), so there was no second place. Onboarding is exempt.
- Tests: `tests/profileImpact.test.js` (8, the numbers), `tests/profileChangeConfirm.test.jsx` (5, with a stubbed `useGoals`: sex dialog and no write before Apply, Keep current, no per-keystroke dialog and one question, implausible blocks Apply, same value no dialog). Not covered: the Esc key assertion only shows nothing was written, and the save-after-targets-follow step inside `useGoals` has no test of its own. Not checked in a browser.

## F-708: CTO request after S01 close: no add buttons on the Nutrition goals page

`/nutrition/goals` (`ProfileNutrition.jsx`) ended each of its three cards with a row of "+ Add ..." and "History". Removed: **+ Add nutrition** (Daily targets), **+ Add water** (Hydration) and **+ Add meditation** (Mind). Each card keeps its **History** button, now alone in the row, left aligned, same 44 px size, no empty gap. `LogRow.jsx` takes `add` as optional (without it, only History is drawn); nothing else on the page was an add button (the other cards are links). The real add flows on Nutrition, Hydration, Mind and Home are untouched. Other goal pages that use the same row (`HealthGoals.jsx` "Add a lab report", `GymPlanner.jsx` "Log a workout") were not asked about and are unchanged. Catalogue: no scenario taps these three buttons on the goals page (the "Add water" and "Add meditation" steps in the catalogue are on the Hydration and Mind pages), so none was retired. Test: `tests/logRow.test.jsx` (goals page has no `<LogRow add=`, no "Add ..." label, three History-only rows, one link per row). Checked in the dev server at desktop width: three rows, each one 44 px History link at the left edge, no Add button anywhere on the page; 320 and 375 px and dark mode not checked.

## F-709: CTO decision after S01 close: one back control per page (the header Back)

Pages showed two: the round header Back and an in-page "< Parent" link above the title. Audit (grep for `ChevronLeft`, `ArrowLeft`, "Back to", "Your goals" and back-styled links across `src/pages` and `src/components`) found five in-page back links, all removed:

| Page | Removed link |
|---|---|
| Food (`/nutrition/food`) | "< Your goals" |
| Goals (`/nutrition/goals`) | "< Your goals" |
| Health goals (`/health/goals`) | "< Health" |
| Goal tracker (`/goals`) | "< Home" |
| Profile (`/profile?focus=weight&from=goal`) | "< Back to goal weight" (the header Back now does this, via history or the fallback below) |

Not touched: the "All exercises" step back inside the Add exercise sheet and "Back" between onboarding steps (those are steps inside a dialog, not page navigation), and the carousel arrows. The header Back (`Header.jsx`, aria-label "Back", 44 px) shows on every page except Home, as before; no page without it got one.

**Header Back with no history** (direct open, reload, a redirect landing; `history.state.idx` is 0) used to go Home. It now goes to the page's logical parent (`parentRoute` in `routes.js`): Food and Goals to `/profile`, Health goals to `/health`, Body goals to `/body`, Admin videos to `/admin`, Profile with `from=goal` to `/nutrition/goals#weight`, everything else Home. With history it still does `navigate(-1)`. It never leaves the app or does nothing.

Spacing: the title block is now just the heading (the link had `mb-1`), so no gap is left. Catalogue: TC-FOOD-003 and TC-PROF-004 retired ("duplicate back removed by CTO", 2026-12-13); TC-FOOD-001, TC-GOAL-008 and TC-PWA-004 reworded (PWA-004 gets a direct-open Food step); counts 469 active, 12 retired. Tests: `tests/headerBack.test.jsx` (10: `parentRoute`, Back with history returns to the origin, without history goes to the parent for Food, Health goals, Profile from goal weight and Hydration, no `ChevronLeft` back link in any page file), `tests/foodPageBack.test.jsx` (Food page has exactly one back control and its title block has no extra element). Not checked at 320/375 px in a browser.

## F-710: CTO report after S01 close: History > Mind was not like the others, and the Health tab's icon moved

**Side-by-side audit** (browser, 375 px, with data; rendered positions measured for each tab):

| | Food | Body | Hydration | Mind (before) | Health (before) | Supplements (before) |
|---|---|---|---|---|---|---|
| Title badge colour | slate | slate | slate | slate | **rose** | **teal** |
| Switcher position | row 2, left (16 px) | row 2, left | row 2, left | row 2, left | **row 1, right (241 px)** | **row 1, right (197 px)** |
| Title row height / title y | 44 px / 99 | 44 / 99 | **36 / 95** | **36 / 95** | 36 / 99 | 36 / 99 |
| Count text beside switcher | "N entries" | "N exercises" | "N days" | "N days" | none | none |
| Day chip ("All dates") | yes | yes | **no** | **no** | no | no |
| Search box | yes | yes | no | no | no | yes |
| Day cards with total | yes | yes | yes (ml / goal, bar) | yes (min / goal, bar, **plus "Done" or "Not met" word**) | one list of reports | by day |
| Empty text | "No ... yet" | "No exercise logged yet. Add some from the Workout page." | "... Add some from **Home**" (link) | "... Log a session from Meditate." (**no link**) | link to Health | link |
| Delete confirm | yes | yes | "Remove 500 ml logged at ..." | "Remove 10 min logged at ..." | yes | yes |
| Show more (30 or 50) | yes | yes | yes | yes | no | no |

**Cause of the Health "icon shifts right":** Health and Supplements put the area switcher on the title row, pushed to the right (`justify-between`), where the other four tabs put it on a second row at the left. Choosing Health therefore moved the switcher from the left edge to the right edge (and the title badge changed colour from slate to rose, Supplements to teal; making them slate follows the `AreaBadge` note "one colour whichever area is showing", and the one test that expected the teal pill in the Supplements title now expects the shared header; the pill stays in the switcher). It was not a scrolling or a pill-width effect (the switcher is a pill with a dropdown, not a scrolling row).

**Fix.** One shared `HistoryHeader.jsx` (title row of the same 44 px height with an optional day chip on the right, then the switcher and a count) used by all six tabs. Measured after the change: on every tab the badge is at x 16, y 97, the title at 60, 99, the switcher at 16, 145, and nothing scrolls sideways. Health now shows "N reports" and Supplements "N doses" beside the switcher.

**Mind (and Hydration) aligned with Food and Body:** a day chip ("All dates") filters to one day, with "Nothing logged on this day." and a count that follows; the empty state links to the page where it is logged (Mind: "Log a session from Mind", linking to `/mind`); the extra "Done" / "Not met" word is gone from Mind's day card (the same bar and total as Hydration; the colour still turns green when the goal is met). Mind keeps its own wording and units (min).

**Fixed for the other tabs because it was the same inconsistency:** Hydration also got the day chip; its empty-state link went from Home to Hydration; Health and Supplements use the slate History badge and the shared header position. Not changed: Health and Supplements have no Show more or day chip (their lists are short and they have their own search or window text).

Tests: `tests/habitHistoryParity.test.jsx` (17: for Mind and Hydration the same checks: empty state with a link, shared header with count and day chip, a card per day with its total, day filter and clear, Show more, edit saves, delete asks first and Cancel keeps it; and all six tabs use `<HistoryHeader>` with no title of their own).

### F-710 (follow-up, CTO decision): the Body history layout is the standard on every History tab

The CTO sent a Hydration and a Body screenshot: Body is the standard. All six tabs now use shared pieces in `src/components/HistoryParts.jsx` (`HistoryToolbar`: History badge, switcher, count, "All dates" pill, search box; `HistoryDayCard`: date left, summary right, hairline rows; `HistoryRow`: leading icon, bold title, small uppercase tag, muted detail line, pencil and bin; `ShowMore`) plus `HistoryHeader.jsx` and `src/utils/historyFilter.js` (`formatDay`, `matchesQuery`). Water and Mind share one list, `HabitHistory.jsx`, with their own wording and units (`WaterHistory.jsx`, `MeditationHistory.jsx` are config only).

| Tab | Before | After |
|---|---|---|
| Food | own header and search markup (same look) | shared toolbar and day card; rows unchanged |
| Body | the standard | shared toolbar and day card (same look); the search box now has dark-mode colours |
| Hydration | no search, no date pill; header with droplet tile, progress bar, "1.5 L / 2.5 L"; rows = time then amount | search ("Search water or dates"), date pill, count "N drinks"; compact header "Sun, 13 Dec 2026 ... 1.5 L / 2.5 L"; row = droplet icon, "500 ml", time muted under it |
| Mind | same as Hydration plus a "Done" word | same as Hydration with "N sessions", "Search meditation or dates", "10 min / 10 min", row "10 min" with the time muted |
| Health | switcher on the title row, one flat list, tap to open | toolbar, "N reports", search by lab or date, cards by day (summary "N reports"), row = heart icon, lab name, REPORT tag, "73 results · 11 out of range", pencil opens the report, bin deletes (confirm kept), Show more |
| Supplements | switcher on the title row, own search, small day titles | toolbar, "N doses", search by name, date pill, cards by day ("N doses"), rows with SCHEDULED or EXTRA tag, dose and time muted, bin only (no edit, as before), Show more |

Kept: every tab's data, edit and delete behaviour, the delete confirms (including "Remove N ml logged at <time>?" and Cancel keeping the log), the guest and signed-in states, the empty-state texts and links, the Supplements "last 120 days" note. Changed accessible name: the Health row opener is now the pencil ("Open report from <date>"). Measured at 375 px on all six tabs: badge x16 y97, switcher x16 y145, date pill x235 y93, search x16 y205, no sideways scroll.

Tests: `tests/historyToolbarParity.test.jsx` (the same toolbar markup and day-card class on Hydration, Mind, Health and Supplements; search and date filter on each); `tests/habitHistoryParity.test.jsx` updated (all six tabs use the shared toolbar and day card); `tests/health/supplementHistory.test.js` updated (toolbar instead of own search). Catalogue: TC-HIST-010 and 011 reworded, TC-HIST-021 added (now 470 active).

## F-711: History from a page with a chosen day did not open on that day

**Cause:** the page links (`historyPath("nutrition")` and the others) carried only the area, and History kept its date filter in plain state that always started on "All dates".

**Fix:** `historyPath(area, day)` adds `&day=YYYY-MM-DD` (the same local-day string the chips use, no UTC conversion); `validHistoryDay` accepts only a real calendar day that is not after today, otherwise the param is ignored (all dates). A new `useHistoryDay` hook (`src/hooks/useHistoryDay.js`) reads `?day=`, and setting it (the pill, its clear button, or "Show all dates") rewrites the URL with replace, so reload keeps it and Back is not filled with filter steps. All six History tabs use it; switching area in the switcher keeps the day; the old `?type=` rewrite keeps it too. The links pass the chosen day from Nutrition, Body, Hydration, Mind and the Supplements card (Health has no day chip). Passed always, including when the chip is on Today, so History opens on Today in that case (one rule, no special case). A day with nothing shows the area's text "Nothing logged on this day." with a "Show all dates" button.

**Not done:** the header Back returns to the page with the day reset to today, because those pages keep the chosen day in component state, not in the URL (making them keep it would change how every day chip behaves).

Tests: `tests/historyDayParam.test.jsx` (14: Food, Body, Hydration and Mind each open on the chosen day with only that day listed and the pill on it; empty day with Show all dates; six invalid or future values ignored; pill change rewrites the URL and clearing removes it; switching area keeps the day; `historyPath`/`validHistoryDay`; each page passes its chosen day). `tests/health/supplementGoal.test.js` updated for the Supplements card link.

## F-712: the day chosen on a page was lost when going to History and back

**Cause:** `useSelectedDay` kept the chosen day in component state only, so leaving the page (History, Goal, Food chips) and coming back remounted it on today; reload lost it too.

**Fix:** the chosen day now lives in the page URL: `?day=YYYY-MM-DD`, written with replace (no history step), validated with the same `validHistoryDay` as F-711 (a real day, never in the future; anything else shows today), read on load. Today is never written, so plain URLs stay clean. Because the History link already carries the day (F-711), the header Back (`navigate(-1)` when there is history) returns to `/body?day=...` and the page shows it; the browser back button and a reload do the same. A bottom-nav link has no `?day=`, so it deliberately opens on today. When the URL has no day the page follows the calendar (moves on at midnight); a day in the URL stays as it is. Applies to Nutrition, Body, Hydration and Mind (the only pages with a day chip; Home and Health have none). Other query params on those pages are kept when the day changes. Nothing is stored in sessionStorage.

Tests: `tests/selectedDayUrl.test.jsx` (41: for Body, Nutrition, Hydration and Mind: pick 7 Dec, go to History, Back shows 7 Dec; reload keeps it; picking today removes the param; a link without `?day=` shows today; five invalid or future values show today; the four pages use the hook and pass the day to History). Checked in the app: `/body?day=2026-12-07` shows 7 Dec and its History link carries it; `/hydration?day=2099-01-01` shows today.

### F-712 addition: a reload kept losing the filters

- **History (all six tabs):** the area (`?filter=`), the day (`?day=`, F-711) and now the search text (`?q=`, at most 80 characters, written with replace, omitted when empty) are all in the URL and read on load, so a reload and Back/forward keep them. The date pill has no range, only one day, so there is no `from`/`to`. Bad values are ignored (unknown area is Nutrition, a bad or future day is all dates). "All dates" removes `?day=`; clearing the box removes `?q=`. Hook: `useHistoryQuery` next to `useHistoryDay`.
- **Checked for the same loss elsewhere:** Body page body-part filter (`part`, which chart and lifts show) was lost on reload: now `?part=chest` etc. (omitted for all, unknown ignored). The Nutrition week-chart metric is already remembered on the device. Health and Goals have no date or filter control; their open/closed panels and the Profile draft are transient on purpose. Add-exercise and plan sheets keep their own category filter inside a sheet (not page state).
- **Tests:** `tests/historyDayParam.test.jsx` (+7: mount on a URL with area, day and search restores all three; `?q=` on four tabs; typing and clearing; bad values; long q cut) and `tests/selectedDayUrl.test.jsx` (+1: Body part filter in the URL).

## F-713: a past day on the Body page looked different from Today

**Cause (`Workout.jsx`):** the plan-based view (planned session, ring and bars against the plan, rows with counters) was built only for today (`adaptToday`) or a day ahead (`ahead`); for a past date there was no session, so the page fell back to the logged-only list grouped by body part.

**Fix:** a past date now gets a session the same way the future preview does, `currentPlan(profile, exercises, thatDate)`, and shows the Today components: title "Mon 7 Dec: Chest & arms" (the date in the chip's own format; "Today:" only for today), the ring (centre = sets done, "N / M sets" beside it, "sets done" with no plan), per-part bars against the plan, the planned rows with done/planned counters, the sets done and the + on each row (it opens the add sheet on THAT day, F-704), then "Also logged" with the grouped rows and + Set for what was logged outside the session.
- **Which session a past day shows:** the one with the most exercises logged that day (what the person actually trained, the same rule `todayIndex` uses for today); with nothing matching, the session the schedule has for that weekday that week (a move made that week is honoured through `scheduleFor`); if the schedule has none, "Rest day" with no planned list, and what was logged in the Today-style rows; with no plan at all, no title, the ring says "sets done" and the logged rows show; a day with nothing logged and no session shows the same empty state as Today. For 7 Dec (a Monday) with Bench press, Fly, Triceps and Crunches logged it shows "Mon 7 Dec: Chest & arms", 12 / 17 sets, Chest 6/7, Arms 3/7, Core 3/3 and the five planned rows (3/4, 3/3, 0/4, 3/3, 3/3).
- Not applied to past days: `adaptToday` adjustments, Reschedule, "Schedule today", "Missed this week" (today only). Future days unchanged (read only). The old grouped list is still `ExerciseFeed`, which Today already used for the rest of the day, so nothing was removed.
- Regression found and fixed on the way: F-712 made a future `?day=` invalid, which broke Body's "plan ahead" chip (it allows 28 days). `useSelectedDay({ ahead })` now allows that range on Body only; the other pages still reject the future.
- Tests: `tests/pastDayWorkout.test.jsx` (9: title, counters, ring and bars match the logged sets, + opens the sheet on that day, Also logged with + Set, most-overlap session, rest day with and without logs, no plan, today, future).

## F-714: "calories was lower than max, so why slipping" (CTO question after S01 close)

**Cause (`goalTracker.js`):** calories was a "band" goal (met only between 70% and 110% of the goal), so every day under 70% counted as missed.

**New rule (CTO decision, replacing the first proposal: "just track when max breaches"):** calories is a plain **limit** goal like Saturated fat. A day is met at or under the goal, missed only when over it, with no lower bound (any low day is met); a day with no log is unknown, never 0 (today under the goal is still pending). `BAND` is removed. A daily goal (calories, saturated fat, sugar, and the targets and goals water, mind, omega-3) is judged only after `MIN_TRACKED_DAYS = 3` finished days with a number; before that the state is Waiting for data with "Log N more day(s) to see how you are doing" and the dots stay visible. The on-track ratio is unchanged (at least 70% of the finished days met). Words: "Calories: under 1,606 kcal a day, you kept under it N of M logged days"; slipping nudge for limit goals "Over the limit on N of the last M days". No other reader of the calories state exists (no reminder or email code reads it; the Nutrition week chart's own red bar over 110% is a separate chart rule, unchanged).

Effect on the CTO's cards: Calories now counts the low days as met, so it only turns Slipping when fewer than 70% of the finished days are at or under 1,606 kcal; Saturated fat with 2 tracked days (1 under, 1 over) is now Waiting for data ("Log 1 more day to see how you are doing") instead of Slipping.

Tests: `tests/goalTracker.test.js` (old band test replaced; +7 for F-714: all under, one over, low day met, unknown ignored, 2 tracked days waiting vs 3 judged with the wording, saturated fat waits, the 5 of 7 and 4 of 7 boundary). Catalogue: TC-GOAL-020 added (472 active).

## F-715: goal cards were too wordy (CTO, after S01 close)

Every card now has a short `title` (the goal), a short `result`, and a `nudge` only when it adds an action or a new fact; the full sentence stays as the link's `aria-label`. The area name is the card's header label, so the title does not repeat it (that keeps title and result to one line each, two lines above the dots at 320 px; both truncate rather than wrap).

| Card | Title | Result | Nudge |
|---|---|---|---|
| Calories | Under 1,606 kcal a day | 5 of 7 days | none (Waiting: "Log N more day(s) to see how you are doing") |
| Saturated fat, sugar | Under 18 g a day | 1 of 2 days | same |
| Omega-3 | 1.6 g a day | 2 of 4 days | same |
| Water | 2.5 L a day | 1 of 7 days · today 750 ml | none |
| Mind | 10 min a day | 6 of 7 days · 6-day streak | none |
| Weight | Goal 65 kg | 1.8 kg closer, 3.2 kg to go (or "N kg further away", "Reached, you are at 65 kg", "70 kg now, 5 kg to go") | only "Weigh in to see where you are now" when stale, "Update your weight..." with no start, or "Set a new goal..." when done |
| Training | 4 sessions a week | 2 of 4 done | "N sessions to fit in before Sunday" (slipping), "N sessions to go this week" (on track) |
| Lab result | 166 mg/dL now | Goal under 100 | "A second report shows how it moves", "Same as the last report", "N more result goals" |
| Supplements | Vitamin d3 60k capsule | On time 1 of 1 week | "A couple of weeks of ticks fills this in", "N more supplements" |
| Dose due today | Vitamin D is due today | Tap to log it | the record-only note |

Gone: "Missed N of the last M days", "Over the limit on...", "Keep it up", "Keep it up, N days in a row", "Weight is the one moving the wrong way", "All sessions done", "Moving the right way", "Keeping to your schedule" and every "tracked/logged/considered" in the visible text. State chip, dots and Hide are unchanged. Tests: `tests/goalTracker.test.js` (+4), `tests/goalCarousel.test.jsx` (+2); TC-GOAL-020 wording updated.

## F-716: the Home goal deck showed goals that need nothing (CTO decision after S01 close)

The Home carousel now holds only what needs the person's attention. `planDeck` (`goalTracker.js`) keeps: slipping goals, a "not started" goal that is new (never seen or changed, the existing New logic), and a persistent nudge (a dose due today, until it is ticked or snoozed). Dropped from Home: on track, done and waiting for data (the Supplements "waiting" card in the CTO's screenshot), and a not-started goal once it was seen. All of them stay on the Goals page ("See all goals") in their groups. The header keeps the full counts ("1 of 9 on track · Water slipping"); the "N new" badge and the dots count only the visible cards. When nothing needs attention the only slide is "All caught up" with no arrows and no dots. Hide logic and signatures are unchanged, so a goal that goes from on track to slipping reappears at once (its signature changes). On the CTO's screenshot Home now shows the Water card (slipping) and nothing else, with the summary still "1 of 9 on track · Water slipping". Tests: `tests/goalTracker.test.js` (+5, three old deck tests changed), `tests/goalCarousel.test.jsx` (+3: 0 and 1 cards, header counts). Catalogue: TC-GOAL-020 and TC-HOME-016 reworded.

## F-717: no clear way from the Home goal tracker to the goals page (CTO, after S01 close)

The header of the Home goal tracker now has a "See all goals" pill with a right chevron (the same look as the caught-up card's), linking to `ROUTES.goals`, with `aria-label="See all goals, 1 of 9 on track"` and a 44 px tap height. At 375 px it sits on its own row under the summary line; from `sm` up it is at the far right beside the badge (`flex-wrap`, no fixed widths, so no overflow). The summary line and the "N new" badge are plain text now (only the pill is a link; the badge stays informational). One link per view: when the deck holds only the All caught up card, that card no longer has its own "See all goals" button (the header pill is right above it); when there are goal cards the caught-up slide, which is a swipe away, keeps its button. Checked at 375 px on Home. Tests: `tests/goalCarousel.test.jsx` (+4: CTO link and label, narrow-screen classes, badge and summary not links, exactly one link when caught up).

## F-718: the streak sheet on every area (CTO, after S01 close)

Only Health opened a sheet from its streak chip. Now the chip on Nutrition, Body, Hydration and Mind opens the same sheet (`AreaStreakSheet`, which Health's `StreakSheet` now feeds too: same words, same Add report, rose button kept). Content from the real streak rules (no grace day exists in the code): title "N days in a row" ("No streak yet" at zero, with a one-line how to start); what counts (Nutrition: at least one food; Body: at least one exercise set; Hydration: reach the daily water goal; Mind: meditate the daily goal); "Today not done yet keeps the streak alive. A whole day missed starts it again from zero."; stat card (Today kept / not yet, Longest streak, Last logged or goal reached); "Change goal in Goals" (only Health has a reminder setting); the add button (Add food / Add exercise / Add water / Add meditation) opens that area's normal add flow for the page's day, or switches to today first when the streak is at risk on another day (or the day is ahead). Water and Mind add sheets moved up to the page so the button can open them. The chip is now a 44 px button with an aria-label. Helper: `src/utils/streakInfo.js`. Tests: `tests/areaStreakSheet.test.jsx` (13); `tests/health/streaksheet.test.js` regex follows the shared rows.

## F-719: show the average on quantity goal cards (CTO, after S01 close)

The quantity goals that have a daily number (Water, Calories, Sugar, Saturated fat, Omega-3, Mind; there are no steps, sleep, protein or sets goal cards) now carry an average of the daily value over the 7 days the dots cover. On the Goals page the result reads "1 of 7 days · avg 0.9 L · today 1.5 L" and a line under it says "Average 0.9 L, 37% of your 2.5 L goal" ("limit" for calories and the nutrient limits). Rounding: water to 0.1 L, kcal and minutes whole, grams whole (one decimal when the target is under 10 g, so omega-3 reads 1.7 g).

Which days count (the same as the dots): finished days that have data. Today is left out (still open), an unknown day (no data, or an undercount) is left out and never counted as 0. Water is the one place a day with nothing logged is a 0, but only after the first water log (as its dots already treat it), so those days are in the average. With fewer than 2 such days there is no average. The screen-reader text of the card gets ", average 0.9 L over 4 days with data".

Home: the average does NOT show on the Home carousel card. Title and result are one line each (the 2-line budget from F-715) and "1 of 7 days · avg 0.9 L · today 1.5 L" does not fit on one line at 320 px, so Home keeps the short result; the average is on the Goals page card (where the line may wrap) and in the Home card's aria-label. The Settings page behind a goal's link was not changed (it has no history data); the "average against the goal" line is on the Goals page card. Weight, training, supplements and reports have no average. Tests: `tests/goalTracker.test.js` (+6), `tests/goalCarousel.test.jsx` (+2).

## F-720: week dots on a goal card open that day (CTO, after S01 close)

On Home and on the Goals page every dot of a Water, Mind, Calories, Sugar, Saturated fat and Omega-3 card is now a link (44 px hit area via a negative margin so the card keeps its height, hover/active feedback, focus ring, above the card's own overlay link) labelled like "Tuesday 8 Dec: 1,850 kcal, over the limit. Open that day". It opens that area's page on that day with F-712's `?day=` (same local-day keys as the dots; green, red and empty days all open, no dot is in the future): `/nutrition?day=...`, `/hydration?day=...`, `/mind?day=...`. Weight, Training, Supplements and Reports have no dots, so nothing is tappable there. Nutrition goal dots also carry `open=all&goal=<id>`: every meal opens (in memory only: the saved collapse choice is untouched; the first manual toggle hands control back, so the other meals fall back to their saved choice), and a banner at the top of the day says "Goal: under 1,606 kcal. This day: 1,850 kcal (over by 244 kcal). Back to Goals" with Dismiss (removes `goal` and `open`). Back works as ordinary browser Back (the dot is a normal navigation). The banner's calorie target is the goal tracker's (recommended intake); nutrient targets come from `extraTargets` with the person's calories, sex and report, without the manual overrides the tracker also ignores. Tests: `tests/goalDayDots.test.jsx` (7), `tests/mealsCardCollapse.test.jsx` (+1). Catalogue: TC-HOME-024.

## F-721: Back returned to the top of the page (bug, CTO, after S01 close)

Cause: the app had no scroll handling at all except one hook on Nutrition. The browser's own restoration runs when the old page comes back, but a page that loads its data afterwards (the Goals list) is still short at that moment, so the browser clamps to the top; and a new page opened from a long page kept the old scroll position instead of starting at the top (F-720's destination showed the banner off-screen for that reason).

Fix: one router-level helper for the whole app (`useRouteScroll`, mounted in `App.jsx`; logic in `src/utils/scrollRestore.js`). The window is the scrolling element (Layout's `main` does not scroll). It keeps the last scrollY per history entry key (sessionStorage, so a reload keeps it) and sets the browser's restoration to manual. Back, Forward, the header Back button and reload (POP) restore the saved position once the page is tall enough, checking for up to 1.5 s, and stop the moment the person scrolls themselves; if the page never gets that tall it goes as far as it can. A new page (a link or the bottom nav) starts at the top; a replace that only changes the query on the same page (`?day=`, `?filter=`, `?q=`) or the same link again does not move the page; hash links are left alone. The old `useScrollRestore` hook and the F-720 scroll-to-top effect on Nutrition are removed (the helper does both). Checked in the browser: Goals scrolled to the Calories card, a dot, Nutrition opens at the top, Back returns to the same position. Tests: `tests/scrollRestore.test.jsx` (10: store, action rules, waiting for content with fake timers, router test where the content appears after a delay, replace keeps position).

## F-722 and F-723: goal states: a middle "Almost" state and one rule table (CTO, after S01 close)

Trigger: the CTO's Calories card (4 of 7 days under, average 1,467 kcal = 91% of the limit) said Slipping, and Training "3 of 4 done" on a Sunday with one session left said Slipping. F-722 (limit goals judged on days and average) and F-723 (three states) were done together as one table; F-723 wins where they differ (for example 3 of 7 days under with the average under is Almost, not Slipping). The table is the `RULES` constant plus a comment block at the top of `src/utils/goalTracker.js`; the maths, the card reasons and the "What do these mean?" sheet all read it.

| Goal type | On track | Almost ("Almost" chip, amber-light with a ring dot) | Slipping |
|---|---|---|---|
| Reach goals (water, omega-3, meditation minutes) | reached on 70% or more of logged days | 50 to 69% | below 50% |
| Limit goals (calories, saturated fat, sugar) | average at or under the limit AND at least half the days under | average over by up to 10%, OR average under but fewer than half the days under (but at least a third) | average over by more than 10%, OR under on fewer than a third of the days |
| Training (per week) | done is at least today's pace | exactly one behind and the rest still fit in the days left (today included) | two or more behind, or the rest cannot fit before Sunday |
| Supplements | the reach bands on ticked scheduled doses, worst supplement wins | | |
| Weight, lab results | unchanged | | |

Unchanged: Done, Not started, Waiting for data; a daily goal needs 3 finished days with a number (`MIN_TRACKED_DAYS`); supplements wait for 2 finished doses. Limit goals are judged on finished days only (today is judged tomorrow; unknown days and undercounts are left out, never counted as 0).

Everywhere: sort order Slipping, Almost, Not started, Waiting, On track, Done; the Goals page has an "Almost there" group after "Needs attention"; the summary reads "1 of 9 goals on track this week, 3 almost" and Home's header "1 of 9 on track · 3 almost · Water slipping"; the Home deck still shows only Slipping, new not-started and due nudges (never an Almost goal); a muted one-line reason under every Almost or Slipping daily, supplement or training card ("Average 1,650 kcal, over your limit; over it on 3 of 6 days", "Reached on 3 of 6 days; on track needs 5", training says it in its nudge, "Almost there: 1 session to fit in today"); "What do these mean?" under the Goals summary opens a sheet with the states and thresholds, built from `RULES`. No emails read the state in this repository, so none changed.

The CTO's cards now (device data, 13 Dec): Calories On track (4 of 7 under, average 1,467 kcal, under the limit); Saturated fat Waiting (2 tracked days); Omega-3 Almost (2 of 4 days = 50%); Water Slipping (1 of 6 finished days, 17%); Training Almost (3 of 4, one behind on Sunday, 1 session fits today); Mind Almost (3 of 6); Supplements Waiting (1 finished week). Tests: `tests/goalTracker.test.js` (+17, 6 updated), `tests/goalCarousel.test.jsx` (+1), `tests/goalStatesSheet.test.jsx`, `tests/health/supplementGoal.test.js` updated. Catalogue: TC-GOAL-020 reworded, TC-GOAL-021 added.

## F-724: no counts on the Goals page group headings (CTO, after S01 close)

The headings read "NEEDS ATTENTION", "ALMOST THERE", "NEW", "ON TRACK", "DONE", "WAITING FOR DATA" with no " · N" (same `h2`, same styling; screen readers do not get the count either, the list conveys it). The Home header line ("1 of 9 on track · 3 almost · Water slipping") keeps its counts. Home has no group headings; the lab-result groups on the Health page ("Cholesterol (4)") are results, not goals, and were left alone. Test: `tests/goalTracker.test.js` (no group label has a digit and the page does not append the row count). No catalogue scenario quoted a counted heading.

## F-725: one dose taken on time is on track (CTO, after S01 close; folded into the F-722/F-723 table)

Supplements: with ONE finished dose taken on time the card is On track (nudge "Keeping to your schedule"), not Waiting; one finished dose missed stays Waiting ("A couple of weeks of ticks fills this in", a single miss is not an alarm); none finished is Waiting; two or more finished doses use the normal bands (70 / 50). On track means the bars use the green state colour, not the waiting indigo. The CTO's Vitamin D3 card ("On time 1 of 1 week") is now On track. Other waiting rules checked: lab results with one report and weight with no starting weight are not clear successes (a single report short of its goal, no baseline), so they stay Waiting; the 3-finished-day minimum for daily goals is unchanged. Rule table comment updated in `goalTracker.js`. Tests: `tests/health/supplementGoal.test.js` (+1), `tests/goalCarousel.test.jsx` (+1, bar colours).

## F-726a: weight check-in log and History tab (CTO, after S01 close)

Data model: one check-in per day, `{ date, kg, createdAt }`. On a device: localStorage `nutricheck-weight` as a map `{ "2026-12-01": { kg, createdAt } }` (guests and signed in, written first); signed in: mirrored to Firestore `users/{uid}/weight/{date}` (covered by the existing `users/{uid}/**` owner rule). Pure rules in `src/utils/weightLog.js`, storage in `src/utils/weightStore.js` (same shape as water: this device merged with the account on load, the newest write of a day wins, so guest check-ins migrate on sign-in). A profile that only knows its latest weight is backfilled: that weight is the first check-in, dated by `weightUpdatedAt`. The profile's weight and `weightUpdatedAt` always follow the latest remaining check-in (editing or deleting a past one recomputes it). A second weigh-in the same day replaces that day's value; future dates and weights outside 20 to 300 kg are refused with the reason. Saving a weight on Your goals adds today's check-in. Download my data (`COLLECTIONS` now has `weight`) and Delete my account cover the new path (F-600 audit: export and erase tests added; the delete count test is now 12). History: a "Weight" tab in the area switcher (`?filter=weight`, same `?day=` and `?q=` params) on the shared toolbar and day card: "N check-ins", one card per day with the value, "Down 0.5 kg", edit (pencil) and delete (trash, confirm), Show more. Tests: `tests/weightLog.test.js` (9), `tests/weightHistory.test.jsx` (4), `tests/accountData.test.js` (+2). Catalogue: TC-HIST-022. Part b (card states, text and graph) and F-727 follow.

## F-726b: weight goal is a weekly check-in, with a graph (CTO, after S01 close)

The weight card follows the check-in log. Text: "Goal 65 kg" / "69.5 kg on 29 Nov, 4.5 kg to go", nudge "Weekly check-in: weigh in once a week". States inside the F-723 table: last check-in within 7 days and not moving the wrong way: On track (stable counts); more than 7 days: Almost (reason "Weekly check-in is due", pill "Check-in due: last weighed 2 weeks ago"); more than 14 days: Slipping ("Check-in overdue", pill says overdue); moving more than 0.3 kg the wrong way since the start: Slipping; goal reached: Done; a goal with no weigh-in at all: Not started ("Add your first weigh-in"). Once a weigh-in exists the weight card is never "Waiting for data". The pill opens the weight field on Your goals (the existing update-weight link). Graph (`src/components/WeightChart.jsx`, inline SVG, no library): dots on each check-in joined by a line, a dashed goal line, the start weight marked, the latest value labelled, scale padded, last 12 weeks with an "All" toggle, a one-point state ("Add your next check-in next week"), an aria-label summary ("Weight check-ins: 72 kg on 1 Nov to 69.5 kg on 29 Nov, goal 65 kg"), each dot focusable with a tooltip. It shows on the weight card on the Goals page only (the Home card is limited to the F-715 two lines, so no chart there); there is no separate weight detail view in the app, so the card on Goals is it. The F-707 "Is this right?" check for a jump over 3 kg is handled with the save flow in F-727. Tests: `tests/weightChart.test.jsx` (7), `tests/goalTracker.test.js` (weight tests rewritten for the new rules: boundaries 7, 8, 14, 15 days, not started, chart data).

## F-727: explicit Save changes on the You card (CTO, after S01 close; changes F-707's trigger)

Weight, height, age and sex are drafts (`src/components/ProfileFields.jsx`, the one shared component for the profile fields; the Profile page is the only place they are edited, Settings and Body have none, onboarding is exempt). Any difference from saved slides in an action row (grid-rows animation, no jump) with Save changes and Cancel; "Not saved yet" by the card title and on each changed field, amber ring on changed tiles, sex a visible pending selection. Save changes runs the F-707 impact flow once for all changed fields: one combined dialog (before/after table, Apply change / Keep current) only when derived numbers change or a weight moves over 3 kg ("Is this right?"), else it saves directly. Cancel and Esc reset all fields; Enter in a number box saves; blur no longer opens a dialog or discards; invalid or implausible values show a rose reason in the action row and disable Save (same bounds as F-707); leaving with edits asks "Discard changes?" (link clicks and closing the tab, through `useUnsavedWarning` with a message). A saved weight adds today's check-in, replacing today's (F-726) and shows "Updated today". Tests: `tests/profileChangeConfirm.test.jsx` rewritten (11 cases). Catalogue: TC-PROF-013. Note: Back button presses are not guarded (only links and tab close).

## F-728: Goals page group order and collapsed groups (CTO decision after S01 close, 2026-12-13)

Order: Needs attention, Almost there, New, Waiting for data, Not started, On track, Done last. A goal is in exactly one group; an unseen on-track or done goal stays in its state group and keeps its "New" badge (the card's `isNew` now comes from `fresh` on the row); "New" holds unseen waiting and not-started goals. Waiting for data and Not started are separate groups. Every group is collapsed by default: the heading is the toggle (chevron, aria-expanded, aria-controls, 44 px, keyboard operable, name only, no counts per F-724), the cards render only when open, and a muted one-line summary (goal names, truncated with an ellipsis) sits under a collapsed heading. Explicit open or close is saved per device per group (`goalGroupsOpen`, `src/utils/goalGroupOpen.js`, via `safeSetItem`; unset = collapsed). Arriving with `#goal-id` or `?goal=id` opens only the group holding that goal, scrolls to it, and does not change the saved choices; empty groups are not rendered. Home deck and header counts are untouched. Tests: `tests/goalGroups.test.jsx` (4), `tests/goalTracker.test.js` (group order, one group each, New, headings). Catalogue: TC-GOAL-012 updated.

## F-729: judge every daily goal from the first finished day (CTO decision after S01 close, reverses the 3-day wait of F-714, 2026-12-13)

`MIN_TRACKED_DAYS` is deleted, with its tests and the "Log N more days" nudge. A daily goal (targets and limits, including saturated fat, sugar, omega-3, calories, water, mind) uses the F-723 bands from its first finished day; "Waiting for data" now means no finished day yet (for example only today logged: nudge "Today counts tomorrow"), and a goal with nothing logged in the window is Not started ("Log today to start this goal"). Safety: with exactly one finished day a missed day is Almost, never Slipping, and a met day is On track; two missed of two follow the bands (Slipping). Supplements (F-725) follow the same rule: one dose taken on time is On track, one missed dose is Almost, waiting only with no finished dose. No "based on N days" text was added; the "1 of 2 days" numbers stay. The explainer sheet's "First days" line was rewritten. Weekly counts (training) and weight (F-726) already judged from the first data. Other readers checked: Home deck (waiting was never shown), header counts and the page headline (waiting counted with not started, unchanged), no reminder email reads goal state. Tests: windowState single-day cases, the F-714 describe (calories, saturated fat, sugar CTO cases), target boundaries (0/1/2 of 1 and 2 days), limit unknown days, supplements. Catalogue: TC-GOAL scenario at line "Source: windowState" reworded.

Live check against the CTO's data: Saturated fat On track (1 of 2 days, avg 17 g), Sugar On track (2 of 2 days, avg 36 g), Omega-3 Almost (2 of 4 days, avg 1.4 g), Calories On track (4 of 7 days, avg 1,467 kcal), Water Slipping (1 of 7 days, avg 1.8 L).

## F-730: weight is a weekly check-in with one Update weight button (CTO decision after S01 close, 2026-12-13; builds on F-726/F-727)

CTA: the weight card on Goals has ONE full-width 44 px "Update weight" button (scale icon, wraps instead of truncating; "Update weight, check-in overdue" when overdue) that opens `WeightEntrySheet`: number prefilled with the last value, kg, date "Today", Save/Cancel, plausibility (20 to 300 kg), and "Is this right?" with "Yes, save" for a change over 3 kg. Home keeps a small "Update weight" link only when due (no chart there). Weekly lock: `lockInfo` (`src/utils/weightLog.js`): locked on days 0 to 6 after the last check-in (local dates), unlocked on day 7; next date text "Mon 21 Dec". The data layer (`saveCheckIn` in `weightStore.js`) rejects a NEW check-in inside the lock with `CheckInLockedError` ("Weight can be updated again on ...; to fix a mistake, edit your last check-in"); editing or deleting an existing entry is always allowed (History > Weight, and the card's "Fix last check-in" link, which opens the sheet on that entry). No check-in yet (first weigh-in, onboarding) is never locked; a profile weight with no log counts as the last check-in through the F-726 backfill. This supersedes F-726's "same day replaces" for new entries. `useGoals.save` checks the lock before saving a changed weight (toast instead of a half-saved profile). While locked: the CTA is disabled with the date beside it and the Fix link, the Weight box in the You card is disabled with the date and a Fix link to History > Weight, the goal weight card's Update weight link and the Home weight nudge are hidden or disabled (the only weight inputs in the app; Body and Settings have none). Card text: one status line chosen by state ("Keep it up" when fresh and locked, "Time for your weekly check-in" on day 7, "Weekly check-in is due: 9 days since your last weigh-in", "Check-in overdue: 3 weeks since your last weigh-in", or the wrong-way reason); the chart's "Add your next check-in next week" and the repeated overdue sentences are gone; the aria-label keeps the full sentence. Chart: one or two check-ins draw a compact chart (viewBox 92 high, about 96 px at 375), three or more 150 (about 160); the "Goal 65 kg" and latest labels sit in a right margin and never on the line, a dot or each other. Tests: `tests/weightLock.test.jsx` (12), `tests/weightChart.test.jsx`, `tests/goalTracker.test.js` weight cases updated. Catalogue: TC-GOAL-023 added, TC-HIST-022 updated. Live check: the weight card now reads 68.5 kg on 13 Dec, On track, "Keep it up", Update weight disabled, "Next check-in on Sun 20 Dec", Fix last check-in (a check-in dated today exists in the QA data); at 320 px nothing truncates.

## F-731: Weight history link on the You card (CTO decision after S01 close, 2026-12-13)

The Weight tile of the You card (`ProfileFields`, the one shared component; it is only used on Your goals, there is no Body or Settings copy) has a small "Weight history" link with a history icon, 44 px tall, aria-label "Open weight history", to `/history?filter=weight` (all check-ins, no day param) via `historyPath("weight")`. When the weight is locked (F-730) the link sits in the lock row next to "Next check-in on ..." and "Fix last check-in", once. The tile footer wraps under "Updated today" at 320 px. Opening it with pending edits goes through the existing leave guard ("Discard changes?"); Back from History returns with scroll (F-721). Tests in `tests/weightLock.test.jsx` (3).

## F-732: slipping goals are never hidden from Home (CTO decision after S01 close, 2026-12-13; changes F-716)

Cause of the CTO's screenshot: Water was slipping but snoozed ("Hide for a day"), so the deck was empty and "All caught up" contradicted the header. Now `planDeck` ignores snoozes and the seen window for slipping goals (stored snooze data is kept, harmless), so every slipping goal is a card at the front of the carousel in the existing severity order; `nextCheck` ignores slipping goals; Home slipping cards have no Hide button (other cards keep "Hide for 7 days"); the "Hide for a day" wording is gone; on the Goals page a slipping card shows no "Hidden from Home until ..." line or "Show on Home again" link (`groupGoalsForPage` reports `snoozedUntil: 0` for slipping). The "All caught up" slide is rendered only when no goal in the deck is slipping, so it never shows while the header names a slipping goal; with only Almost goals it stays, with the header summary ("5 of 9 on track · 3 almost") and the See all goals button. The badge, dots and arrows follow the cards shown. No reminder email reads the deck or snooze logic. Tests: `tests/goalSlippingHome.test.jsx` (3), `tests/goalTracker.test.js` (F-732 describe, F-716 snooze and caught-up tests updated). Catalogue: TC-HOME-016 and TC-GOAL-021 updated.

## F-733: Home Goal tracker header is the label plus one icon button (CTO decision after release, 2026-12-13)

Branch brought up to date first (fast-forward to origin/qa `e4c2b1c`, docs only). The summary line ("N of M on track · N almost · X slipping") is removed from the Home card; the Goals page keeps its own summary and explainer. The Home section label row (now drawn by the widget through `GoalHead`, registry flag `ownHeader`, so the label, the badge and the button share one row) holds "GOAL TRACKER" at the left and, right-aligned, the "N new" badge (only when there is a badge) and exactly one "See all goals" link to `/goals`: icon only below 640 px (44x44 tap area, `aria-label` and `title` "See all goals"), icon and text from 640 px. The F-717 CTA row is gone, and the All caught up slide no longer has its own button (the header one is always visible when goals exist). The card padding is tighter (`py-2`, no gap under the row) so a card starts right under the label row; slipping goals always shown (F-732) and All caught up only when nothing slips are unchanged. Loading, set-your-goals and empty states keep the label row. Tests: `tests/goalCarousel.test.jsx` (F-716/F-717/F-723 header tests rewritten as F-733), `tests/goalSlippingHome.test.jsx`. Catalogue: the F-722/F-723 scenario's Home header text updated. Note: the dev server on :5174 now runs from the main checkout, so F-733 shows there after this branch is merged; I verified in a private server on :5175 only that the label row renders (empty guest data).

## F-734: Goals page redesign, collapsed state with life (CTO design request after release, 2026-12-13)

Before: big heading, a grey sentence, an underlined "What do these mean?" link, then collapsed groups that were only a chevron, a grey caps label and a grey names line, with a lot of empty space. After: (1) a hero card (`GoalHero`): a ring made of the states (green on track, amber almost, red slipping, grey the rest; draws itself in once, no animation with reduced motion), "5/9 on track" in the middle, one friendly sentence naming the worst slipping goal ("Water needs you today"), a small legend, (no info button: see the removal note below); the ring has a text equivalent ("5 of 9 goals on track, 2 almost, 2 slipping"). (2) Each group is a card with a left accent bar, a state icon in a tinted circle (alert triangle, dashed ring, check, sparkle, clock, hourglass, trophy), the heading without a count (F-724) and a chevron that turns; while collapsed it shows wrapping goal chips (area icon in its Home colour, name, tiny value "1/7", "2/4", "68.5 kg", a state dot, 44 px tap area, full aria-label such as "Water, Slipping, 1/7. Open"); tapping a chip opens that group at that goal, scrolls and focuses the card (not saved, same logic as the deep link). Expanding fades the cards in; all motion has a `motion-reduce` guard. Spacing is a 12 px rhythm. F-728 order, remembered toggles, deep links and the expanded cards are unchanged. New: `GoalHero.jsx`, `utils/goalLook.js` (icons and colours), `chipMini`, `heroLabel`, `heroSentence`. Tests: `tests/goalHero.test.jsx` (6), `tests/goalGroups.test.jsx` (chips, icons, chip tap). Catalogue: TC-GOAL-012 updated. On the CTO's data the page now shows: hero 5/9 with a ring (green 5, amber 2, red 2), "Water needs you today"; Needs attention with chips Water 1/7 and Training 2/4; Almost there with Mind 3/7 and Omega-3 2/4; On track with Calories 4/7, Weight 68.5 kg, Supplements 1/1, Saturated fat 1/2, Sugar 2/2. Checked in the browser at 375 and 320 px in the app's dark theme; light theme uses the paired classes and is covered by the tests only. Screenshots were not saved. The dev server on :5174 does serve this worktree (it serves the F-733 and F-734 code).

**F-734 addendum, "What the states mean" sheet removed (CTO, after release: "we do not need this").** `GoalStatesSheet.jsx`, its "What do these mean?" link, the planned (i) button on the hero, `STATE_LINES` and the sheet's tests are deleted; no other entry point existed (Home, empty states and chips never opened it). The rules themselves stay: the threshold table (F-722 + F-723: target goals on track at 70% or more of logged days, almost 50 to 69%, slipping below 50%; limits on track when the average is at or under the limit and at least half the days are under, almost when the average is over by up to 10% or fewer than half the days are under, slipping when over by more than 10% or under on fewer than a third of the days; training by pace, one behind with the rest fitting is almost, two behind or not fitting is slipping; judged from the first finished day, one day alone never slips, F-729) is still written in the comment block at the top of `src/utils/goalTracker.js`, and the one-line reason on non-green cards stays (it explains the card, it never pointed at the sheet). New tests assert the component file is gone and no "What do these mean?" text or dialog exists. Catalogue: TC-GOAL-021 and TC-GOAL-012 updated.

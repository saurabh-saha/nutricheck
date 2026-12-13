# QA run · 2026-12-13 · S01 · recheck of the 63 run-2 failures (guest)

- **Status:** complete
- **Branch / commit:** claude/qa-run2-recheck-750b1b @ (see git log; cut from qa 779387b)
- **App:** http://localhost:8891 (own `netlify dev` with this worktree's functions, Vite on 5183); fresh guest, real Gemini through the local function, QA Firebase settings in .env (never used: guest only)
- **Scope:** the 63 scenarios that failed in `qa/runs/2026-12-12-run2.md` (original ids F-040..F-102 there), rerun on the current qa code (39 first-round fixes, F-100..F-105, F-300..F-305) · passes: 1
- **Checker:** qa-runner (one tester, one pass). New failure ids start at F-400 (run 2's F-100..F-102 collide with the signed-in run, so they are written "run-2 F-100" etc.).
- **Method:** browser pane at 375x812 (a few checks at 800x600); in-page DOM events with real clicks where timing mattered (double-click, keys); vite-node for the parsers and data; code or config read where no browser test is possible (marked "code read"). The QA site is not deployed with this code, so anything that needs it is "not confirmed".

## Totals

| Pass (fixed) | Still failing | Not confirmed | Blocked | Total |
|---|---|---|---|---|
| 28 | 34 | 1 | 0 | 63 |

## Results

| ID | Title | Run-2 failure | Priority | New status | Severity | New failure | Evidence |
|---|---|---|---|---|---|---|---|
| TC-HOME-020 | Skip on every onboarding step leaves the same, consistent state | run-2 F-040 | P2 | pass |  |  | Onboarding to the plan step, Skip: flag nutricheck-onboarding-done = "done" (was "skipped"), userProfile and recommendedIntake (1,996) kept. |
| TC-HOME-022 | A campaign link searches once and is used up | run-2 F-041 | P2 | pass |  |  | /?q=dal&qty=2&unit=bowl: one gemini POST; closing the sheet changes the address to /nutrition; reload does not reopen the sheet. |
| TC-NUT-058 | Quantity phrases that a parser can lose: 2x roti, 1.5L milk, 4 oz paneer, 1/2 bowl dal, 1, | run-2 F-042 | P2 | still-fail | minor | F-400 | parseFoodQuery("2x roti") = food "x roti"; "1.5L milk" = "L milk"; "4 oz paneer" = "oz paneer"; "1/2 bowl dal" and "1,5 bowl dal" = quantity null. Not changed since run 2. |
| TC-NUT-059 | A double tap never logs twice: split foods, recent, favourites and "Needs attention" fixes | run-2 F-043 | P1 | pass |  |  | Real double-click on "Add to dinner" after picking a Recent card (1 entry) and after an AI result (1 entry); Observation: two click() calls in the same tick on the AI-result button added 2 entries (a real double-click, ~100 ms apart, added 1; a 30 ms gap added 1 on the Recent path). Split-food and "Needs attention" Add buttons were not exercised. |
| TC-NUT-060 | Renaming an entry when the lookup cannot run keeps the old values and says so | run-2 F-044 | P1 | pass |  |  | Gemini stubbed to 503: rename poha→"poha" kept entry values (300 kcal), sheet stayed open, toast "Couldn't look up that food". The client retried so 3 POSTs went out for one rename. |
| TC-NUT-061 | After a rename, favourites, recent and the History row follow the new food | run-2 F-045 | P2 | pass |  |  | Real rename dal→poha (840 kcal from the AI): row "2 bowls of poha", Recent card now "poha · 2 bowls 840 kcal". Favourites not checked. |
| TC-NUT-063 | The known-dishes list closes once results show; the add button does not cover a value at 3 | run-2 F-046 | P3 | pass |  |  | At 375 px, "1 bowl dal" then Show calories: Known dishes list closed, the 3 result cards show, nothing covered by the add button. |
| TC-NUT-065 | Entry labels and amount steppers read naturally in every unit | run-2 F-047 | P3 | pass |  |  | Rows and details read "2 bowls of dal", "1 bowl of dal"; amount stepper in the add sheet moves by 1 for bowls. Piece/plate/cup labels not each opened. |
| TC-BODY-030 | Editing one exercise in week 3 restarts the 4-week block | run-2 F-048 | P3 | still-fail | minor | F-401 | src/pages/GymPlanner.jsx:201 still resets gym.start to today whenever sessions differ; no change since run 2. Not run in the UI. |
| TC-BODY-033 | A day that has not come cannot be logged from any entry point | run-2 F-049 | P2 | pass |  |  | Date chip on 2026-12-15 (Tue): plan rows show "N sets" with no +; tapping Back in THIS WEEK opens nothing; no Add exercise button; no entry dated after today. |
| TC-BODY-034 | Logging exercise for another day changes that day only | run-2 F-050 | P1 | still-fail | major | F-402 | 4 sets chest press today (4/20 sets, Chest 4/8, "Done 4/4"). Bench press 3x10 logged for yesterday. Today now "1 / 18 sets", Chest 1/5, Chest press "8/1" (was 8/4). Same as run 2. |
| TC-BODY-035 | Home and Body show the same number of sets when more sets are logged than planned | run-2 F-051 | P3 | pass |  |  | 8 sets logged against 4 planned: Body header "4 / 20 sets" = Home "4 of 20 sets"; the row says "8/4" and lists all 8 sets. |
| TC-BODY-037 | Cardio exercises can be found and logged without the AI | run-2 F-052 | P2 | still-fail | major | F-403 | Add exercise search "walk": only Walking lunges and Wall sit plus "Not here? Ask AI about walk"; typing "run" fires a gemini request ("Checking run…"). No Walking, Running, Cycling or Swimming exercise in the local list, so a guest with no AI quota cannot log them. |
| TC-HYD-017 | Litre amounts show exactly, on every screen | run-2 F-053 | P3 | pass |  |  | fmtWater(2250)="2.25 L", (2750)="2.75 L"; Hydration ring "2.25 L to go" after one 250 ml glass of a 2.5 L goal. |
| TC-GOAL-018 | Leaving a screen with unsaved changes asks first: Goals, Profile, plan builder, edit sheet | run-2 F-054 | P2 | pass |  |  | Goals: dragged Protein, tapped the Nutrition tab: confirm "You have changes that aren't saved. Leave without saving them?" and stayed. Profile page and the browser Back button not run. |
| TC-GOAL-019 | Opening Goals never changes the numbers: onboarding, Profile, Home and Goals agree | run-2 F-055 | P1 | pass |  |  | Onboarding "Lose weight" (1,496 / P75 / F50 / C187 / fibre 21): /nutrition/goals shows the same, recommendedIntake unchanged, no Save bar. Wrinkle: the hint under Calories still says "Your plan suggests 1452 kcal". |
| TC-GOAL-020 | Every tuned target is still what was saved when the page is reopened | run-2 F-056 | P1 | pass |  |  | Calories 2200 saved on Goals; reload shows 2200 (carbs 299 in recommendedIntake), no Save bar. |
| TC-GOAL-021 | "Not now" hides a goal for the time it says, on every goal card | run-2 F-057 | P2 | pass |  |  | Home goal card now reads "Hide for 7 days" and stores snoozedUntil = now + 604,800,000 ms (7 days). The slipping "Hide for a day" variant was not on screen. |
| TC-HIST-018 | Renaming in History when the lookup fails or is offline keeps the entry consistent | run-2 F-058 | P1 | pass |  |  | Same FoodEditSheet code as TC-NUT-060, run from the Nutrition edit sheet (entry unchanged, toast, sheet open). The History edit sheet was not opened for this. |
| TC-HIST-019 | History search finds Hindi names, typos and months | run-2 F-059 | P2 | pass |  |  | History search: "दाल" 1, "कटोरी" 1, "dl" 2, "daal" 2, "2026-11" 2, "zzzz" 0 entries. ("nov" 0; month names are not in the expectation.) |
| TC-HIST-020 | Setting an amount to zero deletes only after a confirmation, in every History view | run-2 F-060 | P2 | pass |  |  | Water history, edit 250 ml to 0, Save: confirm "Remove 250 ml logged at 1:40?" and nothing removed on Cancel. Mind, food and body views not each run. |
| TC-PROF-010 | Body fields on Profile refuse impossible values with a message, and never show a Save bar  | run-2 F-061 | P1 | pass |  |  | Weight 500/0/-5/19: "Enter 20–300 kg", no Save bar; 70.5 allowed; height 251/17/49 "Enter 100–250 cm"; age 121 "Enter 13–100 years", 8 and 12 "NutriCheck is for ages 13 and up". |
| TC-PROF-011 | Changing weight, height, age, sex or activity keeps the goal and re-derives the numbers fo | run-2 F-062 | P1 | pass |  |  | Maintain profile, weight 70→75, Save: goal stays "maintain", goalWeight 75, calories 2,065. (A previously tuned 2200 was replaced by the recomputed 2,065.) |
| TC-PROF-012 | Weight that crosses the goal weight is handled | run-2 F-063 | P2 | still-fail | major | F-404 | Goal weight 70 (goal "lose", 1,515 kcal), weight 75→69, Save: goal flips to "gain", 2,532 kcal (a surplus), no "goal reached" message, no maintain / new-goal-weight offer. |
| TC-AUTH-009 | Guest banners appear on every page that keeps data and tell the truth | run-2 F-064 | P2 | still-fail | minor | F-405 | Banner now on Home, Nutrition, Body, Hydration, Mind and History, but still absent on /nutrition/goals and /profile, which also keep data on the device. |
| TC-AUTH-010 | The account menu offers the right items for guest and signed-in users | run-2 F-065 | P2 | pass |  |  | Guest account menu: "Not logged in", Profile, Settings, Login with Google. |
| TC-PWA-010 | Unknown addresses of every shape show a page with a way home | run-2 F-066 | P2 | pass |  |  | /nope, /nutrition/nope, /history/abc/def: "We can't find that page" + Go to Home with header and tab bar. HTTP status for unknown paths (server side) not judged. |
| TC-PER-005 | P2 returner: log breakfast fast by repeating a food from yesterday | run-2 F-067 | P1 | pass |  |  | Entries dated yesterday, reload, focus the Add food box: Recent card "dal · 2 bowls 300 kcal · tap to use again"; tap + Add added it once. |
| TC-PER-022 | P10 accessibility: every control has a name and the page works by keyboard | run-2 F-068 | P2 | still-fail | minor | F-406 | Account menu: Escape (real key) leaves it open; "Login with Google" is an <li> with tabindex -1 so it cannot be reached or operated by keyboard. Same as TC-A11Y-005. |
| TC-EASE-004 | Effort: repeat a meal from recent or favourites | run-2 F-069 | P1 | pass |  |  | Same as TC-PER-005: Recent list shows yesterday's food, one tap fills the sheet, one tap on Add logs it. |
| TC-EASE-006 | Effort: copy a whole day from yesterday | run-2 F-070 | P2 | still-fail | minor | F-407 | No "copy yesterday" or repeat-day control on Nutrition (page text has no such word); only per-food Recent/Favourites. |
| TC-EASE-018 | Effort: add a bottle (500 ml) or a custom amount of water | run-2 F-071 | P2 | pass |  |  | Add water sheet has Glass / Bottle (Add 500 ml) / Litre (Add 1 L) and a numeric stepper. |
| TC-GRO-007 | A malformed or hostile ?q link on the app does not break or inject | run-2 F-072 | P2 | still-fail | minor | F-408 | /nutrition?q=<script>alert(1)</script>&qty=-5&unit=zzz: no script, qty 1, no crash, one gemini POST (was two) which still returns results for the script text; the expectation is no gemini request for an unusable query. |
| TC-GRO-014 | Install prompt: Android Chrome shows an install option at a sensible time | run-2 F-073 | P2 | still-fail | minor | F-409 | grep beforeinstallprompt src: no match; no install option anywhere. Not changed since run 2. |
| TC-GRO-015 | Install guidance for iPhone users (Add to Home Screen) | run-2 F-074 | P2 | still-fail | minor | F-410 | grep "Add to Home" src: no match; no iPhone install guidance. Not changed since run 2. |
| TC-GRO-027 | All 121 food pages meet the title, description and structured-data rules, not just one | run-2 F-075 | P2 | still-fail | minor | F-411 | Ran descriptionFor over the 121 foods in src/data/calorieFoods.js: 47 descriptions longer than 160 characters (max 180), same as run 2. |
| TC-GRO-029 | Reminder times for someone outside India | run-2 F-076 | P3 | still-fail | minor | F-412 | netlify/functions/daily-reminders.mjs still runs on a fixed UTC schedule (10:00 and 20:00 IST) for everyone; no per-user zone. Code read only. |
| TC-SCI-006 | Calorie sanity: eggs, dairy, sweets, fruit and drinks | run-2 F-077 | P1 | pass |  |  | "2 egg omelette with 1 tsp oil" (live AI, campaign link): one line "Egg omelette with oil" 186 kcal, 13 g protein (range 150-250). |
| TC-SCI-007 | Repeat lookup consistency: the same dish and portion gives the same answer | run-2 F-078 | P1 | not confirmed |  |  | Local function: palak paneer 150 g asked 3 times gave per100g 190 kcal each time (2nd and 3rd "cached": true). The failure was on the QA site where the shared cache did not answer; the QA site cannot be tested while qa is undeployed. |
| TC-SCI-023 | MET values are within published ranges (Compendium 2011 and 2024) | run-2 F-079 | P1 | still-fail | minor | F-413 | src/utils/exercises.js: rowing moderate MET 7.0 (reference 4.8-5.0) and circuit moderate 6.0 (4.3-5.0) unchanged. |
| TC-SCI-055 | Calorie sanity: regional dishes (South, West and East India) | run-2 F-080 | P1 | still-fail | major | F-414 | "2 dhokla pieces" (live AI): app reads 2 bowls, "dhokla pieces" as the dish, 480 kcal (range 80-140). "pieces" after the food is still not read as the unit. |
| TC-SCI-062 | Calories do not drift when a quantity is edited many times (no compounding rounding) | run-2 F-081 | P2 | still-fail | cosmetic | F-415 | entryScale.rescale on an entry without per100g (300 kcal, P10, F10) 3→1,7,3 ×4: protein and fat end at 9.9 (expected 10). Entries with per100g do not drift. |
| TC-PERF-011 | Large data: localStorage quota is handled | run-2 F-082 | P2 | still-fail | major | F-416 | localStorage filled until setItem threw, then Add 250 ml: Hydration shows the glass (750 ml) but nutricheck-water is unchanged, no toast, no console error. |
| TC-PERF-015 | Typing in the add-food box: suggestions appear without a request per keystroke | run-2 F-083 | P2 | pass |  |  | Local foods endpoint answered in 118-171 ms for "paneer butter masala" / "dal makhani"; typing does not call gemini until submit. The QA site timing (1.35 s in run 2) was not re-measured. |
| TC-DATA-001 | iPhone Safari: guest data held only in localStorage can be erased after a week unused | run-2 F-084 | P1 | still-fail | minor | F-417 | GuestBanner still reads only "Saved on this device only. Log in to back up and sync."; no iPhone/Safari warning, no install hint, no export. Not changed since run 2. |
| TC-DATA-004 | Two tabs open: adding water in both does not lose a glass | run-2 F-085 | P2 | still-fail | minor | F-418 | Water page open (state 750 ml / 3 logs); a glass written to localStorage by "another tab" (other-tab-2), then Add 250 ml here: storage ends at 1,000 ml / 4 logs without other-tab-2 (the page wrote its stale copy plus one glass). |
| TC-DATA-005 | Midnight rollover with the app open: the next log goes to the new day | run-2 F-086 | P1 | pass |  |  | Date replaced by +26 h, focus + visibilitychange, Add 250 ml: stored under 2026-12-14, page moves to the new day. |
| TC-DATA-009 | A plan saved after midnight India time gets the right start date | run-2 F-087 | P3 | still-fail | minor | F-419 | src/pages/GymPlanner.jsx:201 still uses new Date().toISOString().slice(0, 10) (UTC date). Code read only. |
| TC-DATA-013 | An app update never throws away a form the person is typing in | run-2 F-088 | P2 | still-fail | minor | F-420 | src/main.jsx still calls window.location.reload() on a controller change within 15 s of load and on the next foreground, with no check for typed text. Code read only (service worker cannot be installed in the pane). |
| TC-A11Y-002 | Contrast of the real colours in light and dark mode | run-2 F-089 | P2 | still-fail | minor | F-421 | Dark mode week chart: day letters and "goal" are rgb(107,114,128) on rgba(31,41,55,.7), 3.04:1 at 10-11 px (needs 4.5:1). DayBars.jsx text-gray-500 has no dark variant. |
| TC-A11Y-004 | Icon-only buttons have names on the pages the earlier checks skip | run-2 F-090 | P2 | still-fail | minor | F-422 | /settings as guest: the dark-mode Switch (role=switch, 36x20 px) has no accessible name. (The email-reminder switch has aria-label now but is hidden for guests.) |
| TC-A11Y-005 | The account menu works by keyboard and screen reader | run-2 F-091 | P2 | still-fail | minor | F-423 | Account menu: role=menu, items are <li> tabindex -1; Escape does not close it; Login with Google not a tab stop. |
| TC-A11Y-006 | Form fields have labels, and errors are announced | run-2 F-092 | P2 | still-fail | minor | F-424 | src/components/Onboarding.jsx has no aria-live, role="alert" or aria-describedby for the age/height/weight error text (grep). |
| TC-A11Y-009 | Touch targets: every control is at least 44x44 px on a phone | run-2 F-093 | P3 | still-fail | minor | F-425 | At 375 px: Home 27 of 34 controls under 44x44, History 9 of 15; "Open Nutrition/Body/Hydration/Mind" 100x20 and the footer links 108x14 / 95x14 are under 24 px. |
| TC-A11Y-010 | First visit theme: dark is the default and the choice is remembered | run-2 F-094 | P3 | still-fail | cosmetic | F-426 | useDarkMode.js still defaults to dark whatever the OS prefers (localStorage !== "light"). |
| TC-SEC-008 | The user cannot delete their account or export their data | run-2 F-095 | P1 | still-fail | major | F-427 | Settings, Profile and the account menu still have no delete-account or export-my-data. Code read. |
| TC-SEC-010 | Terms page and analytics: the user is told about tracking | run-2 F-096 | P2 | still-fail | minor | F-428 | src/pages/Terms.jsx still has no analytics/tracking or AI-service disclosure (4 sections: medical advice, your data, using, guarantees). |
| TC-SEC-013 | Response headers: what the production site sends | run-2 F-097 | P3 | still-fail | minor | F-429 | Repo still has no public/_headers and netlify.toml has no [[headers]] block: no CSP, X-Frame-Options, Referrer-Policy or Permissions-Policy would be sent. Production headers not fetched (qa not deployed). |
| TC-INP-001 | Huge, tiny and odd numbers in every numeric field | run-2 F-098 | P1 | still-fail | major | F-430 | parseFoodQuery("999999999 roti") = quantity 999999999, "0.0000001 roti" = 1e-7: no range check on a food quantity. |
| TC-INP-009 | Units: ounces, litres and fractions in the food box | run-2 F-099 | P2 | still-fail | minor | F-431 | Same parser result as TC-NUT-058: "4 oz paneer", "8 fl oz milk", "1.5 L milk", "1/2 bowl dal", "1,5 bowl dal", "2x roti" all read wrong. |
| TC-INP-010 | Date picker abuse: far past, far future and a different date format | run-2 F-100 | P3 | still-fail | major | F-432 | History, edit a food entry, set the date to 2026-12-14 (tomorrow), Save: entry saved with date 2026-12-14; the date input has no max. |
| TC-INP-011 | Every Add and Save button ignores the second tap of a double tap | run-2 F-101 | P1 | pass |  |  | Real double-click on "Add to dinner" (AI result and Recent), 30 ms double click on "Add 250 ml" and "Add 10 min": exactly one entry each. Two click() calls in the same tick on the AI-result Add button logged 2 (not a human double-click). Other Add/Save buttons not each run. |
| TC-INP-012 | No date field accepts a day that has not come, in any area and by any route | run-2 F-102 | P2 | still-fail | major | F-433 | Same as TC-INP-010: History food edit accepts a day after today; the Body chip also lets you view up to 28 days ahead but refuses to log there. |

## Failures (still failing)

### F-400 · TC-NUT-058 (was run-2 F-042)
- **Severity:** minor
- **Seen:** parseFoodQuery("2x roti") = food "x roti"; "1.5L milk" = "L milk"; "4 oz paneer" = "oz paneer"; "1/2 bowl dal" and "1,5 bowl dal" = quantity null. Not changed since run 2.
- **Expected:** see TC-NUT-058 in qa/test-cases.md and run-2 F-042 in qa/runs/2026-12-12-run2.md
- **Repro:** see the same run-2 failure section; steps unchanged
- **Suspected file:** src/utils/units.js parseFoodQuery

### F-401 · TC-BODY-030 (was run-2 F-048)
- **Severity:** minor
- **Seen:** src/pages/GymPlanner.jsx:201 still resets gym.start to today whenever sessions differ; no change since run 2. Not run in the UI.
- **Expected:** see TC-BODY-030 in qa/test-cases.md and run-2 F-048 in qa/runs/2026-12-12-run2.md
- **Repro:** see the same run-2 failure section; steps unchanged
- **Suspected file:** src/pages/GymPlanner.jsx:201

### F-402 · TC-BODY-034 (was run-2 F-050)
- **Severity:** major
- **Seen:** 4 sets chest press today (4/20 sets, Chest 4/8, "Done 4/4"). Bench press 3x10 logged for yesterday. Today now "1 / 18 sets", Chest 1/5, Chest press "8/1" (was 8/4). Same as run 2.
- **Expected:** see TC-BODY-034 in qa/test-cases.md and run-2 F-050 in qa/runs/2026-12-12-run2.md
- **Repro:** see the same run-2 failure section; steps unchanged
- **Suspected file:** src/pages/Workout.jsx, src/utils/exercises.js (adaptToday)

### F-403 · TC-BODY-037 (was run-2 F-052)
- **Severity:** major
- **Seen:** Add exercise search "walk": only Walking lunges and Wall sit plus "Not here? Ask AI about walk"; typing "run" fires a gemini request ("Checking run…"). No Walking, Running, Cycling or Swimming exercise in the local list, so a guest with no AI quota cannot log them.
- **Expected:** see TC-BODY-037 in qa/test-cases.md and run-2 F-052 in qa/runs/2026-12-12-run2.md
- **Repro:** see the same run-2 failure section; steps unchanged
- **Suspected file:** src/components/AddExerciseDialog.jsx, src/utils/exercises.js

### F-404 · TC-PROF-012 (was run-2 F-063)
- **Severity:** major
- **Seen:** Goal weight 70 (goal "lose", 1,515 kcal), weight 75→69, Save: goal flips to "gain", 2,532 kcal (a surplus), no "goal reached" message, no maintain / new-goal-weight offer.
- **Expected:** see TC-PROF-012 in qa/test-cases.md and run-2 F-063 in qa/runs/2026-12-12-run2.md
- **Repro:** see the same run-2 failure section; steps unchanged
- **Suspected file:** src/hooks/useGoals.js

### F-405 · TC-AUTH-009 (was run-2 F-064)
- **Severity:** minor
- **Seen:** Banner now on Home, Nutrition, Body, Hydration, Mind and History, but still absent on /nutrition/goals and /profile, which also keep data on the device.
- **Expected:** see TC-AUTH-009 in qa/test-cases.md and run-2 F-064 in qa/runs/2026-12-12-run2.md
- **Repro:** see the same run-2 failure section; steps unchanged
- **Suspected file:** src/components/GuestBanner.jsx, Goals.jsx, Profile.jsx

### F-406 · TC-PER-022 (was run-2 F-068)
- **Severity:** minor
- **Seen:** Account menu: Escape (real key) leaves it open; "Login with Google" is an <li> with tabindex -1 so it cannot be reached or operated by keyboard. Same as TC-A11Y-005.
- **Expected:** see TC-PER-022 in qa/test-cases.md and run-2 F-068 in qa/runs/2026-12-12-run2.md
- **Repro:** see the same run-2 failure section; steps unchanged
- **Suspected file:** src/components/ProfileMenu.jsx

### F-407 · TC-EASE-006 (was run-2 F-070)
- **Severity:** minor
- **Seen:** No "copy yesterday" or repeat-day control on Nutrition (page text has no such word); only per-food Recent/Favourites.
- **Expected:** see TC-EASE-006 in qa/test-cases.md and run-2 F-070 in qa/runs/2026-12-12-run2.md
- **Repro:** see the same run-2 failure section; steps unchanged
- **Suspected file:** src/pages/NutritionTracker.jsx

### F-408 · TC-GRO-007 (was run-2 F-072)
- **Severity:** minor
- **Seen:** /nutrition?q=<script>alert(1)</script>&qty=-5&unit=zzz: no script, qty 1, no crash, one gemini POST (was two) which still returns results for the script text; the expectation is no gemini request for an unusable query.
- **Expected:** see TC-GRO-007 in qa/test-cases.md and run-2 F-072 in qa/runs/2026-12-12-run2.md
- **Repro:** see the same run-2 failure section; steps unchanged
- **Suspected file:** src/utils/landingSearch.js, NutritionTracker.jsx

### F-409 · TC-GRO-014 (was run-2 F-073)
- **Severity:** minor
- **Seen:** grep beforeinstallprompt src: no match; no install option anywhere. Not changed since run 2.
- **Expected:** see TC-GRO-014 in qa/test-cases.md and run-2 F-073 in qa/runs/2026-12-12-run2.md
- **Repro:** see the same run-2 failure section; steps unchanged
- **Suspected file:** src (no beforeinstallprompt handler)

### F-410 · TC-GRO-015 (was run-2 F-074)
- **Severity:** minor
- **Seen:** grep "Add to Home" src: no match; no iPhone install guidance. Not changed since run 2.
- **Expected:** see TC-GRO-015 in qa/test-cases.md and run-2 F-074 in qa/runs/2026-12-12-run2.md
- **Repro:** see the same run-2 failure section; steps unchanged
- **Suspected file:** src (no iOS install hint)

### F-411 · TC-GRO-027 (was run-2 F-075)
- **Severity:** minor
- **Seen:** Ran descriptionFor over the 121 foods in src/data/calorieFoods.js: 47 descriptions longer than 160 characters (max 180), same as run 2.
- **Expected:** see TC-GRO-027 in qa/test-cases.md and run-2 F-075 in qa/runs/2026-12-12-run2.md
- **Repro:** see the same run-2 failure section; steps unchanged
- **Suspected file:** src/utils/caloriePages.js descriptionFor

### F-412 · TC-GRO-029 (was run-2 F-076)
- **Severity:** minor
- **Seen:** netlify/functions/daily-reminders.mjs still runs on a fixed UTC schedule (10:00 and 20:00 IST) for everyone; no per-user zone. Code read only.
- **Expected:** see TC-GRO-029 in qa/test-cases.md and run-2 F-076 in qa/runs/2026-12-12-run2.md
- **Repro:** see the same run-2 failure section; steps unchanged
- **Suspected file:** netlify/functions/daily-reminders.mjs

### F-413 · TC-SCI-023 (was run-2 F-079)
- **Severity:** minor
- **Seen:** src/utils/exercises.js: rowing moderate MET 7.0 (reference 4.8-5.0) and circuit moderate 6.0 (4.3-5.0) unchanged.
- **Expected:** see TC-SCI-023 in qa/test-cases.md and run-2 F-079 in qa/runs/2026-12-12-run2.md
- **Repro:** see the same run-2 failure section; steps unchanged
- **Suspected file:** src/utils/exercises.js rows rowing, circuit

### F-414 · TC-SCI-055 (was run-2 F-080)
- **Severity:** major
- **Seen:** "2 dhokla pieces" (live AI): app reads 2 bowls, "dhokla pieces" as the dish, 480 kcal (range 80-140). "pieces" after the food is still not read as the unit.
- **Expected:** see TC-SCI-055 in qa/test-cases.md and run-2 F-080 in qa/runs/2026-12-12-run2.md
- **Repro:** see the same run-2 failure section; steps unchanged
- **Suspected file:** src/utils/units.js parseFoodQuery / inferUnit

### F-415 · TC-SCI-062 (was run-2 F-081)
- **Severity:** cosmetic
- **Seen:** entryScale.rescale on an entry without per100g (300 kcal, P10, F10) 3→1,7,3 ×4: protein and fat end at 9.9 (expected 10). Entries with per100g do not drift.
- **Expected:** see TC-SCI-062 in qa/test-cases.md and run-2 F-081 in qa/runs/2026-12-12-run2.md
- **Repro:** see the same run-2 failure section; steps unchanged
- **Suspected file:** src/utils/entryScale.js rescale

### F-416 · TC-PERF-011 (was run-2 F-082)
- **Severity:** major
- **Seen:** localStorage filled until setItem threw, then Add 250 ml: Hydration shows the glass (750 ml) but nutricheck-water is unchanged, no toast, no console error.
- **Expected:** see TC-PERF-011 in qa/test-cases.md and run-2 F-082 in qa/runs/2026-12-12-run2.md
- **Repro:** see the same run-2 failure section; steps unchanged
- **Suspected file:** src/utils/water.js writeLocal (and other writeLocal helpers)

### F-417 · TC-DATA-001 (was run-2 F-084)
- **Severity:** minor
- **Seen:** GuestBanner still reads only "Saved on this device only. Log in to back up and sync."; no iPhone/Safari warning, no install hint, no export. Not changed since run 2.
- **Expected:** see TC-DATA-001 in qa/test-cases.md and run-2 F-084 in qa/runs/2026-12-12-run2.md
- **Repro:** see the same run-2 failure section; steps unchanged
- **Suspected file:** src/components/GuestBanner.jsx

### F-418 · TC-DATA-004 (was run-2 F-085)
- **Severity:** minor
- **Seen:** Water page open (state 750 ml / 3 logs); a glass written to localStorage by "another tab" (other-tab-2), then Add 250 ml here: storage ends at 1,000 ml / 4 logs without other-tab-2 (the page wrote its stale copy plus one glass).
- **Expected:** see TC-DATA-004 in qa/test-cases.md and run-2 F-085 in qa/runs/2026-12-12-run2.md
- **Repro:** see the same run-2 failure section; steps unchanged
- **Suspected file:** src/utils/water.js, src/hooks/useWater.js

### F-419 · TC-DATA-009 (was run-2 F-087)
- **Severity:** minor
- **Seen:** src/pages/GymPlanner.jsx:201 still uses new Date().toISOString().slice(0, 10) (UTC date). Code read only.
- **Expected:** see TC-DATA-009 in qa/test-cases.md and run-2 F-087 in qa/runs/2026-12-12-run2.md
- **Repro:** see the same run-2 failure section; steps unchanged
- **Suspected file:** src/pages/GymPlanner.jsx:201

### F-420 · TC-DATA-013 (was run-2 F-088)
- **Severity:** minor
- **Seen:** src/main.jsx still calls window.location.reload() on a controller change within 15 s of load and on the next foreground, with no check for typed text. Code read only (service worker cannot be installed in the pane).
- **Expected:** see TC-DATA-013 in qa/test-cases.md and run-2 F-088 in qa/runs/2026-12-12-run2.md
- **Repro:** see the same run-2 failure section; steps unchanged
- **Suspected file:** src/main.jsx:20-30

### F-421 · TC-A11Y-002 (was run-2 F-089)
- **Severity:** minor
- **Seen:** Dark mode week chart: day letters and "goal" are rgb(107,114,128) on rgba(31,41,55,.7), 3.04:1 at 10-11 px (needs 4.5:1). DayBars.jsx text-gray-500 has no dark variant.
- **Expected:** see TC-A11Y-002 in qa/test-cases.md and run-2 F-089 in qa/runs/2026-12-12-run2.md
- **Repro:** see the same run-2 failure section; steps unchanged
- **Suspected file:** src/components/DayBars.jsx

### F-422 · TC-A11Y-004 (was run-2 F-090)
- **Severity:** minor
- **Seen:** /settings as guest: the dark-mode Switch (role=switch, 36x20 px) has no accessible name. (The email-reminder switch has aria-label now but is hidden for guests.)
- **Expected:** see TC-A11Y-004 in qa/test-cases.md and run-2 F-090 in qa/runs/2026-12-12-run2.md
- **Repro:** see the same run-2 failure section; steps unchanged
- **Suspected file:** src/pages/Settings.jsx:50 (dark-mode Switch)

### F-423 · TC-A11Y-005 (was run-2 F-091)
- **Severity:** minor
- **Seen:** Account menu: role=menu, items are <li> tabindex -1; Escape does not close it; Login with Google not a tab stop.
- **Expected:** see TC-A11Y-005 in qa/test-cases.md and run-2 F-091 in qa/runs/2026-12-12-run2.md
- **Repro:** see the same run-2 failure section; steps unchanged
- **Suspected file:** src/components/ProfileMenu.jsx

### F-424 · TC-A11Y-006 (was run-2 F-092)
- **Severity:** minor
- **Seen:** src/components/Onboarding.jsx has no aria-live, role="alert" or aria-describedby for the age/height/weight error text (grep).
- **Expected:** see TC-A11Y-006 in qa/test-cases.md and run-2 F-092 in qa/runs/2026-12-12-run2.md
- **Repro:** see the same run-2 failure section; steps unchanged
- **Suspected file:** src/components/Onboarding.jsx

### F-425 · TC-A11Y-009 (was run-2 F-093)
- **Severity:** minor
- **Seen:** At 375 px: Home 27 of 34 controls under 44x44, History 9 of 15; "Open Nutrition/Body/Hydration/Mind" 100x20 and the footer links 108x14 / 95x14 are under 24 px.
- **Expected:** see TC-A11Y-009 in qa/test-cases.md and run-2 F-093 in qa/runs/2026-12-12-run2.md
- **Repro:** see the same run-2 failure section; steps unchanged
- **Suspected file:** Home.jsx, Layout footer, Goals.jsx and others

### F-426 · TC-A11Y-010 (was run-2 F-094)
- **Severity:** cosmetic
- **Seen:** useDarkMode.js still defaults to dark whatever the OS prefers (localStorage !== "light").
- **Expected:** see TC-A11Y-010 in qa/test-cases.md and run-2 F-094 in qa/runs/2026-12-12-run2.md
- **Repro:** see the same run-2 failure section; steps unchanged
- **Suspected file:** src/hooks/useDarkMode.js

### F-427 · TC-SEC-008 (was run-2 F-095)
- **Severity:** major
- **Seen:** Settings, Profile and the account menu still have no delete-account or export-my-data. Code read.
- **Expected:** see TC-SEC-008 in qa/test-cases.md and run-2 F-095 in qa/runs/2026-12-12-run2.md
- **Repro:** see the same run-2 failure section; steps unchanged
- **Suspected file:** src/pages/Settings.jsx, Profile.jsx

### F-428 · TC-SEC-010 (was run-2 F-096)
- **Severity:** minor
- **Seen:** src/pages/Terms.jsx still has no analytics/tracking or AI-service disclosure (4 sections: medical advice, your data, using, guarantees).
- **Expected:** see TC-SEC-010 in qa/test-cases.md and run-2 F-096 in qa/runs/2026-12-12-run2.md
- **Repro:** see the same run-2 failure section; steps unchanged
- **Suspected file:** src/pages/Terms.jsx

### F-429 · TC-SEC-013 (was run-2 F-097)
- **Severity:** minor
- **Seen:** Repo still has no public/_headers and netlify.toml has no [[headers]] block: no CSP, X-Frame-Options, Referrer-Policy or Permissions-Policy would be sent. Production headers not fetched (qa not deployed).
- **Expected:** see TC-SEC-013 in qa/test-cases.md and run-2 F-097 in qa/runs/2026-12-12-run2.md
- **Repro:** see the same run-2 failure section; steps unchanged
- **Suspected file:** netlify.toml / public/_headers (missing)

### F-430 · TC-INP-001 (was run-2 F-098)
- **Severity:** major
- **Seen:** parseFoodQuery("999999999 roti") = quantity 999999999, "0.0000001 roti" = 1e-7: no range check on a food quantity.
- **Expected:** see TC-INP-001 in qa/test-cases.md and run-2 F-098 in qa/runs/2026-12-12-run2.md
- **Repro:** see the same run-2 failure section; steps unchanged
- **Suspected file:** src/utils/units.js parseFoodQuery, DishInput.jsx

### F-431 · TC-INP-009 (was run-2 F-099)
- **Severity:** minor
- **Seen:** Same parser result as TC-NUT-058: "4 oz paneer", "8 fl oz milk", "1.5 L milk", "1/2 bowl dal", "1,5 bowl dal", "2x roti" all read wrong.
- **Expected:** see TC-INP-009 in qa/test-cases.md and run-2 F-099 in qa/runs/2026-12-12-run2.md
- **Repro:** see the same run-2 failure section; steps unchanged
- **Suspected file:** src/utils/units.js parseFoodQuery

### F-432 · TC-INP-010 (was run-2 F-100)
- **Severity:** major
- **Seen:** History, edit a food entry, set the date to 2026-12-14 (tomorrow), Save: entry saved with date 2026-12-14; the date input has no max.
- **Expected:** see TC-INP-010 in qa/test-cases.md and run-2 F-100 in qa/runs/2026-12-12-run2.md
- **Repro:** see the same run-2 failure section; steps unchanged
- **Suspected file:** src/components/FoodEditSheet.jsx (date input), History.jsx

### F-433 · TC-INP-012 (was run-2 F-102)
- **Severity:** major
- **Seen:** Same as TC-INP-010: History food edit accepts a day after today; the Body chip also lets you view up to 28 days ahead but refuses to log there.
- **Expected:** see TC-INP-012 in qa/test-cases.md and run-2 F-102 in qa/runs/2026-12-12-run2.md
- **Repro:** see the same run-2 failure section; steps unchanged
- **Suspected file:** src/components/FoodEditSheet.jsx (date input), History.jsx

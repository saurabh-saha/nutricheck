# NutriCheck test scenarios

Catalogue kept across sprints. Format and rules: `.claude/skills/qa-test-scenarios/SKILL.md`.
IDs never change or get reused; a scenario that no longer applies gets `Status: retired`.

Conventions used below (to keep scenarios short):
- **Fresh guest**: signed out; localStorage cleared except `nutricheck-theme`; onboarding finished with female, 30 yrs, 170 cm, 70 kg, Light activity, "Stay healthy" (gives 1,996 kcal, 100 g protein, 2.5 L water, 10 min meditation).
- **AI** marks a scenario that calls `/.netlify/functions/gemini` (proxied to the QA site, counts against the daily limit of 15 for guests). Re-use cached dishes ("dal", "roti") where possible.
- New areas persona, ease, growth, science, perf and market (added in S01): the Account line says guest or signed in; type `review` scenarios are judged by a reviewer, not pass/fail clicks; ranges marked "verify source" must be confirmed before failing the app.
- Signed-in and admin scenarios are `blocked` until `test_account` is set in `qa/config.yml`.
- Food entries: localStorage `nutricheck-guest-entries` (guest) or Firestore `users/{uid}/intakeHistory` (signed in).

## Summary

| Area | Scenarios | P0 | P1 | P2 | P3 | Last run |
|---|---|---|---|---|---|---|
| home | 19 | 2 | 5 | 7 | 5 | 2026-12-12 (S01) |
| nutrition | 55 | 4 | 17 | 28 | 6 | 2026-12-12 (S01) |
| food | 7 | 0 | 2 | 3 | 2 | 2026-12-12 (S01) |
| body | 28 | 2 | 5 | 15 | 6 | 2026-12-12 (S01) |
| hydration | 16 | 1 | 5 | 6 | 4 | 2026-12-12 (S01) |
| mind | 10 | 1 | 3 | 3 | 3 | 2026-12-12 (S01) |
| health | 15 | 0 | 3 | 8 | 4 | 2026-12-12 (S01) |
| goals | 17 | 0 | 6 | 7 | 4 | 2026-12-12 (S01) |
| history | 17 | 0 | 6 | 8 | 3 | 2026-12-12 (S01) |
| profile | 9 | 0 | 3 | 3 | 3 | 2026-12-12 (S01) |
| settings | 6 | 0 | 0 | 2 | 4 | 2026-12-12 (S01) |
| auth | 8 | 1 | 2 | 4 | 1 | 2026-12-12 (S01) |
| pwa | 9 | 0 | 1 | 2 | 6 | 2026-12-12 (S01) |
| admin | 6 | 0 | 1 | 3 | 2 | 2026-12-12 (S01) |
| persona | 23 | 8 | 11 | 4 | 0 | untested (new in S01) |
| ease | 16 | 3 | 7 | 5 | 1 | untested (new in S01) |
| growth | 25 | 2 | 11 | 10 | 2 | untested (new in S01) |
| science | 54 | 8 | 32 | 11 | 3 | untested (new in S01) |
| perf | 13 | 0 | 9 | 3 | 1 | untested (new in S01) |
| market | 12 | 0 | 6 | 5 | 1 | untested (new in S01) |
| **total** | 365 | 32 | 135 | 137 | 61 | 2026-12-12 (S01) |

## home

### TC-HOME-001 · A first visit shows the onboarding welcome over Home
- **Type:** e2e
- **Priority:** P1
- **Preconditions:** guest; localStorage fully cleared; open `/`
- **Steps:**
  1. Open `/`.
- **Expected:**
  - Network: no gemini request.
  - Saved: nothing new except `visits`.
  - UI: a "What's your goal?" dialog (step 1 of 5, Skip top right) over Home; Home behind shows the guest banner, the "Set your goals" nudge and four tiles: Nutrition "0 kcal eaten · No daily goal yet", Body, Hydration "Default 2 L · set yours", Mind "Default 10 min · set yours".
- **Source:** `src/components/FirstRunGate.jsx`, `src/components/Onboarding.jsx`, `src/pages/Home.jsx`
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-HOME-002 · Finishing onboarding saves the profile and shows the daily target
- **Type:** e2e
- **Priority:** P0
- **Preconditions:** guest; localStorage cleared; onboarding open
- **Steps:**
  1. Tap "Stay healthy".
  2. Leave Female; type Age "30", Height "170", Weight "70"; tap Next.
  3. Leave "Light"; tap "See my plan".
  4. Tap Next, then "Looks good".
- **Expected:**
  - Network: no gemini request.
  - Saved: `userProfile` = { age 30, sex female, height 170, weight 70, activityLevel 1.375, goal maintain, startWeight 70, weightUpdatedAt today }; `recommendedIntake` calories 1996, protein 100; `nutricheck-onboarding-done` = "done".
  - UI: step 4 shows 1996 kcal left and "About 1996 kcal a day, with 100 g protein…"; after "Looks good" the dialog closes, the nudge is gone, Nutrition tile shows "1,996 kcal left".
- **Source:** `src/components/Onboarding.jsx:138` (finish)
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-HOME-003 · Home tiles use the new goals right after onboarding, without a reload
- **Type:** e2e
- **Priority:** P2
- **Preconditions:** as TC-HOME-002, steps 1-4 done without reloading
- **Steps:**
  1. Read the Hydration and Mind tiles straight after "Looks good".
  2. Reload and read them again.
- **Expected:**
  - Network: none.
  - Saved: unchanged.
  - UI: both reads show "of 2.5 L" for Hydration (35 ml × 70 kg). Seen in S01 walk-through: the first read showed "of 2 L · 8 to go" until a reload.
- **Source:** `src/widgets/WaterWidget.jsx`, `src/App.jsx` (goalsEpoch remount), `src/hooks/useWater.js`
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-HOME-004 · Onboarding refuses out-of-range body values
- **Type:** e2e
- **Priority:** P1
- **Preconditions:** guest; onboarding at step 2 ("A bit about you")
- **Steps:**
  1. Type Age "8"; tap Next.
  2. Change Age to "30"; type Height "17"; tap Next.
  3. Height "170"; Weight "-5"; tap Next.
  4. Weight "abc" (or "e" on a numeric keyboard); tap Next.
  5. Weight "70.5"; tap Next.
- **Expected:**
  - Network: none.
  - Saved: nothing until step 5.
  - UI: 1: "NutriCheck is for ages 13 and up" plus the "Why 13+?" box, stays on step 2; 2: "Enter 100–250 cm" with a cm suggestion button; 3 and 4: "Enter 20–300 kg"; 5: moves to the activity step (decimals allowed).
- **Source:** `src/components/Onboarding.jsx:113` (RANGES, fieldError)
- **Status:** fail
- **Last result:** fail (2026-12-12.md)

### TC-HOME-005 · Skip in onboarding leaves no made-up profile and Home keeps asking
- **Type:** e2e
- **Priority:** P2
- **Preconditions:** guest; localStorage cleared; onboarding at step 1
- **Steps:**
  1. Tap Skip.
  2. Reload.
  3. Tap "Set goals" in the nudge.
- **Expected:**
  - Network: none.
  - Saved: `nutricheck-onboarding-done` = "skipped"; no `userProfile`.
  - UI: 1: dialog closes, nudge "Set your goals to get daily targets…" stays, Nutrition tile says "No daily goal yet"; 2: onboarding does not reopen by itself; 3: onboarding reopens at step 1.
- **Source:** `src/components/Onboarding.jsx:151` (skip), `src/utils/firstRun.js`
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-HOME-006 · Skip on the last onboarding steps keeps the goals that were just saved
- **Type:** e2e
- **Priority:** P3
- **Preconditions:** guest; onboarding finished to step 4 ("Your daily target")
- **Steps:**
  1. Tap Skip on step 4.
  2. Reload Home.
- **Expected:**
  - Network: none.
  - Saved: `userProfile` and `recommendedIntake` stay; the flag should read "done" (assumed), not "skipped".
  - UI: no "Set your goals" nudge; tiles show the 1,996 kcal target.
- **Source:** `src/components/Onboarding.jsx:151`, `src/utils/firstRun.js:34` (decideFirstRun)
- **Status:** fail
- **Last result:** fail (2026-12-12.md)

### TC-HOME-007 · Unusual but valid body values ask for a confirmation
- **Type:** e2e
- **Priority:** P3
- **Preconditions:** guest; onboarding step 2
- **Steps:**
  1. Age "30", Height "250", Weight "25"; tap Next.
  2. Confirm the values.
- **Expected:**
  - Network: none.
  - Saved: profile saved only after confirming.
  - UI: a confirm prompt appears before step 3; after confirming, step 3 opens.
- **Source:** `src/components/Onboarding.jsx` (unusualCheck, confirmedKey)
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-HOME-008 · Onboarding does not appear on Terms or Admin
- **Type:** e2e
- **Priority:** P3
- **Preconditions:** guest; localStorage cleared
- **Steps:**
  1. Open `/terms`.
  2. Open `/admin`.
- **Expected:**
  - Network: none.
  - Saved: nothing.
  - UI: no onboarding dialog on either page.
- **Source:** `src/utils/firstRun.js:14` (NO_WELCOME_PATHS)
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-HOME-009 · Home tiles show what was logged today in every area
- **Type:** e2e
- **Priority:** P1
- **Preconditions:** fresh guest; nothing logged
- **Steps:**
  1. Log "1 bowl dal" (150 kcal, cached) on Nutrition; add 1 glass on Hydration; add 10 min on Mind; log 4 sets of Chest press on Body.
  2. Open `/`.
- **Expected:**
  - Network: at most one gemini request (dal is cached).
  - Saved: the four localStorage keys hold today's items.
  - UI: Nutrition "1,846 kcal left · 150 of 1,996 kcal"; Hydration "250 ml of 2.5 L"; Mind "10 min of 10 min" (goal reached); Body "4 of 20 sets".
- **Source:** `src/widgets/*.jsx`, `src/utils/homeSummary.js`
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-HOME-010 · Nutrition tile turns to "kcal over" when the goal is passed
- **Type:** e2e
- **Priority:** P2
- **Preconditions:** fresh guest; today's food totals 2,100 kcal (e.g. edit one entry to a large amount)
- **Steps:**
  1. Open `/`.
- **Expected:**
  - Network: none.
  - Saved: unchanged.
  - UI: Nutrition tile shows "104 kcal over" with a rose bar, caption "2,100 of 1,996 kcal".
- **Source:** `src/widgets/FoodWidget.jsx`, `src/utils/homeSummary.js` (foodToday)
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-HOME-011 · Each Home tile opens its page
- **Type:** e2e
- **Priority:** P2
- **Preconditions:** fresh guest
- **Steps:**
  1. Tap Nutrition, Back; Body, Back; Hydration, Back; Mind, Back.
- **Expected:**
  - Network: none.
  - Saved: none.
  - UI: opens `/nutrition`, `/body`, `/hydration`, `/mind`; Back returns to Home each time.
- **Source:** `src/widgets/registry.js`
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-HOME-012 · Broken stored data does not blank the app
- **Type:** e2e
- **Priority:** P0
- **Preconditions:** fresh guest; in DevTools set `nutricheck-guest-entries` = `not json`, `nutricheck-water` = `[1,2]`, `nutricheck-meditation` = `{"x":` and `userProfile` = `{`
- **Steps:**
  1. Reload `/`, then open `/nutrition`, `/hydration`, `/mind`, `/history`.
- **Expected:**
  - Network: none.
  - Saved: keys may be reset to valid empty values; nothing throws.
  - UI: every page renders (empty states), no blank screen, no uncaught error in the console.
- **Source:** `src/utils/nutritionTracker.js:57` (readGuestEntries), `src/utils/water.js` (readLocal), `src/utils/meditation.js`, `src/utils/profile.js`
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-HOME-013 · A campaign link opens Nutrition with the dish searched
- **Type:** e2e
- **Priority:** P2
- **Preconditions:** fresh guest. AI (use a cached dish)
- **Steps:**
  1. Open `/?q=dal&qty=2&unit=bowl`.
  2. Close the sheet; reload the page.
- **Expected:**
  - Network: one POST `/.netlify/functions/gemini` { kind: "suggestions", dish: "dal", quantity: 2, unit: "bowl" }; after the reload no second `landing_search` analytics event (sessionStorage `nutricheck-landing-sent`).
  - Saved: nothing until a result is added.
  - UI: URL becomes `/nutrition?q=dal&qty=2&unit=bowl`; the Add food sheet opens with "dal", amount "2 bowls", results listed; once closed it does not reopen by itself on the same visit (assumed).
- **Source:** `src/pages/Home.jsx` (Navigate), `src/pages/NutritionTracker.jsx:110`, `src/utils/landingSearch.js:38`
- **Status:** fail
- **Last result:** fail (2026-12-12.md)

### TC-HOME-014 · Greeting and date follow the time of day
- **Type:** e2e
- **Priority:** P3
- **Preconditions:** fresh guest
- **Steps:**
  1. Open `/` at 09:00, 15:00, 21:00 and 03:00 local (change the system clock or emulate the timezone).
- **Expected:**
  - Network: none.
  - Saved: none.
  - UI: "Good morning", "Good afternoon", "Good evening", "Good night"; today's weekday, day and month on the right.
- **Source:** `src/pages/Home.jsx:14` (greeting)
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-HOME-015 · Home rolls over to the new day at midnight
- **Type:** e2e
- **Priority:** P2
- **Preconditions:** fresh guest; food, water and meditation logged today
- **Steps:**
  1. Keep Home open across local midnight (or move the clock forward), then return to the tab.
- **Expected:**
  - Network: none.
  - Saved: yesterday's items keep yesterday's date.
  - UI: tiles show the new day's (empty) totals after a refresh or tab focus; the date line shows the new day (assumed: a reload is acceptable, stale "today" numbers are not).
- **Source:** `src/utils/nutritionTracker.js:38` (getTodayDate), `src/widgets/*.jsx`
- **Status:** fail
- **Last result:** fail (2026-12-12.md)

### TC-HOME-016 · Goal tracker card: "Not now" hides a goal from Home
- **Type:** e2e
- **Priority:** P2
- **Preconditions:** fresh guest; 1 food and 1 water logged so the Water and Calories goal cards show
- **Steps:**
  1. On the Water card tap "Not now".
  2. Reload.
- **Expected:**
  - Network: none.
  - Saved: `nutricheck-goal-tracker-seen` has the water goal with `snoozedUntil` 7 days ahead.
  - UI: the Water card leaves the deck and stays gone after the reload; "See all goals" still lists it as snoozed.
- **Source:** `src/widgets/GoalTrackerWidget.jsx`, `src/utils/goalTracker.js:398` (snoozeGoal)
- **Status:** fail
- **Last result:** fail (2026-12-12.md)

### TC-HOME-017 · Home layout at 375 px and desktop
- **Type:** e2e
- **Priority:** P3
- **Preconditions:** fresh guest with data in every area
- **Steps:**
  1. View `/` at 375×812, then at 1280×800.
- **Expected:**
  - Network: none.
  - Saved: none.
  - UI: tiles two across; numbers and captions not cut off; the goal tracker card and the last section clear the bottom nav; no horizontal scroll.
- **Source:** `src/pages/Home.jsx`, `src/components/HomeWidget.jsx`
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-HOME-018 · "Lose weight" in onboarding sets a 500 kcal deficit
- **Type:** e2e
- **Priority:** P1
- **Preconditions:** guest; localStorage cleared; onboarding open at step 1
- **Steps:**
  1. Tap "Lose weight".
  2. Leave Female; type Age "30", Height "170", Weight "70"; tap Next.
  3. Leave "Light"; tap "See my plan".
- **Expected:**
  - Network: no gemini request.
  - Saved: `userProfile.goal` = "lose"; `recommendedIntake` calories 1496, protein 75, fat 50, carbs 187, fiber 21 (maintenance 1,996 minus 500).
  - UI: step 4 shows about 1,496 kcal a day; after "Looks good" the Nutrition tile shows "1,496 kcal left" and `/nutrition/goals` shows the same calorie target.
- **Source:** `src/components/Onboarding.jsx:138` (finish), `src/utils/nutritionHistory.jsx:47` (calculatePersonalizedIntake)
- **Status:** fail
- **Last result:** fail (2026-12-12.md)

### TC-HOME-019 · A teen or very low BMI choosing "Lose weight" gets no calorie cut and a notice
- **Type:** e2e
- **Priority:** P1
- **Preconditions:** guest; localStorage cleared; onboarding open at step 1
- **Steps:**
  1. Tap "Lose weight".
  2. Leave Female; type Age "16", Height "160", Weight "50"; tap Next.
  3. Leave "Light"; tap "See my plan".
- **Expected:**
  - Network: no gemini request.
  - Saved: `recommendedIntake.calories` 1731 (maintenance for 16 yrs/160 cm/50 kg at 1.375, no 500 kcal cut); `userProfile.goal` "lose".
  - UI: on step 2 and on the plan step an amber notice "You're under 18, so we won't set a calorie cut…"; the plan shows about 1,731 kcal, not 1,231. (Repeat with Age "30", Height "175", Weight "50" (BMI 16.3): notice "Your BMI is about 16.3, below the healthy range. We won't set a calorie cut…" and no deficit.)
- **Source:** `src/components/Onboarding.jsx:32` (safetyMessage), `src/utils/nutritionHistory.jsx:40` (safetyFlags.blocksLoss)
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

## nutrition

### TC-NUT-001 · Editing a food's name looks up the new food
- **Type:** e2e
- **Priority:** P1
- **Preconditions:** guest; Nutrition page; one food already added today (e.g. "2 roti")
- **Steps:**
  1. Tap the food row, then "Edit amount, meal or day".
  2. Change the name to "1 bowl dal" and press Save.
- **Expected:**
  - Network: a POST to `/.netlify/functions/gemini` with the new name.
  - Saved: the same entry id in `nutricheck-guest-entries` has the new name *and* the looked-up calories/macros (dal's, not roti's rescaled), and per100g/unitGrams for dal.
  - UI: the row, meal total, ring, macro bars, week chart and Home tile all show dal's values; while the lookup runs Save shows progress; if the lookup fails the entry is left unchanged with an error toast (no half-saved rename keeping the old calories).
- **Source:** `src/pages/NutritionTracker.jsx:125` (saveEdit), `src/components/FoodEditSheet.jsx:51` (submit only rescales the old nutrition). S01 walk-through: renaming "2 piece of Masala roti" to "Dal" kept 440 kcal and sent no request.
- **Status:** fail
- **Last result:** fail (2026-12-12.md)

### TC-NUT-002 · Search a dish with AI and see three matches
- **Type:** e2e
- **Priority:** P0
- **Preconditions:** fresh guest; Nutrition page. AI (cached)
- **Steps:**
  1. Tap "Add food".
  2. Type "1 bowl dal"; press Esc to close the dropdown.
  3. Tap "Show calories & protein".
- **Expected:**
  - Network: one POST `/.netlify/functions/gemini` { kind: "suggestions", dish: "dal", quantity: 1, unit: "bowl", images: [] } → 200 with 3 items.
  - Saved: nothing yet.
  - UI: the box now reads "dal"; amount "1 bowl"; three cards (first named exactly "dal", then two variants) each with kcal, protein, C and F; the button becomes a disabled "↑ Pick a match above".
- **Source:** `src/components/DishInput.jsx:177` (handleSearch), `src/utils/gemini.jsx` (getDishSuggestionsFromGemini), `netlify/functions/gemini.mjs`
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-NUT-003 · Add a picked match to a meal
- **Type:** e2e
- **Priority:** P0
- **Preconditions:** TC-NUT-002 done (results showing)
- **Steps:**
  1. Tap the first card ("dal").
  2. Tap Lunch in the meal chips.
  3. Tap "Add to lunch · 150 kcal".
- **Expected:**
  - Network: no further gemini request.
  - Saved: `nutricheck-guest-entries` gains one item { dish: "1 bowl of dal", meal: "lunch", date: today, nutrition.calories 150, per100g, unitGrams, defaultUnit, createdAt }.
  - UI: toast "✅ Added"; sheet closes; Lunch row shows "· 150 kcal" and the item; the ring shows 1,846 kcal left; macro bars, week chart bar for today and the Home tile all include it.
- **Source:** `src/components/DishInput.jsx:325` (handleAdd), `src/utils/nutritionTracker.js:267` (handleAddEntry), `src/components/MealsCard.jsx`
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-NUT-004 · Pick a known dish from the dropdown without an AI call
- **Type:** e2e
- **Priority:** P1
- **Preconditions:** fresh guest; Add food sheet open
- **Steps:**
  1. Type "roti" and wait 1 s.
  2. Pick the first catalogue suggestion (e.g. "Masala roti").
  3. Tap "Add to …".
- **Expected:**
  - Network: GET `/.netlify/functions/foods?q=roti` (debounced, once); no gemini request.
  - Saved: one entry with the catalogue dish's nutrition scaled to the amount.
  - UI: amount shows pieces (~g); the add button shows kcal; toast "✅ Added".
- **Source:** `src/components/DishInput.jsx:111` (catalogue fetch), `netlify/functions/foods.mjs`
- **Status:** fail
- **Last result:** fail (2026-12-12.md)

### TC-NUT-005 · The late dropdown does not steal the tap on "Show calories & protein"
- **Type:** e2e
- **Priority:** P2
- **Preconditions:** fresh guest; Add food sheet open; desktop 1024 px
- **Steps:**
  1. Type "2 roti" and tap "Show calories & protein" within 0.5 s.
- **Expected:**
  - Network: one gemini suggestions request for "roti", quantity 2.
  - Saved: nothing.
  - UI: AI results appear. Seen in S01: the dropdown opened under the pointer and the tap picked "Masala roti" instead (no search ran).
- **Source:** `src/components/DishComposer.jsx` (dropdown), `src/components/DishInput.jsx:111`
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-NUT-006 · Changing the amount after picking re-derives calories and macros
- **Type:** e2e
- **Priority:** P1
- **Preconditions:** a match picked in the add sheet ("dal", 1 bowl, 150 kcal)
- **Steps:**
  1. Tap Change on Amount; set 2 bowls.
  2. Switch the unit to grams and set 100 g.
- **Expected:**
  - Network: no gemini request (rescaled from per100g / unitGrams).
  - Saved: nothing until Add.
  - UI: 1: button shows "300 kcal", the protein chip doubles; 2: kcal equals per100g calories; the summary line "P … C … F …" follows; adding saves those numbers and the label "100 g of dal".
- **Source:** `src/components/DishInput.jsx` (nutritionFor, changeQuantity, changeUnit), `src/utils/units.js`
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-NUT-007 · Several foods in one line are split and logged as separate entries
- **Type:** e2e
- **Priority:** P1
- **Preconditions:** fresh guest; add sheet open. AI
- **Steps:**
  1. Type "2 rotis, dal and a bowl of rice".
  2. Tap "✨ Split into 3 foods".
  3. Untick rice; tap "Add 2 foods to …".
- **Expected:**
  - Network: one POST gemini { kind: "items", text, foods: ["2 rotis","dal","a bowl of rice"] }.
  - Saved: two entries, each with its own quantity, unit and nutrition (roti ×2, dal), same meal and date.
  - UI: three rows with kcal before unticking; button total updates when rice is unticked; meal row lists both.
- **Source:** `src/components/DishInput.jsx:228` (handleBreakdownSearch), `:261` (handleAddBreakdown), `src/utils/multiFood.js`
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-NUT-008 · Analyse a photo of the plate
- **Type:** e2e
- **Priority:** P1
- **Preconditions:** fresh guest; add sheet open; a JPEG food photo on disk. AI
- **Steps:**
  1. Tap the camera icon, choose the JPEG.
  2. Tap "📸 Analyse my plate".
  3. Pick the first result and add it.
- **Expected:**
  - Network: POST gemini { kind: "suggestions", dish: "", images: [{ mimeType: "image/jpeg", data }] }, image no wider than 1024 px.
  - Saved: entry with `imageUrl` a small `data:` thumbnail.
  - UI: thumbnail chip in the box; results listed; the meal row shows the photo thumbnail.
- **Source:** `src/components/DishComposer.jsx:187`, `src/utils/gemini.jsx` (imageToBase64Jpeg), `src/utils/thumbnail.js`
- **Status:** blocked
- **Last result:** blocked (2026-12-12.md)

### TC-NUT-009 · A very large photo is shrunk before upload
- **Type:** e2e
- **Priority:** P2
- **Preconditions:** add sheet open; a 12 MB, 6000×4000 JPEG. AI
- **Steps:**
  1. Attach the photo and tap "Analyse my plate".
- **Expected:**
  - Network: request body well under 2 MB; response 200, not 413 "Photo too large".
  - Saved: nothing until Add.
  - UI: results appear; the page stays responsive.
- **Source:** `src/utils/gemini.jsx:13`, `netlify/functions/gemini.mjs:18` (MAX_IMAGE_BASE64)
- **Status:** blocked
- **Last result:** blocked (2026-12-12.md)

### TC-NUT-010 · A photo the browser can't read gives a clear message
- **Type:** e2e
- **Priority:** P2
- **Preconditions:** add sheet open; a `.heic` photo and a `.pdf` renamed `.jpg`
- **Steps:**
  1. Attach the HEIC file; tap "Analyse my plate".
  2. Remove it; attach the fake JPG; tap again.
- **Expected:**
  - Network: no gemini request, or one answered 400 "Unsupported image type".
  - Saved: nothing.
  - UI: a readable toast such as "Couldn't read that photo" (assumed), not a raw browser error; the sheet stays usable.
- **Source:** `src/utils/gemini.jsx:80` (images are converted before the try block), `src/components/DishInput.jsx:196`
- **Status:** fail
- **Last result:** fail (2026-12-12.md)

### TC-NUT-011 · Photo limit is three
- **Type:** e2e
- **Priority:** P3
- **Preconditions:** add sheet open; four JPEGs
- **Steps:**
  1. Attach three photos one by one, then try a fourth.
- **Expected:**
  - Network: none.
  - Saved: none.
  - UI: three thumbnails; the camera button is disabled; selecting four at once keeps only the first three.
- **Source:** `src/components/DishComposer.jsx:81` (addFiles), `:116`
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-NUT-012 · A slow AI answer shows progress and retries
- **Type:** e2e
- **Priority:** P2
- **Preconditions:** add sheet open; DevTools throttling so the gemini request takes over 12 s (or a request override with a delay). AI
- **Steps:**
  1. Search "paneer tikka".
- **Expected:**
  - Network: up to 3 POSTs, about 1 s and 2.5 s apart after each 12 s timeout.
  - Saved: nothing.
  - UI: rotating loading lines, then "Still working… (try 2 of 3)" and "try 3 of 3"; the button stays disabled meanwhile.
- **Source:** `src/utils/gemini.jsx:6` (CLIENT_TIMEOUT_MS, withRetries), `src/components/DishInput.jsx:534`
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-NUT-013 · AI failure shows an error, cools down and saves nothing
- **Type:** e2e
- **Priority:** P1
- **Preconditions:** add sheet open; gemini response overridden to 502 { error: "AI service unavailable, please try again" }
- **Steps:**
  1. Search "poha".
  2. Search again as soon as allowed.
- **Expected:**
  - Network: 3 attempts for the first search; none while cooling down.
  - Saved: no entry.
  - UI: toast "Couldn't get nutrition" / "The AI is busy right now. Please try again in a moment."; button reads "Try again in 5s" counting down; the second failure waits 10 s.
- **Source:** `src/components/DishInput.jsx:199-212`
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-NUT-014 · Daily AI limit reached tells the guest to log in
- **Type:** e2e
- **Priority:** P1
- **Preconditions:** add sheet open; gemini response overridden to 429 { error: "Daily limit of 15 AI lookups reached. Log in for more." }
- **Steps:**
  1. Search "upma".
- **Expected:**
  - Network: exactly one request (no retry on 429).
  - Saved: nothing.
  - UI: toast "Search not available" with the server message; no cooldown countdown.
- **Source:** `src/utils/gemini.jsx:46` (isTransient), `netlify/lib/guard.mjs:97` (consumeQuota)
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-NUT-015 · An AI answer that is not a list is handled
- **Type:** e2e
- **Priority:** P2
- **Preconditions:** add sheet open; gemini response overridden to 200 { result: { name: "x" } }, then to 200 with an invalid JSON body
- **Steps:**
  1. Search "idli" with each override.
- **Expected:**
  - Network: one request each.
  - Saved: nothing.
  - UI: no crash; the button returns to "Show calories & protein"; a message such as "No matches, try another name" (assumed) rather than silence.
- **Source:** `src/utils/gemini.jsx:84`, `src/components/DishInput.jsx:216`
- **Status:** fail
- **Last result:** fail (2026-12-12.md)

### TC-NUT-016 · Empty, whitespace and too-short food text cannot be searched
- **Type:** e2e
- **Priority:** P2
- **Preconditions:** add sheet open
- **Steps:**
  1. Leave the box empty.
  2. Type three spaces.
  3. Type "ab".
- **Expected:**
  - Network: no gemini and no foods request.
  - Saved: nothing.
  - UI: 1 and 2: disabled "Type a dish or snap a photo"; 3: disabled "Keep typing…".
- **Source:** `src/components/DishInput.jsx:147` (canSearch), `:536-542`
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-NUT-017 · Very long food text is handled
- **Type:** e2e
- **Priority:** P2
- **Preconditions:** add sheet open. AI
- **Steps:**
  1. Paste a 300-character dish name (one food, no commas) and search.
  2. Add the first result.
- **Expected:**
  - Network: the request carries the text; the server cuts the dish to 100 characters.
  - Saved: the entry name is at most ~100 characters.
  - UI: the box, cards and the meal row truncate the name with an ellipsis; nothing overflows the 375 px sheet.
- **Source:** `netlify/functions/gemini.mjs:32` (clean), `src/components/MealsCard.jsx`
- **Status:** blocked
- **Last result:** blocked (2026-12-12.md)

### TC-NUT-018 · Hindi and emoji food names work
- **Type:** e2e
- **Priority:** P2
- **Preconditions:** add sheet open. AI (2 calls)
- **Steps:**
  1. Search "दाल चावल" and add the first result.
  2. Search "🍛 biryani" and add the first result.
- **Expected:**
  - Network: both requests 200; no 400.
  - Saved: two entries whose dish keeps the typed script (emoji may be dropped).
  - UI: rows render the Devanagari correctly; kcal shown; History search finds "दाल".
- **Source:** `src/utils/units.js` (parseFoodQuery), `netlify/functions/gemini.mjs`
- **Status:** fail
- **Last result:** fail (2026-12-12.md)

### TC-NUT-019 · Amount accepts decimals and refuses zero or negative
- **Type:** e2e
- **Priority:** P2
- **Preconditions:** a match picked in the add sheet
- **Steps:**
  1. Open Change on Amount; try 0, then -1, then 0.5, then "abc".
- **Expected:**
  - Network: none.
  - Saved: nothing.
  - UI: 0, -1 and "abc" are not accepted (Add disabled or value snaps back to the last valid one); 0.5 shows half the kcal.
- **Source:** `src/components/PortionPicker.jsx`, `src/components/DishInput.jsx:139`
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-NUT-020 · A double tap on "Add to …" logs the food once
- **Type:** e2e
- **Priority:** P1
- **Preconditions:** a match picked in the add sheet
- **Steps:**
  1. Double-click "Add to dinner · … kcal".
- **Expected:**
  - Network: none.
  - Saved: exactly one new entry.
  - UI: one toast, one row. (handleAdd has a 250 ms close delay and no guard against a second tap.)
- **Source:** `src/components/DishInput.jsx:325`
- **Status:** fail
- **Last result:** fail (2026-12-12.md)

### TC-NUT-021 · Closing the sheet mid-search leaves nothing behind
- **Type:** e2e
- **Priority:** P2
- **Preconditions:** add sheet open; gemini delayed 5 s. AI
- **Steps:**
  1. Search "khichdi"; close the sheet at once; tap Home in the bottom nav.
- **Expected:**
  - Network: the request may finish; nothing else.
  - Saved: no entry.
  - UI: no late toast, no React error in the console; reopening the sheet starts clean.
- **Source:** `src/components/DishInput.jsx:193` (latestRequestRef)
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-NUT-022 · A newer search wins over an older one
- **Type:** e2e
- **Priority:** P2
- **Preconditions:** add sheet open; gemini delayed 3 s. AI (2 calls)
- **Steps:**
  1. Search "poha"; while loading change the text to "upma" and press Enter.
- **Expected:**
  - Network: two requests.
  - Saved: nothing.
  - UI: only the "upma" results show; "poha" results never flash in.
- **Source:** `src/components/DishInput.jsx:193`, `:214`
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-NUT-023 · Meal defaults by time and each meal's Add preselects it
- **Type:** e2e
- **Priority:** P2
- **Preconditions:** fresh guest; Nutrition page
- **Steps:**
  1. Tap "Add food" at 08:00, 13:00, 17:00, 21:00 (move the clock).
  2. Close; tap "Add to Snack" on the Snack row.
- **Expected:**
  - Network: none.
  - Saved: none.
  - UI: 1: Breakfast, Lunch, Snack, Dinner chips preselected; 2: Snack preselected.
- **Source:** `src/utils/mealPlan.js` (mealForHour), `src/components/MealsCard.jsx`
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-NUT-024 · Log food for an earlier day
- **Type:** e2e
- **Priority:** P1
- **Preconditions:** fresh guest; one entry today
- **Steps:**
  1. Open the add sheet; set its date chip to yesterday.
  2. Pick a cached dish ("dal") and add it.
  3. Set the page date chip to yesterday.
- **Expected:**
  - Network: at most one gemini request.
  - Saved: the new entry has yesterday's date.
  - UI: today's ring and Home tile unchanged; yesterday shows the dal; the week chart bar for yesterday rises; streak becomes 2d.
- **Source:** `src/components/AddFoodDialog.jsx`, `src/pages/NutritionTracker.jsx`
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-NUT-025 · Food details show calories and macros against the goal
- **Type:** e2e
- **Priority:** P2
- **Preconditions:** fresh guest; "1 bowl of dal" (150 kcal, 10 g protein) logged
- **Steps:**
  1. Tap the dal row.
- **Expected:**
  - Network: none.
  - Saved: none.
  - UI: sheet shows "150 kcal · 8% of your day", Protein "10 g · 10% of goal", carbs, fat, fiber, meal · day · time, and "Edit amount, meal or day".
- **Source:** `src/components/FoodDetailSheet.jsx`
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-NUT-026 · Editing the amount rescales the entry and the totals
- **Type:** e2e
- **Priority:** P1
- **Preconditions:** fresh guest; "2 piece of roti" logged
- **Steps:**
  1. Tap the row → "Edit amount, meal or day".
  2. Tap More once (3 pieces); press Save.
- **Expected:**
  - Network: none.
  - Saved: the same entry id now has dish "3 piece of roti" (or "3 pieces of roti") and nutrition × 1.5.
  - UI: the sheet's kcal preview updates while tapping; after Save the row, meal total, ring, macros, week chart and Home tile show the new numbers.
- **Source:** `src/components/FoodEditSheet.jsx` (rescale), `src/pages/NutritionTracker.jsx:125`
- **Status:** fail
- **Last result:** fail (2026-12-12.md)

### TC-NUT-027 · Editing the meal or day moves the entry
- **Type:** e2e
- **Priority:** P1
- **Preconditions:** fresh guest; one Dinner entry today
- **Steps:**
  1. Edit it; pick Lunch; Save.
  2. Edit it again; set Day to yesterday; Save.
- **Expected:**
  - Network: none.
  - Saved: meal "lunch", then date yesterday.
  - UI: 1: moves from Dinner to Lunch; 2: leaves today's list and today's totals; appears when the date chip shows yesterday.
- **Source:** `src/components/FoodEditSheet.jsx`, `src/utils/nutritionTracker.js:144` (updateEntry)
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-NUT-028 · The edit sheet refuses a zero amount or an empty name
- **Type:** e2e
- **Priority:** P2
- **Preconditions:** fresh guest; one entry today; edit sheet open
- **Steps:**
  1. Type 0 in the amount.
  2. Restore 1; clear the name (or type only spaces).
- **Expected:**
  - Network: none.
  - Saved: unchanged.
  - UI: Save disabled in both cases (assumed for 0: a 0 kcal entry is not a useful edit); Less is disabled at the lowest step.
- **Source:** `src/components/FoodEditSheet.jsx:37-39` (valid, setQ)
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-NUT-029 · A failed edit save keeps the sheet open
- **Type:** e2e
- **Priority:** P2
- **Preconditions:** guest; one entry; in DevTools make `localStorage.setItem` throw (e.g. fill the quota)
- **Steps:**
  1. Edit the amount; Save.
- **Expected:**
  - Network: none.
  - Saved: unchanged.
  - UI: toast "Couldn't save that" / "Please try again."; the sheet stays open with the edit; the Save button comes back from "Saving…".
- **Source:** `src/pages/NutritionTracker.jsx:125-137`
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-NUT-030 · A food can be removed from the Nutrition page
- **Type:** e2e
- **Priority:** P2
- **Preconditions:** fresh guest; one entry today
- **Steps:**
  1. Tap the row; look for a delete control in the details or edit sheet.
  2. Delete and confirm.
- **Expected:**
  - Network: none.
  - Saved: entry removed from `nutricheck-guest-entries`.
  - UI: a delete control with a confirm (assumed: today it is only in History, which is a long way round for a wrong log); totals drop.
- **Source:** `src/components/FoodDetailSheet.jsx`, `src/components/FoodEditSheet.jsx`, `src/utils/nutritionTracker.js:154`
- **Status:** fail
- **Last result:** fail (2026-12-12.md)

### TC-NUT-031 · Food log survives a reload and other days stay untouched
- **Type:** e2e
- **Priority:** P0
- **Preconditions:** fresh guest; entries today and yesterday
- **Steps:**
  1. Reload `/nutrition`.
  2. Add one more food today; reload.
- **Expected:**
  - Network: none beyond the add.
  - Saved: all entries still in `nutricheck-guest-entries`; yesterday's unchanged.
  - UI: same rows and totals after each reload; yesterday's totals unchanged.
- **Source:** `src/utils/nutritionTracker.js:94` (getTrackerHistory)
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-NUT-032 · Week chart shows each day and opens it on tap
- **Type:** e2e
- **Priority:** P2
- **Preconditions:** fresh guest; food on 3 of the last 7 days
- **Steps:**
  1. Tap each nutrient chip in turn: Calories, Protein, Carbs, Fat, Fiber (the More menu is TC-NUT-049).
  2. Tap the bar for 3 days ago.
- **Expected:**
  - Network: none.
  - Saved: none.
  - UI: bars and "avg … · goal …" follow the chip, the goal being the same target as Goals (1,996 kcal, 100 g protein…); a calorie bar over 110% of the goal is red; the average counts logged days only (assumed); tapping a bar sets the page date to that day and the meals list and totals follow.
- **Source:** `src/components/WeekChart.jsx`
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-NUT-033 · The page's "Today" moves on after midnight
- **Type:** e2e
- **Priority:** P2
- **Preconditions:** fresh guest; Nutrition open before midnight
- **Steps:**
  1. Keep the page open past midnight; tap "Add food" and add a food.
- **Expected:**
  - Network: none beyond the add.
  - Saved: the entry is dated the new day (assumed; the page holds `selectedDate` from load time).
  - UI: the date chip and totals reflect the new day.
- **Source:** `src/pages/NutritionTracker.jsx:88` (selectedDate), `src/components/AddFoodDialog.jsx:27`
- **Status:** fail
- **Last result:** fail (2026-12-12.md)

### TC-NUT-034 · "Needs attention" suggests fixes for a nutrient missed several days
- **Type:** e2e
- **Priority:** P2
- **Preconditions:** fresh guest; 3 past days logged with ~20 g protein each (well under 100 g). AI
- **Steps:**
  1. Open `/nutrition`.
  2. Reload.
  3. Tap Add on one fix.
- **Expected:**
  - Network: 1: one POST gemini { kind: "fixes", misses: [protein low…] }; 2: none (cached 2 days in localStorage `missFixes`).
  - Saved: `missFixes` { signature, fixes, at }.
  - UI: a "Needs attention" card naming protein with the average vs goal and 2-3 fixes; Add opens the add sheet prefilled for today, ready to add.
- **Source:** `src/components/MissesCard.jsx`, `src/utils/misses.js`
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-NUT-035 · Recent and favourite foods re-log in one tap
- **Type:** e2e
- **Priority:** P2
- **Preconditions:** fresh guest; "1 bowl of dal" logged yesterday
- **Steps:**
  1. Open the add sheet; focus the empty box.
  2. Star "dal" in the Recent list.
  3. Pick it.
- **Expected:**
  - Network: no gemini request.
  - Saved: `nutricheck-guest-favorites` gains dal; after Add, an entry with the same nutrition.
  - UI: Recent and Favourites groups in the dropdown; picking a recent adopts its amount (1 bowl).
- **Source:** `src/components/AddFoodDialog.jsx:32`, `src/utils/favorites.js`, `src/components/DishInput.jsx:316`
- **Status:** fail
- **Last result:** fail (2026-12-12.md)

### TC-NUT-036 · Adding offline
- **Type:** e2e
- **Priority:** P1
- **Preconditions:** fresh guest; one recent food; DevTools Network "Offline"
- **Steps:**
  1. Re-log the recent food.
  2. Search a new dish "chole".
  3. Go back online; search again.
- **Expected:**
  - Network: 2: the request fails (no response); 3: succeeds.
  - Saved: 1: entry saved on the device; 2: nothing.
  - UI: 1: toast "✅ Added"; 2: "Couldn't get nutrition" with the busy message and cooldown (an offline-specific message would be better, assumed P3); 3: results show.
- **Source:** `src/utils/nutritionTracker.js:124` (logEntry), `src/components/DishInput.jsx`
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-NUT-037 · Signed-in food log goes to the account and the recipe catalogue
- **Type:** e2e
- **Priority:** P0
- **Preconditions:** signed in; Nutrition page. AI (cached)
- **Steps:**
  1. Search "dal", add it.
  2. Reload; open the app in a second browser signed in to the same account.
- **Expected:**
  - Network: gemini request carries `Authorization: Bearer …`; Firestore add to `users/{uid}/intakeHistory` and `recipes`.
  - Saved: Firestore doc with dish, meal, date, nutrition; nothing in `nutricheck-guest-entries`.
  - UI: no guest banner; the entry shows on both browsers.
- **Source:** `src/utils/nutritionTracker.js:124`, `:286` (recipes)
- **Status:** blocked
- **Last result:** blocked (2026-12-12.md)

### TC-NUT-038 · "Log your first meal" opens the add sheet on Nutrition
- **Type:** e2e
- **Priority:** P2
- **Preconditions:** guest; localStorage cleared; onboarding at its last step
- **Steps:**
  1. Tap "Log your first meal".
  2. Close the sheet; reload.
- **Expected:**
  - Network: none.
  - Saved: none new.
  - UI: 1: lands on `/nutrition` with the Add food sheet open (confirmed in S01); 2: the sheet does not reopen (navigation state cleared).
- **Source:** `src/components/FirstRunGate.jsx`, `src/pages/NutritionTracker.jsx:185`
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-NUT-039 · Entry labels read naturally
- **Type:** e2e
- **Priority:** P3
- **Preconditions:** fresh guest
- **Steps:**
  1. Add 2 pieces of roti; add 1 piece of egg.
- **Expected:**
  - Network: as for adding.
  - Saved: dish labels.
  - UI: "2 pieces of roti" and "1 piece of egg". Seen in S01: "2 piece of Masala roti".
- **Source:** `src/utils/units.js` (cleanDishLabel), `src/utils/nutritionTracker.js:274`
- **Status:** fail
- **Last result:** fail (2026-12-12.md)

### TC-NUT-040 · Add food sheet at 375 px
- **Type:** e2e
- **Priority:** P3
- **Preconditions:** fresh guest; 375×812
- **Steps:**
  1. Open the add sheet, search "dal", scroll the results.
- **Expected:**
  - Network: as TC-NUT-002.
  - Saved: none.
  - UI: the action bar stays at the bottom; cards fit; no horizontal scroll; the close (×) reachable; the "Add food" button does not cover meal rows' Add buttons when scrolled to the end.
- **Source:** `src/components/AddFoodDialog.jsx`, `src/components/DishInput.jsx`
- **Status:** fail
- **Last result:** fail (2026-12-12.md)

### TC-NUT-041 · The day's totals add up numbers stored as text
- **Type:** unit
- **Priority:** P1
- **Preconditions:** none
- **Steps:**
  1. `computeSummary([{nutrition:{calories:"120 kcal",protein:"5g"}},{nutrition:{calories:80,fat:null}}])`.
- **Expected:**
  - Network: n/a.
  - Saved: n/a.
  - UI: returns calories 200, protein 5, fat 0, every nutrientMap key present, no NaN.
- **Source:** `src/utils/nutritionTracker.js:216`
- **Status:** skipped
- **Last result:** skipped (2026-12-12.md)

### TC-NUT-042 · Streak counts days in a row ending today or yesterday
- **Type:** unit
- **Priority:** P2
- **Preconditions:** fake timers at 2026-12-12 00:05
- **Steps:**
  1. `streakOf` with entries on 12-10 and 12-11; with 12-12 too; with only 12-09.
- **Expected:**
  - Network: n/a.
  - Saved: n/a.
  - UI: 2, 3, 0.
- **Source:** `src/utils/nutritionTracker.js:312`
- **Status:** skipped
- **Last result:** skipped (2026-12-12.md)

### TC-NUT-043 · Campaign link parameters are read safely
- **Type:** unit
- **Priority:** P3
- **Preconditions:** none
- **Steps:**
  1. `landingSearchFrom("?q=dal&qty=2&unit=cup")`, `("?q=&qty=2")`, `("?dish=" + 200 × "a" + "&qty=-3&unit=xyz")`.
- **Expected:**
  - Network: n/a.
  - Saved: n/a.
  - UI: { dish "dal", quantity 2, unit "cup", unitExplicit true }; null; dish cut to 80 chars, quantity clamped to a positive default, unit "bowl".
- **Source:** `src/utils/landingSearch.js:38`
- **Status:** skipped
- **Last result:** skipped (2026-12-12.md)

### TC-NUT-044 · gemini function rejects bad requests before any AI call
- **Type:** integration
- **Priority:** P2
- **Preconditions:** QA site function (POST from an allowed origin, e.g. via the dev proxy)
- **Steps:**
  1. POST { kind: "suggestions" } (no dish, no image).
  2. POST { kind: "x", dish: "dal" }.
  3. POST 4 images.
  4. POST one image with mimeType "image/gif".
  5. POST one image with data longer than 1,500,000 chars.
  6. POST a body that is not JSON.
- **Expected:**
  - Network: 400 "Provide a dish or a photo"; 400 "Unknown kind"; 400 "Up to 3 photos per search"; 400 "Unsupported image type"; 413 "Photo too large"; 400 "Invalid JSON body".
  - Saved: daily quota not consumed by any of them.
  - UI: n/a.
- **Source:** `netlify/functions/gemini.mjs:165-282`
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-NUT-045 · Guests get 15 AI lookups a day; cached answers are free
- **Type:** integration
- **Priority:** P1
- **Preconditions:** a test deploy with `GEMINI_DAILY_LIMIT_ANON=2` (do not run against the shared QA quota)
- **Steps:**
  1. POST suggestions for "dal" twice, then for two new dishes.
- **Expected:**
  - Network: "dal" second time 200 { cached: true }; first new dish 200; the next 429 "Daily limit of 2 AI lookups reached. Log in for more."
  - Saved: blob counter per IP for the day.
  - UI: n/a.
- **Source:** `netlify/lib/guard.mjs:97`, `netlify/functions/gemini.mjs:300-314`
- **Status:** blocked
- **Last result:** blocked (2026-12-12.md)

### TC-NUT-046 · foods function: short queries and wrong methods
- **Type:** integration
- **Priority:** P3
- **Preconditions:** QA site
- **Steps:**
  1. GET `/.netlify/functions/foods?q=eg`.
  2. GET `?q=egg`.
  3. POST to the same URL.
- **Expected:**
  - Network: 200 { items: [] }; 200 { items: [...] } up to 8; 405.
  - Saved: none.
  - UI: n/a.
- **Source:** `netlify/functions/foods.mjs`
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-NUT-047 · Old /track links open Nutrition
- **Type:** e2e
- **Priority:** P3
- **Preconditions:** fresh guest
- **Steps:**
  1. Open `/track?q=dal#x`.
- **Expected:**
  - Network: none until a search.
  - Saved: none.
  - UI: URL becomes `/nutrition?q=dal#x` (query and hash kept); Nutrition tab active; tab title "Nutrition · NutriCheck".
- **Source:** `src/routes.js:25`, `src/App.jsx:36`
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-NUT-048 · "Estimate now" fills sugar, saturated fat, omega-3 and vitamin D
- **Type:** e2e
- **Priority:** P2
- **Preconditions:** signed in with a lab report and consent; 2 foods today without extras. AI
- **Steps:**
  1. Tap "Estimate now" on a health tile.
- **Expected:**
  - Network: one POST gemini { kind: "estimate", dishes: [2 names] }.
  - Saved: both entries' nutrition gains the estimated extras (missing ones stay absent, not 0).
  - UI: tiles fill in; food details show the extras with "est.".
- **Source:** `src/pages/NutritionTracker.jsx:146`, `src/utils/health/estimateNow.js`, `netlify/functions/gemini.mjs:249`
- **Status:** blocked
- **Last result:** blocked (2026-12-12.md)

### TC-NUT-049 · Week chart "More" nutrients: limit or goal line, unknown days empty, choice kept for the session
- **Type:** e2e
- **Priority:** P2
- **Preconditions:** fresh guest; foods logged on 3 of the last 7 days, none of them with sugar estimates (plain "1 bowl of dal" entries)
- **Steps:**
  1. On `/nutrition`, tap "More" on the "This week" chart.
  2. Tap "Sugar" under "Fats and sugar".
  3. Reload the page.
  4. Close the tab, open `/nutrition` in a new tab.
- **Expected:**
  - Network: no gemini request (opening the menu or picking a nutrient never calls the AI).
  - Saved: sessionStorage `nutricheck-week-metric` = "sugar"; nothing in localStorage changes.
  - UI: 1: a menu with groups "Fats and sugar", "Vitamins", "Minerals", each nutrient with its icon; 2: the More chip reads "Sugar", the header reads "avg … g · limit N" (a limit, not a goal), days with food but no estimate show dashed empty bars (never a 0 bar), "3 days have foods without estimates (empty bars)." and "AI estimates, not lab results."; 3: Sugar is still selected; 4: the chart is back on Calories.
- **Source:** `src/components/WeekChart.jsx:19-72`, `src/utils/health/weekMetrics.js:15` (rememberMetric), `:42` (weekSeries)
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-NUT-050 · "Estimate now" on the week chart fills a guest's missing nutrient estimates
- **Type:** e2e
- **Priority:** P2
- **Preconditions:** as TC-NUT-049 after step 2 (Sugar selected, 3 days without estimates). AI (1 call)
- **Steps:**
  1. Tap "Estimate now" under the chart.
  2. Reload `/nutrition`; pick More → Sugar again.
- **Expected:**
  - Network: exactly one POST `/.netlify/functions/gemini` { kind: "estimate", dishes: [the week's dish names, at most 20] }.
  - Saved: each of those entries in `nutricheck-guest-entries` gains sugar / saturated fat / omega-3 values; calories, protein and every value already present are unchanged; an extra the AI could not estimate stays absent (not 0).
  - UI: the button reads "Estimating…" and is disabled while waiting; afterwards the bars fill and the "days have foods without estimates" line goes (or counts fewer days); still filled after the reload. With gemini overridden to 502 the bars stay empty, the button comes back, and no entry changes.
- **Source:** `src/components/WeekChart.jsx:108-112`, `src/pages/NutritionTracker.jsx:155` (estimateWeek), `src/utils/health/estimateNow.js:14` (applyEstimates)
- **Status:** blocked
- **Last result:** blocked (2026-12-12.md)

### TC-NUT-051 · The AI reply parser finds the JSON in fenced, chatty or nested answers
- **Type:** unit
- **Priority:** P2
- **Preconditions:** none
- **Steps:**
  1. `extractJsonFromText` on: "```json\n[{\"name\":\"dal\"}]\n```"; "Sure! Here it is: {\"calories\": 150} Hope that helps"; "{\"nutrition\": {\"calories\": 150}}"; "{\"note\": \"a } in text\", \"calories\": 1}"; "no json here"; "{\"a\": [1, 2}".
- **Expected:**
  - Network: n/a.
  - Saved: n/a.
  - UI: the array; { calories 150 }; the inner { calories 150 }; the whole object (brace inside a string ignored); the last two fail in a way the caller can catch (throw or null, never a half-parsed object).
- **Source:** `src/utils/extractJson.js` (extractJsonFromText, firstBalancedJson); existing `tests/extractJsonFromText.test.js`
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-NUT-052 · Tick today's supplement dose on Nutrition
- **Type:** e2e
- **Priority:** P1
- **Preconditions:** signed in; consent given; one report; supplement "Vitamin D3 1000 IU daily" added (TC-FOOD-006) and not taken today
- **Steps:**
  1. Open `/nutrition`; read the supplements card.
  2. Tap the dose's "take now" button.
  3. Reload.
  4. Tap it again (undo).
- **Expected:**
  - Network: 2: a Firestore write setting today's date to the time ("HH:MM") on that supplement's taken days; 4: a write removing it.
  - Saved: `nutricheck-supplement-ticks` holds the tick only until the write is confirmed, then is removed.
  - UI: 1: "1 due today · 0 taken", today's dot "not ticked yet"; 2: at once "1 due today · 1 taken", the button pressed, the Vitamin D tile/ring gains a light supplement segment, the bottom-nav supplement dot (TC-PWA-009) goes; 3: still ticked; 4: back to 0 taken and the segment goes.
- **Source:** `src/components/health/SupplementTracker.jsx:40`, `src/hooks/useSupplements.js` (tick), `src/utils/health/supplementTracker.js:63` (trackerSummary)
- **Status:** blocked
- **Last result:** blocked (2026-12-12.md)

### TC-NUT-053 · A supplement tick made offline is not lost
- **Type:** e2e
- **Priority:** P1
- **Preconditions:** as TC-NUT-052 step 1; DevTools Network "Offline"
- **Steps:**
  1. Tick the dose.
  2. Reload while still offline.
  3. Go online; reload.
- **Expected:**
  - Network: 1-2: Firestore write fails or queues; 3: the tick is written on load.
  - Saved: 1-2: `nutricheck-supplement-ticks` = { "<suppId>": { "<today>": "HH:MM" } }; 3: the key is removed once the save is confirmed and the account has today's tick.
  - UI: ticked at every step; no error that suggests the tick was lost.
- **Source:** `src/hooks/useSupplements.js` (flush, tick), `src/utils/health/supplementTracker.js:147` (PENDING_KEY)
- **Status:** blocked
- **Last result:** blocked (2026-12-12.md)

### TC-NUT-054 · A weekly supplement dose counts one seventh a day for a week
- **Type:** unit
- **Priority:** P1
- **Preconditions:** none; supplement { nutrient "vitaminD", dose 60000 IU, schedule weekly on Sunday, taken { "2026-12-06": "09:00" } }
- **Steps:**
  1. `supplementShare([supp], "vitaminD", "IU", d)` for d = 2026-12-06, 2026-12-12, 2026-12-13.
  2. The same supplement with schedule daily and dose 1000 IU taken on 2026-12-12, for 2026-12-12 and 2026-12-13.
  3. A dose in a unit that cannot be converted to the ring's unit.
- **Expected:**
  - Network: n/a.
  - Saved: n/a.
  - UI: 1: 8571.43, 8571.43, 0 (the 7-day window ends); 2: 1000, then 0; 3: 0, and `supplementBreakdown` lists it with "Not counted: this unit can't be converted."
- **Source:** `src/utils/health/supplementTracker.js:73` (windowDays), `:82` (coveringTick), `:97` (supplementShare), `:123`
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-NUT-055 · Missed and upcoming weekly doses are listed without advice
- **Type:** unit
- **Priority:** P2
- **Preconditions:** none; today 2026-12-12 (Saturday); weekly supplement due Wednesdays, created 2026-12-01, not taken on 2026-12-09; another weekly due Mondays; a daily one
- **Steps:**
  1. `missedDoses`, `laterThisWeek`, `adherenceDots` and `trackerSummary` for the three on 2026-12-12.
  2. The Wednesday supplement created 2026-12-10 instead.
- **Expected:**
  - Network: n/a.
  - Saved: n/a.
  - UI: 1: one missed line "<name>: missed Wednesday"; later this week "<name> … due Monday" (daily never listed); dots oldest first ending today with Wednesday "missed"; summary "1 due today · 0 taken"; 2: no missed line, and dots before 12-10 are "before".
- **Source:** `src/utils/health/supplementTracker.js:19-70`
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

## food

### TC-FOOD-001 · A guest opening Food sees a sign-in prompt, not a broken page
- **Type:** e2e
- **Priority:** P2
- **Preconditions:** fresh guest
- **Steps:**
  1. Open `/nutrition/food`.
- **Expected:**
  - Network: no Firestore reads for health data.
  - Saved: nothing.
  - UI: "Your goals" back link, heading "Food", the guest banner, "See your lab results · Open →" and the disclaimer; no spinner stuck on "Loading…".
- **Source:** `src/pages/Food.jsx`
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-FOOD-002 · Old Food links land on the Food page
- **Type:** e2e
- **Priority:** P2
- **Preconditions:** fresh guest
- **Steps:**
  1. Open `/profile/health?tab=food`.
  2. Open `/nutrition/goals?tab=food`.
- **Expected:**
  - Network: none.
  - Saved: none.
  - UI: both end on `/nutrition/food` with history replaced (Back does not bounce to the old URL). Confirmed for step 1 in S01.
- **Source:** `src/App.jsx:31` (LegacyHealth), `src/utils/health/routes.js`, `src/pages/ProfileNutrition.jsx` (tab=food)
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-FOOD-003 · "Your goals" goes back to Profile
- **Type:** e2e
- **Priority:** P3
- **Preconditions:** fresh guest; on `/nutrition/food`
- **Steps:**
  1. Tap "Your goals".
- **Expected:**
  - Network: none.
  - Saved: none.
  - UI: `/profile` opens.
- **Source:** `src/pages/Food.jsx`
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-FOOD-004 · Signed in without a lab report: Food points to Health
- **Type:** e2e
- **Priority:** P2
- **Preconditions:** signed in; no health reports
- **Steps:**
  1. Open `/nutrition/food`.
- **Expected:**
  - Network: Firestore read of `users/{uid}/healthReports` (empty).
  - Saved: none.
  - UI: "Food ideas come from your lab results. Add a report in Health to see them." with a working Health link.
- **Source:** `src/pages/Food.jsx`
- **Status:** blocked
- **Last result:** blocked (2026-12-12.md)

### TC-FOOD-005 · Adding a suggested food from the Food page logs it on Nutrition
- **Type:** e2e
- **Priority:** P1
- **Preconditions:** signed in; consent given; one report with a low marker (e.g. low iron)
- **Steps:**
  1. Open `/nutrition/food`; open a focus; tap Add on a food.
  2. Tap "Add to …" in the sheet.
- **Expected:**
  - Network: Firestore add to `intakeHistory`; no gemini request (nutrition comes with the suggestion).
  - Saved: one entry for today with the suggestion's quantity, unit and nutrition.
  - UI: lands on `/nutrition` with the add sheet open and prefilled for the meal of the hour; after adding, totals update; Back from Nutrition does not reopen the sheet.
- **Source:** `src/pages/Food.jsx` (onAdd), `src/pages/NutritionTracker.jsx:176` (healthAdd)
- **Status:** blocked
- **Last result:** blocked (2026-12-12.md)

### TC-FOOD-006 · My supplements: add, edit and delete
- **Type:** e2e
- **Priority:** P1
- **Preconditions:** signed in; consent; one report
- **Steps:**
  1. Open `/nutrition/food#supplements`.
  2. Add "Vitamin D3 1000 IU daily"; edit the dose; delete it and confirm.
- **Expected:**
  - Network: Firestore writes under the user's supplements collection.
  - Saved: added, updated, then removed with its taken days.
  - UI: the Supplements row opens and scrolls into view on load; confirm text "Delete Vitamin D3? Its taken days go too."; cancel keeps it.
- **Source:** `src/components/health/MySupplements.jsx:21`, `src/utils/health/supplementStore.js`
- **Status:** blocked
- **Last result:** blocked (2026-12-12.md)

### TC-FOOD-007 · Food page at 375 px
- **Type:** e2e
- **Priority:** P3
- **Preconditions:** guest (and signed in with report when available)
- **Steps:**
  1. View `/nutrition/food` at 375×812 and desktop.
- **Expected:**
  - Network: none.
  - Saved: none.
  - UI: nothing cut off; the last link clears the bottom nav.
- **Source:** `src/pages/Food.jsx`
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

## body

### TC-BODY-001 · A guest with no plan sees today's suggested workout
- **Type:** e2e
- **Priority:** P2
- **Preconditions:** fresh guest; no exercises
- **Steps:**
  1. Open `/body`.
- **Expected:**
  - Network: none.
  - Saved: none.
  - UI: guest banner; "20 sets left · 0 / 20 sets"; "Today: <session>" with its exercises at 0/n; "This week" body parts; week chart; "Add exercise" button. (S01: "Chest & arms", 6 exercises.)
- **Source:** `src/pages/Workout.jsx`, `src/utils/currentPlan.js`
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-BODY-002 · Log a planned exercise from today's list
- **Type:** e2e
- **Priority:** P0
- **Preconditions:** fresh guest; `/body`
- **Steps:**
  1. Tap "Chest press".
  2. Leave the prefilled 4 sets; tap "Log 4 sets · 650 kg".
- **Expected:**
  - Network: none.
  - Saved: `nutricheck-guest-exercises` gains { exerciseId, name "Chest press", kind "reps", amount.sets [4 sets], calories > 0, date today }.
  - UI: toast "✅ Logged" (or a personal-best toast); the sheet closes; Chest press shows "Done: 12×15 · 10×17.5 · 8×20 · 6×22.5 kg 4/4"; "16 sets left"; Chest 4/8 this week; Home Body tile 4 of 20 sets. Confirmed in S01.
- **Source:** `src/components/AddExerciseDialog.jsx:176` (handleAdd), `src/utils/exerciseTracker.js:62`
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-BODY-003 · Search and log any exercise; the sheet stays open for the next
- **Type:** e2e
- **Priority:** P1
- **Preconditions:** fresh guest; `/body`
- **Steps:**
  1. Tap "Add exercise"; type "squat"; pick "Squats".
  2. Enter 3 sets of 10 × 40 kg; log.
  3. Log "Pull-ups" 3 × 8 with weight empty.
- **Expected:**
  - Network: none.
  - Saved: two entries.
  - UI: after each log the sheet returns to the list and an "Added" summary counts both with kcal; bodyweight sets accepted with empty weight.
- **Source:** `src/components/AddExerciseDialog.jsx`
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-BODY-004 · An exercise not in the list is matched or created with AI
- **Type:** e2e
- **Priority:** P2
- **Preconditions:** fresh guest; Add exercise sheet. AI (2 calls)
- **Steps:**
  1. Type "bench pressing" and wait 1 s.
  2. Clear; type "zercher squat" and wait 1 s; tap Add "Zercher squat".
- **Expected:**
  - Network: one POST gemini { kind: "exercise", text, known: [...] } each, sent automatically after 700 ms (not on every keystroke).
  - Saved: 2: `nutricheck-custom-exercises` gains the new exercise; logging it stores `def` on the entry.
  - UI: 1: toast "Matched · bench pressing → Bench press" and that exercise opens; 2: a "new exercise" card with name, body part and Add.
- **Source:** `src/components/AddExerciseDialog.jsx:134` (askAI), `:162` (auto ask), `src/utils/customExercise.js`
- **Status:** fail
- **Last result:** fail (2026-12-12.md)

### TC-BODY-005 · AI exercise lookup failure offers Try again and saves nothing
- **Type:** e2e
- **Priority:** P2
- **Preconditions:** Add exercise sheet; gemini overridden to 502
- **Steps:**
  1. Type "zercher squat"; wait.
  2. Tap "Try again".
- **Expected:**
  - Network: 3 attempts, then 3 more after Try again.
  - Saved: nothing.
  - UI: an error card with the message and "Try again"; no custom exercise created.
- **Source:** `src/components/AddExerciseDialog.jsx:147`
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-BODY-006 · Sets editor validation
- **Type:** e2e
- **Priority:** P2
- **Preconditions:** Add exercise sheet with "Bicep curls" open
- **Steps:**
  1. Set reps to 0 on every set.
  2. Type -5 kg; type 2.5 kg; type "abc".
  3. Remove all sets.
- **Expected:**
  - Network: none.
  - Saved: nothing until a valid log.
  - UI: Log disabled when no set has reps (kcal 0); negative weight not accepted; 2.5 accepted; non-numeric ignored; with no sets the Log button is disabled.
- **Source:** `src/components/SetsEditor.jsx`, `src/components/AddExerciseDialog.jsx:362`
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-BODY-007 · A double tap on Log saves one entry
- **Type:** e2e
- **Priority:** P1
- **Preconditions:** Add exercise sheet with valid sets
- **Steps:**
  1. Double-click the Log button.
- **Expected:**
  - Network: none.
  - Saved: one entry.
  - UI: one toast.
- **Source:** `src/components/AddExerciseDialog.jsx:177` (saving guard)
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-BODY-008 · "+ Set" on a logged exercise copies the last set
- **Type:** e2e
- **Priority:** P3
- **Preconditions:** one exercise logged today that is not in today's plan
- **Steps:**
  1. Tap "+ Set" on its card.
- **Expected:**
  - Network: none.
  - Saved: after Log, one more entry for that exercise.
  - UI: the sheet opens on that exercise with one set equal to the last; logging closes the sheet.
- **Source:** `src/pages/Workout.jsx` (addSet)
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-BODY-009 · A future day shows the planned workout and cannot be logged
- **Type:** e2e
- **Priority:** P2
- **Preconditions:** fresh guest
- **Steps:**
  1. Set the date chip to 3 days ahead.
  2. Try 29 days ahead.
- **Expected:**
  - Network: none.
  - Saved: none.
  - UI: 1: "Planned" list (or "No workout planned for this day."), no "Add exercise" button, tapping an exercise opens How-to only; 2: not selectable (limit 28 days).
- **Source:** `src/pages/Workout.jsx` (isFuture, ahead), `src/components/DateChip.jsx`
- **Status:** fail
- **Last result:** fail (2026-12-12.md)

### TC-BODY-010 · Log exercise for yesterday
- **Type:** e2e
- **Priority:** P2
- **Preconditions:** fresh guest
- **Steps:**
  1. Set the page date chip to yesterday; Add exercise; log one.
- **Expected:**
  - Network: none.
  - Saved: entry dated yesterday.
  - UI: today's summary unchanged; streak counts yesterday; week chart bar for yesterday.
- **Source:** `src/pages/Workout.jsx`, `src/components/AddExerciseDialog.jsx`
- **Status:** fail
- **Last result:** fail (2026-12-12.md)

### TC-BODY-011 · Reschedule today's workout to tomorrow and back
- **Type:** e2e
- **Priority:** P2
- **Preconditions:** fresh guest; a weekday Mon-Sat; nothing logged today
- **Steps:**
  1. Tap "Reschedule"; tap "Reschedule" in the popup.
  2. Tap "Schedule today"; confirm.
  3. Repeat step 1 on a Sunday.
- **Expected:**
  - Network: none.
  - Saved: `userProfile.gym.shift` set for this week, then null.
  - UI: 1: today becomes "Rest day", popup if a session no longer fits ("… won't fit this week: missed."); 2: today's workout returns; 3: "Can't train today? Not possible."
- **Source:** `src/pages/Workout.jsx:118-156`
- **Status:** blocked
- **Last result:** blocked (2026-12-12.md)

### TC-BODY-012 · Body log survives a reload
- **Type:** e2e
- **Priority:** P0
- **Preconditions:** fresh guest; 2 exercises logged today, 1 yesterday
- **Steps:**
  1. Reload `/body`; switch to yesterday.
- **Expected:**
  - Network: none.
  - Saved: unchanged.
  - UI: same sets done, totals and chart as before the reload.
- **Source:** `src/utils/exerciseTracker.js` (getExerciseEntries)
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-BODY-013 · Build and save a workout plan
- **Type:** e2e
- **Priority:** P1
- **Preconditions:** fresh guest; `/body/goals`
- **Steps:**
  1. Pick level "Some", 4 days a week, a focus; read the plan.
  2. Tap Save.
  3. Open `/body`.
- **Expected:**
  - Network: none (template plan).
  - Saved: `userProfile.workoutsPerWeek` 4 and `userProfile.gym` { level, focus, perDay, start: today, plan.sessions (4) }.
  - UI: toast "✅ Plan saved · 4 days a week. Your workouts follow it from today."; Body shows today's session from the new plan; Profile's Workout plan row shows "4 days · Some · <focus>".
- **Source:** `src/pages/GymPlanner.jsx:196` (save)
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-BODY-014 · Impossible plan answers are explained
- **Type:** e2e
- **Priority:** P3
- **Preconditions:** `/body/goals`
- **Steps:**
  1. Level "New"; tap the highest days-per-week value; tap a per-day option that is greyed.
- **Expected:**
  - Network: none.
  - Saved: none.
  - UI: a note "N days can't give every muscle enough work for beginners… Try … days"; greyed per-day options are disabled.
- **Source:** `src/pages/GymPlanner.jsx:278-300`
- **Status:** blocked
- **Last result:** blocked (2026-12-12.md)

### TC-BODY-015 · AI plan: generate, slow answer and failure
- **Type:** e2e
- **Priority:** P2
- **Preconditions:** `/body/goals` with answers changed. AI (1 call)
- **Steps:**
  1. Tap the generate button.
  2. Repeat with gemini overridden to 502.
- **Expected:**
  - Network: POST gemini { kind: "plan", motive/level/focus/perWeek/parts/current } with a 20 s timeout, up to 3 tries.
  - Saved: nothing until Save.
  - UI: 1: the plan updates with the AI note; 2: toast "The AI took too long…"/error; the previous plan stays.
- **Source:** `src/pages/GymPlanner.jsx:164` (generate), `src/utils/gemini.jsx` (suggestPlanWithAI)
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-BODY-016 · Editing the plan: reset a day, reset all with confirm
- **Type:** e2e
- **Priority:** P2
- **Preconditions:** a saved plan on `/body/goals`
- **Steps:**
  1. Change one exercise's sets; reset that day.
  2. Edit again; "put the whole plan back"; cancel; then confirm.
  3. Edit; change the answers and make a new plan; confirm.
- **Expected:**
  - Network: none.
  - Saved: after Save, the custom plan or the generated one as chosen.
  - UI: confirm texts "Put the whole plan back to the generated one? Your changes will be lost." and "Make a new plan from your answers? Your edits will be replaced."; cancel keeps edits.
- **Source:** `src/pages/GymPlanner.jsx:191`, `:347`
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-BODY-017 · Old /workout and /planner links
- **Type:** e2e
- **Priority:** P3
- **Preconditions:** fresh guest
- **Steps:**
  1. Open `/workout`; then `/planner`.
- **Expected:**
  - Network: none.
  - Saved: none.
  - UI: `/body` and `/body/goals`; titles "Body · NutriCheck" and "Workout plan · NutriCheck".
- **Source:** `src/routes.js:25`
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-BODY-018 · How-to sheet for an exercise
- **Type:** e2e
- **Priority:** P3
- **Preconditions:** `/body`
- **Steps:**
  1. Tap the "How to do Chest press" icon.
- **Expected:**
  - Network: a clip from the R2 bucket if one exists, else none.
  - Saved: `nutricheck-videos-seen` may update.
  - UI: a sheet with form cues and the clip (or cues only); closes cleanly.
- **Source:** `src/hooks/useHowTo.jsx`, `src/components/HowToSheet.jsx`
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-BODY-019 · Logging exercise offline
- **Type:** e2e
- **Priority:** P2
- **Preconditions:** fresh guest; DevTools offline
- **Steps:**
  1. Log a planned exercise.
  2. Go online; reload.
- **Expected:**
  - Network: none.
  - Saved: entry on the device.
  - UI: logged normally; still there after the reload.
- **Source:** `src/utils/exerciseTracker.js`
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-BODY-020 · Signed-in exercises go to the account; guest ones merge on sign-in
- **Type:** e2e
- **Priority:** P1
- **Preconditions:** guest with 2 exercises logged; then sign in to an account that has 1 exercise
- **Steps:**
  1. Sign in; open `/body` and Body History.
  2. Reload.
- **Expected:**
  - Network: Firestore writes to `users/{uid}/exercises` for the 2 guest entries.
  - Saved: `nutricheck-guest-exercises` emptied; account has 3, no duplicates after the reload.
  - UI: all 3 shown.
- **Source:** `src/utils/exerciseTracker.js`
- **Status:** blocked
- **Last result:** blocked (2026-12-12.md)

### TC-BODY-021 · Body page and workout plan at 375 px
- **Type:** e2e
- **Priority:** P3
- **Preconditions:** fresh guest with a few logs
- **Steps:**
  1. View `/body` and `/body/goals` at 375×812 and desktop; open the Add exercise sheet.
- **Expected:**
  - Network: none.
  - Saved: none.
  - UI: sets grid fits; "Add exercise" does not cover the last row; pills wrap; no horizontal scroll.
- **Source:** `src/pages/Workout.jsx`, `src/pages/GymPlanner.jsx`
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-BODY-022 · Log a timed cardio exercise; calories use the body weight and intensity
- **Type:** e2e
- **Priority:** P1
- **Preconditions:** fresh guest (70 kg); `/body`
- **Steps:**
  1. Tap "Add exercise"; type "cycling"; pick a timed cardio exercise (hint shows minutes).
  2. Leave 30 min and Moderate; note the kcal on the button.
  3. Tap Hard; then tap the 45 quick pick.
  4. Tap "Add · N kcal burned".
- **Expected:**
  - Network: none.
  - Saved: `nutricheck-guest-exercises` gains { kind "time", amount { minutes 45, intensity "hard" }, calories N, date today }.
  - UI: "An estimate for 70 kg…" note; kcal rises from Moderate to Hard and again from 30 to 45 min; toast "🔥 N kcal burned"; the entry shows on Body today and its kcal on the Home Body tile.
- **Source:** `src/components/AddExerciseDialog.jsx:340-366`, `src/utils/exercises.js:234` (caloriesBurned)
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-BODY-023 · Log distance and steps exercises within sensible limits
- **Type:** e2e
- **Priority:** P2
- **Preconditions:** fresh guest; Add exercise sheet open
- **Steps:**
  1. Pick a distance exercise (e.g. Running); tap Less until it stops; type 0, then -2, then 2.5.
  2. Add it.
  3. Pick "Walking (steps)"; tap Less until it stops; tap the 10000 quick pick; add it.
- **Expected:**
  - Network: none.
  - Saved: two entries: { kind "distance", amount.km 2.5 } and { kind "steps", amount.steps 10000 }, each with calories > 0.
  - UI: distance never goes below 0.5 km nor steps below 100 (0 and negatives refused or snapped back); the Add button is disabled whenever kcal is 0; both rows show on Body with their kcal.
- **Source:** `src/components/AddExerciseDialog.jsx:351-356`, `src/utils/exercises.js:246-250`
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-BODY-024 · A new body weight changes the burn estimate for the next log
- **Type:** e2e
- **Priority:** P2
- **Preconditions:** fresh guest (70 kg); one 30 min Moderate timed cardio logged today (TC-BODY-022)
- **Steps:**
  1. On `/profile` change Weight to 90; Save.
  2. Open `/body`; Add exercise; pick the same exercise, 30 min Moderate.
- **Expected:**
  - Network: none.
  - Saved: the new entry's calories ≈ 90/70 of the first one; the first entry keeps its kcal (assumed: a past log is not rewritten).
  - UI: the note reads "An estimate for 90 kg…"; the button kcal is higher than the first log's.
- **Source:** `src/pages/Workout.jsx` (weightKg passed to AddExerciseDialog), `src/utils/exercises.js:228` (burnFrom)
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-BODY-025 · Edit a plan day: remove one exercise and add another
- **Type:** e2e
- **Priority:** P2
- **Preconditions:** fresh guest; a saved plan (TC-BODY-013) on `/body/goals`
- **Steps:**
  1. Tap an exercise on Day 1; in its sheet remove it from the day.
  2. Tap Add on Day 1; pick an exercise that is not already on that day.
  3. Tap "Save plan"; open `/body` on a day that uses Day 1's session.
- **Expected:**
  - Network: none.
  - Saved: `userProfile.gym` plan Day 1 without the removed exercise and with the added one (marked as your own plan).
  - UI: the day shows as edited with a reset option; exercises already on the day are not offered in the add list; "This is your own plan, so changing the answers won't change it."; Body's today list matches the edited day.
- **Source:** `src/pages/GymPlanner.jsx:392-400`, `src/components/PlanExerciseSheet.jsx`, `src/components/AddPlanExerciseSheet.jsx`, `src/utils/gymPlan.js` (planEdit.removeExercise, planEdit.addExercise)
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-BODY-026 · Popular plan presets fill the answers; "Research-checked" explains the plan
- **Type:** e2e
- **Priority:** P3
- **Preconditions:** fresh guest; `/body/goals` with no saved plan
- **Steps:**
  1. Tap "Starter".
  2. Tap "Upper body".
  3. Tap "Research-checked".
- **Expected:**
  - Network: none.
  - Saved: nothing until Save.
  - UI: 1: the chosen preset is highlighted and the answers below show New, 3 days, 5 per day, Balanced; the week shows 3 sessions; 2: Some, 4 days, Upper; 3: a sheet explaining how the plan is checked opens and closes cleanly.
- **Source:** `src/pages/GymPlanner.jsx:248-258`, `:327`, `src/utils/planFix.js:253` (PRESETS), `src/components/ResearchSheet.jsx`
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-BODY-027 · Exercise burn maths
- **Type:** unit
- **Priority:** P2
- **Preconditions:** none
- **Steps:**
  1. `caloriesBurned` for a time exercise 30 min at 70 kg and at 90 kg; Light vs Hard; 0 min; minutes "abc".
  2. For "walk-steps" with 6000 steps; for a distance exercise with 0 km.
  3. For a reps exercise with sets [] and with one set of 0 reps.
- **Expected:**
  - Network: n/a.
  - Saved: n/a.
  - UI: proportional to weight; Hard > Light; 0, 0 (never NaN or negative); steps > 0; 0; 0.
- **Source:** `src/utils/exercises.js:228-252`
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-BODY-028 · Tapping a body part in "This week" opens Add exercise for that part
- **Type:** e2e
- **Priority:** P2
- **Preconditions:** fresh guest; `/body` today with the suggested plan (Chest shows 0/8 sets)
- **Steps:**
  1. In "This week", tap the Chest row.
  2. Log Chest press 4 sets from the sheet; close it.
- **Expected:**
  - Network: none.
  - Saved: 4 sets of Chest press in `nutricheck-guest-exercises`.
  - UI: 1: the Add exercise sheet opens showing chest exercises; 2: the Chest row reads "4/8 sets" with a blue or green bar, the week chart and Home Body tile follow.
- **Source:** `src/pages/Workout.jsx:206-208`, `src/components/MuscleProgress.jsx`
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

## hydration

### TC-HYD-001 · Add a glass of water
- **Type:** e2e
- **Priority:** P0
- **Preconditions:** fresh guest; `/hydration`
- **Steps:**
  1. Tap "Add water"; leave 1 glass; tap "Add 250 ml".
- **Expected:**
  - Network: none.
  - Saved: `nutricheck-water` = { "<today>": { ml: 250, logs: [{ id, ml: 250, at }] } }.
  - UI: ring "2.25 L to go", "250 ml / 2.5 L", Today 10%; the Water row lists "250 ml" with the time and "1 glass"; week bar; Home tile "250 ml of 2.5 L".
- **Source:** `src/components/AddWaterSheet.jsx:40`, `src/hooks/useWater.js` (add), `src/utils/water.js` (saveWaterDay)
- **Status:** fail
- **Last result:** fail (2026-12-12.md)

### TC-HYD-002 · Amounts and units convert correctly
- **Type:** e2e
- **Priority:** P2
- **Preconditions:** Add water sheet open
- **Steps:**
  1. Pick Bottle; tap More twice (1.5).
  2. Pick Litre; tap Less until it stops.
  3. Tap More until it stops.
- **Expected:**
  - Network: none.
  - Saved: after Add, 750 ml for step 1.
  - UI: "1 bottle = 500 ml", button "Add 750 ml"; Less disabled at ¼; More disabled at 6.
- **Source:** `src/components/AddWaterSheet.jsx`, `src/utils/waterMath.js:32-51`
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-HYD-003 · A double tap on Add adds the water once
- **Type:** e2e
- **Priority:** P1
- **Preconditions:** fresh guest; Add water sheet open on 1 glass
- **Steps:**
  1. Double-click "Add 250 ml".
- **Expected:**
  - Network: none.
  - Saved: one log of 250 ml.
  - UI: 250 ml total. Seen in S01: two logs (500 ml) a few ms apart.
- **Source:** `src/components/AddWaterSheet.jsx:40`
- **Status:** fail
- **Last result:** fail (2026-12-12.md)

### TC-HYD-004 · Water cannot be logged for a future day
- **Type:** e2e
- **Priority:** P2
- **Preconditions:** fresh guest
- **Steps:**
  1. Try to set the date chip to tomorrow; if allowed, add a glass.
- **Expected:**
  - Network: none.
  - Saved: nothing for tomorrow (assumed, as Mind refuses future days).
  - UI: future dates not selectable, or Add disabled for them.
- **Source:** `src/hooks/useWater.js` (add has no future check), `src/components/DateChip.jsx`
- **Status:** fail
- **Last result:** fail (2026-12-12.md)

### TC-HYD-005 · Water for an earlier day
- **Type:** e2e
- **Priority:** P2
- **Preconditions:** fresh guest
- **Steps:**
  1. Set the date chip to yesterday; add 1 litre.
- **Expected:**
  - Network: none.
  - Saved: yesterday's day { ml: 1000 }.
  - UI: label "That day"; today's Home tile unchanged; yesterday's week bar 1 L; "Goal met" unchanged (1 L < 2.5 L).
- **Source:** `src/pages/Water.jsx`
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-HYD-006 · The water goal follows the weight unless set by hand
- **Type:** e2e
- **Priority:** P1
- **Preconditions:** fresh guest (70 kg)
- **Steps:**
  1. Read the goal on `/hydration`.
  2. On Profile change weight to 80; Save; reopen `/hydration`.
  3. On Goals set Daily water to 3 L; Save; reopen.
- **Expected:**
  - Network: none.
  - Saved: 3: `userProfile.waterGoal` 3000.
  - UI: 2.5 L; then 2.75 L (35 ml/kg, steps of 250); then 3 L everywhere (Hydration, Home, History day cards).
- **Source:** `src/utils/waterMath.js:13-16`, `src/hooks/useGoals.js:86`
- **Status:** fail
- **Last result:** fail (2026-12-12.md)

### TC-HYD-007 · Reaching the goal is shown
- **Type:** e2e
- **Priority:** P3
- **Preconditions:** fresh guest; 2.25 L logged today
- **Steps:**
  1. Add 1 glass; then 1 more.
- **Expected:**
  - Network: none.
  - Saved: 2.5 L, then 2.75 L.
  - UI: "goal reached", ring full; left stays 0, not negative; Today 100% (not 110%).
- **Source:** `src/pages/Water.jsx`, `src/utils/waterMath.js:26` (waterPct)
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-HYD-008 · Week bars, average and goal-met count
- **Type:** e2e
- **Priority:** P2
- **Preconditions:** fresh guest; 2.5 L on 2 of the last 7 days, 1 L on 1 day
- **Steps:**
  1. Read the summary; tap the 1 L bar.
- **Expected:**
  - Network: none.
  - Saved: none.
  - UI: "Goal met 2 of 7 days"; daily average rounded to 50 ml; tapping a bar opens that day.
- **Source:** `src/pages/Water.jsx`, `src/components/DayBars.jsx`
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-HYD-009 · Water survives a reload
- **Type:** e2e
- **Priority:** P1
- **Preconditions:** fresh guest; water on 2 days
- **Steps:**
  1. Reload `/hydration`.
- **Expected:**
  - Network: none.
  - Saved: unchanged.
  - UI: same totals and logs.
- **Source:** `src/utils/water.js`
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-HYD-010 · Water offline
- **Type:** e2e
- **Priority:** P2
- **Preconditions:** fresh guest; DevTools offline
- **Steps:**
  1. Add a glass; go online; reload.
- **Expected:**
  - Network: none.
  - Saved: on the device.
  - UI: added and still there.
- **Source:** `src/utils/water.js`
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-HYD-011 · Signed-in water is mirrored to the account
- **Type:** e2e
- **Priority:** P1
- **Preconditions:** signed in
- **Steps:**
  1. Add a glass; open the app in another browser signed in to the same account.
- **Expected:**
  - Network: Firestore set `users/{uid}/water/{date}`.
  - Saved: device and account.
  - UI: the second browser shows it.
- **Source:** `src/utils/water.js` (saveWaterDay)
- **Status:** blocked
- **Last result:** blocked (2026-12-12.md)

### TC-HYD-012 · Signing in keeps guest water logged on a day the account already has
- **Type:** e2e
- **Priority:** P1
- **Preconditions:** account has 500 ml today; as a guest on a fresh device add 750 ml today
- **Steps:**
  1. Sign in; open `/hydration`.
- **Expected:**
  - Network: Firestore write for today.
  - Saved: today = 1,250 ml with all three logs (assumed: drinks are merged, not dropped).
  - UI: 1.25 L. (The merge keeps the account's day whole when both have the date, so the 750 ml would be lost.)
- **Source:** `src/utils/water.js` (getWaterDaysRaw: `{ ...local, ...remote }`)
- **Status:** blocked
- **Last result:** blocked (2026-12-12.md)

### TC-HYD-013 · Old /water link
- **Type:** e2e
- **Priority:** P3
- **Preconditions:** fresh guest
- **Steps:**
  1. Open `/water`.
- **Expected:**
  - Network: none.
  - Saved: none.
  - UI: `/hydration` (confirmed in S01); Hydration tab active.
- **Source:** `src/routes.js:25`
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-HYD-014 · Guests are told water stays on this device
- **Type:** e2e
- **Priority:** P3
- **Preconditions:** fresh guest
- **Steps:**
  1. Open `/hydration` and `/mind`.
- **Expected:**
  - Network: none.
  - Saved: none.
  - UI: the guest banner, as on Nutrition and Body (assumed; S01 shows none on these two pages).
- **Source:** `src/pages/Water.jsx`, `src/pages/Meditate.jsx`
- **Status:** fail
- **Last result:** fail (2026-12-12.md)

### TC-HYD-015 · Hydration page at 375 px
- **Type:** e2e
- **Priority:** P3
- **Preconditions:** fresh guest with 8 drinks today
- **Steps:**
  1. View `/hydration` at 375×812 and desktop; open the add sheet.
- **Expected:**
  - Network: none.
  - Saved: none.
  - UI: ring, rows and unit chips fit; no horizontal scroll.
- **Source:** `src/pages/Water.jsx`, `src/components/DrinksCard.jsx`
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-HYD-016 · Water maths
- **Type:** unit
- **Priority:** P2
- **Preconditions:** none
- **Steps:**
  1. `waterGoalOf({ weight: 70 })`, `({ weight: 10 })`, `({ weight: 200 })`, `({ waterGoal: 3100 })`.
  2. `addLog(undefined, 0)`, `addLog(undefined, -100)`, `editLog(day, id, 0)`, `normalizeDay({ ml: "x" })`.
- **Expected:**
  - Network: n/a.
  - Saved: n/a.
  - UI: 2500, 2000, 5000, 3000 (snapped to 250 within 1000-5000); empty day twice; the log removed; `{ ml: 0, logs: [] }`.
- **Source:** `src/utils/waterMath.js`
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

## mind

### TC-MIND-001 · Add a meditation session
- **Type:** e2e
- **Priority:** P0
- **Preconditions:** fresh guest; `/mind`
- **Steps:**
  1. Tap "Add meditation"; leave 10; tap "Add 10 min".
- **Expected:**
  - Network: none.
  - Saved: `nutricheck-meditation` today { minutes: 10, logs: [{ id, minutes: 10, at }] }.
  - UI: ring "goal reached", "10 min / 10 min"; a Meditation row with the time; Home Mind tile 10 of 10 min; streak 1d.
- **Source:** `src/components/SessionsCard.jsx`, `src/hooks/useMeditation.js` (add), `src/utils/meditation.js`
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-MIND-002 · Minutes stepper and presets
- **Type:** e2e
- **Priority:** P3
- **Preconditions:** Add meditation sheet open
- **Steps:**
  1. Tap Less until it stops; tap each preset; tap More many times.
- **Expected:**
  - Network: none.
  - Saved: none.
  - UI: Less disabled at 1; presets set the value; More stops at 3 × the max goal; the button text follows.
- **Source:** `src/components/SessionsCard.jsx:12`
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-MIND-003 · A double tap on Add adds the session once
- **Type:** e2e
- **Priority:** P1
- **Preconditions:** Add meditation sheet open
- **Steps:**
  1. Double-click "Add 10 min".
- **Expected:**
  - Network: none.
  - Saved: one log.
  - UI: 10 min, not 20.
- **Source:** `src/components/SessionsCard.jsx:33`
- **Status:** fail
- **Last result:** fail (2026-12-12.md)

### TC-MIND-004 · No meditation on future days
- **Type:** e2e
- **Priority:** P2
- **Preconditions:** fresh guest
- **Steps:**
  1. Try to set the date chip to tomorrow; if allowed, add 5 min.
- **Expected:**
  - Network: none.
  - Saved: nothing for tomorrow.
  - UI: future days not selectable or Add refused (the page's `add` has no future check; only `addFor` does).
- **Source:** `src/hooks/useMeditation.js` (add vs addFor)
- **Status:** fail
- **Last result:** fail (2026-12-12.md)

### TC-MIND-005 · Meditation for yesterday
- **Type:** e2e
- **Priority:** P2
- **Preconditions:** fresh guest
- **Steps:**
  1. Set the date chip to yesterday; add 15 min.
- **Expected:**
  - Network: none.
  - Saved: yesterday { minutes: 15 }.
  - UI: label "That day"; today unchanged; week bar; streak counts it.
- **Source:** `src/pages/Meditate.jsx`
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-MIND-006 · Ring and week use the meditation goal
- **Type:** e2e
- **Priority:** P2
- **Preconditions:** fresh guest; 10 min today
- **Steps:**
  1. On Goals set "Minutes a day" to 20; open `/mind`.
- **Expected:**
  - Network: none.
  - Saved: `nutricheck-meditation-goal` "20".
  - UI: "10 min to go", 50%; the goal line on the week bars at 20; Home tile "of 20 min".
- **Source:** `src/hooks/useMeditation.js` (setGoal), `src/pages/Meditate.jsx`
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-MIND-007 · Meditation survives a reload
- **Type:** e2e
- **Priority:** P1
- **Preconditions:** sessions on 2 days
- **Steps:**
  1. Reload `/mind`.
- **Expected:**
  - Network: none.
  - Saved: unchanged.
  - UI: same totals.
- **Source:** `src/utils/meditation.js`
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-MIND-008 · Signed-in meditation syncs and merges
- **Type:** e2e
- **Priority:** P1
- **Preconditions:** guest with 10 min today; account with 5 min today
- **Steps:**
  1. Sign in; open `/mind`.
- **Expected:**
  - Network: Firestore read/write of the user's meditation days.
  - Saved: today keeps both sessions (15 min) (assumed).
  - UI: 15 min.
- **Source:** `src/utils/meditation.js:27` (mergeDays)
- **Status:** blocked
- **Last result:** blocked (2026-12-12.md)

### TC-MIND-009 · Old /meditate link
- **Type:** e2e
- **Priority:** P3
- **Preconditions:** fresh guest
- **Steps:**
  1. Open `/meditate`.
- **Expected:**
  - Network: none.
  - Saved: none.
  - UI: `/mind` (confirmed in S01), title "Mind · NutriCheck".
- **Source:** `src/routes.js:25`
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-MIND-010 · Mind page at 375 px
- **Type:** e2e
- **Priority:** P3
- **Preconditions:** fresh guest
- **Steps:**
  1. View `/mind` at 375×812 and desktop.
- **Expected:**
  - Network: none.
  - Saved: none.
  - UI: nothing cut off; preset chips fit in one row or wrap cleanly.
- **Source:** `src/pages/Meditate.jsx`
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

## health

### TC-HLTH-001 · A guest is asked to sign in and nothing health-related is stored
- **Type:** e2e
- **Priority:** P1
- **Preconditions:** fresh guest
- **Steps:**
  1. Open `/health`, then `/health/goals`.
- **Expected:**
  - Network: no health-parse request; no Firestore health reads.
  - Saved: no new localStorage keys.
  - UI: "Health reports are kept in your account, never on this device, so sign in to use them." with Log in; Health goals shows the banner and the disclaimer; no crash.
- **Source:** `src/pages/Health.jsx`, `src/pages/HealthGoals.jsx`
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-HLTH-002 · The guest banner on Health does not contradict the page
- **Type:** e2e
- **Priority:** P3
- **Preconditions:** fresh guest
- **Steps:**
  1. Open `/health`.
- **Expected:**
  - Network: none.
  - Saved: none.
  - UI: one consistent message (S01 shows "Saved on this device only…" right above "…never on this device").
- **Source:** `src/pages/Health.jsx` (GuestBanner), `src/components/GuestBanner.jsx`
- **Status:** fail
- **Last result:** fail (2026-12-12.md)

### TC-HLTH-003 · Consent before any health data
- **Type:** e2e
- **Priority:** P1
- **Preconditions:** signed in; never consented
- **Steps:**
  1. Open `/health`; tap Agree.
  2. Repeat with Firestore writes blocked (offline).
- **Expected:**
  - Network: Firestore set `users/{uid}/healthMeta/consent` { version: 1, at }.
  - Saved: consent doc.
  - UI: 1: the empty state with "Add a report"; 2: toast "Couldn't save your choice · Please try again."; consent card stays.
- **Source:** `src/pages/Health.jsx` (ConsentCard), `src/utils/health/store.js:27`
- **Status:** blocked
- **Last result:** blocked (2026-12-12.md)

### TC-HLTH-004 · Paste lab results, review and save
- **Type:** e2e
- **Priority:** P1
- **Preconditions:** signed in; consented; no reports
- **Steps:**
  1. Tap Add a report; paste "Hemoglobin 11.2 g/dL (12-15)  Vitamin D 18 ng/mL (30-100)"; read.
  2. Review the two markers; save.
- **Expected:**
  - Network: POST `/.netlify/functions/health-parse` { pasteId, text } with a Bearer token → 200 { result: { markers } }.
  - Saved: one doc in the user's health reports with date, markers and flags.
  - UI: toast "Report saved"; "2 out of range"; severe ones first; "Latest report <date>. Next report …".
- **Source:** `src/pages/Health.jsx:61` (onSave), `src/components/health/PasteResults.jsx`, `netlify/functions/health-parse.mjs`
- **Status:** blocked
- **Last result:** blocked (2026-12-12.md)

### TC-HLTH-005 · Empty or over-long paste is refused without using a read
- **Type:** e2e
- **Priority:** P2
- **Preconditions:** signed in; consented
- **Steps:**
  1. Paste nothing; read.
  2. Paste 50,000 characters; read.
- **Expected:**
  - Network: 400/413 with a code; the daily read count unchanged.
  - Saved: nothing.
  - UI: a clear message; "add results by hand" still possible.
- **Source:** `netlify/functions/health-parse.mjs` (checkText)
- **Status:** blocked
- **Last result:** blocked (2026-12-12.md)

### TC-HLTH-006 · Five reads a day; a retry of the same paste is free
- **Type:** integration
- **Priority:** P2
- **Preconditions:** signed-in token; `HEALTH_DAILY_LIMIT_USER` default 5
- **Steps:**
  1. POST the same pasteId twice; then 5 new pasteIds.
- **Expected:**
  - Network: the repeat is not counted; the 6th distinct paste → 429 "You can read 5 pastes a day. Try again tomorrow, or add results by hand."
  - Saved: counters only; no paste content stored or logged.
  - UI: n/a.
- **Source:** `netlify/functions/health-parse.mjs:29-33`
- **Status:** blocked
- **Last result:** blocked (2026-12-12.md)

### TC-HLTH-007 · health-parse refuses signed-out callers
- **Type:** integration
- **Priority:** P2
- **Preconditions:** none (no token)
- **Steps:**
  1. POST `/.netlify/functions/health-parse` { pasteId: "abcdefgh", text: "Hb 12" } without Authorization.
  2. GET the same URL.
- **Expected:**
  - Network: 1: 401 { code: "auth", error: "Sign in to read your results." }; 2: 405.
  - Saved: nothing.
  - UI: n/a.
- **Source:** `netlify/functions/health-parse.mjs:15-21`
- **Status:** blocked
- **Last result:** blocked (2026-12-12.md)

### TC-HLTH-008 · supplement-options refuses signed-out callers
- **Type:** integration
- **Priority:** P3
- **Preconditions:** none
- **Steps:**
  1. POST `/.netlify/functions/supplement-options` { nutrient: "vitaminD", country: "IN" } without a token.
- **Expected:**
  - Network: 401 { code: "auth", error: "Sign in to see options." }.
  - Saved: nothing.
  - UI: n/a.
- **Source:** `netlify/functions/supplement-options.mjs`
- **Status:** blocked
- **Last result:** blocked (2026-12-12.md)

### TC-HLTH-009 · Enter results by hand
- **Type:** e2e
- **Priority:** P2
- **Preconditions:** signed in; consented
- **Steps:**
  1. Add a report → add by hand; add Hemoglobin 13 g/dL; save.
  2. Try a value "abc" and a negative value.
- **Expected:**
  - Network: Firestore write only (no health-parse).
  - Saved: report with one marker.
  - UI: 1: shown in range; 2: rejected with a field message.
- **Source:** `src/pages/Health.jsx` (manual), `src/components/health/ReportReview.jsx`
- **Status:** blocked
- **Last result:** blocked (2026-12-12.md)

### TC-HLTH-010 · Edit a report from a link
- **Type:** e2e
- **Priority:** P2
- **Preconditions:** signed in; one report with id R
- **Steps:**
  1. Open `/health?edit=R`; change a value; save.
- **Expected:**
  - Network: Firestore update of report R (same id, createdAt kept).
  - Saved: updated marker.
  - UI: the review opens; `?edit=` disappears from the URL; out-of-range count and Food tips follow the new value.
- **Source:** `src/pages/Health.jsx:50-55`
- **Status:** blocked
- **Last result:** blocked (2026-12-12.md)

### TC-HLTH-011 · Health goals: change, reset and report interval
- **Type:** e2e
- **Priority:** P2
- **Preconditions:** signed in; 2 reports
- **Steps:**
  1. Open `/health/goals`; open a card; change the goal; save; reset it.
  2. Change the report interval.
- **Expected:**
  - Network: Firestore set of the health goals doc { goals, tracked, removed, intervalMonths }.
  - Saved: as changed.
  - UI: chips Improving/Same/Worse; "Next report" on Health follows the interval.
- **Source:** `src/pages/HealthGoals.jsx`, `src/utils/health/store.js:70`
- **Status:** blocked
- **Last result:** blocked (2026-12-12.md)

### TC-HLTH-012 · Health data that fails to load says so
- **Type:** e2e
- **Priority:** P2
- **Preconditions:** signed in; consented; Firestore blocked (offline after sign-in)
- **Steps:**
  1. Reload `/health`.
- **Expected:**
  - Network: failing Firestore reads.
  - Saved: nothing.
  - UI: "Couldn't load your health data. Check your connection and refresh."; not the consent card or the empty state.
- **Source:** `src/pages/Health.jsx` (failed)
- **Status:** blocked
- **Last result:** blocked (2026-12-12.md)

### TC-HLTH-013 · Old /profile/health link
- **Type:** e2e
- **Priority:** P3
- **Preconditions:** fresh guest
- **Steps:**
  1. Open `/profile/health`.
- **Expected:**
  - Network: none.
  - Saved: none.
  - UI: `/health`.
- **Source:** `src/App.jsx:31`, `src/utils/health/routes.js`
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-HLTH-014 · Health pages at 375 px
- **Type:** e2e
- **Priority:** P3
- **Preconditions:** guest (signed in with reports when available)
- **Steps:**
  1. View `/health` and `/health/goals` at 375×812 and desktop.
- **Expected:**
  - Network: none.
  - Saved: none.
  - UI: nothing cut off; disclaimer above the bottom nav.
- **Source:** `src/pages/Health.jsx`, `src/pages/HealthGoals.jsx`
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-HLTH-015 · Supplement options: pick a country once and add a suggested product
- **Type:** e2e
- **Priority:** P2
- **Preconditions:** signed in; consent; a report with low vitamin D. AI (1 call)
- **Steps:**
  1. Open `/nutrition/food#supplements`; tap "See options" for Vitamin D.
  2. Pick India.
  3. Tap add on one option; save the supplement form.
  4. Close; open "See options" again.
- **Expected:**
  - Network: 2: one POST `/.netlify/functions/supplement-options` { nutrient "vitaminD", country "IN", form } with `Authorization: Bearer …`, no name, age or results sent.
  - Saved: localStorage `nutricheck-country` "IN"; 3: a new supplement in the account.
  - UI: options with label tips and search links, no dose advice; 3: the form opens prefilled with the product name and nutrient; 4: no country question, the options load for India; with the function overridden to 500 a readable error shows and the sheet stays usable.
- **Source:** `src/components/health/SupplementOptionsSheet.jsx:14-73`, `src/utils/health/supplementOptions.js`, `netlify/functions/supplement-options.mjs`
- **Status:** blocked
- **Last result:** blocked (2026-12-12.md)

## goals

### TC-GOAL-001 · Goals page asks for body details first
- **Type:** e2e
- **Priority:** P2
- **Preconditions:** guest; onboarding skipped (no profile)
- **Steps:**
  1. Open `/nutrition/goals`.
- **Expected:**
  - Network: none.
  - Saved: none.
  - UI: "Fill in your weight, height and age on your goals to see your targets." linking to `/profile`; the Mind card still shows.
- **Source:** `src/pages/ProfileNutrition.jsx`
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-GOAL-002 · Tuning calories re-derives carbs and updates every page
- **Type:** e2e
- **Priority:** P1
- **Preconditions:** fresh guest
- **Steps:**
  1. Open `/nutrition/goals#targets`; drag Calories to 2,200.
  2. Tap the Save bar.
  3. Open `/nutrition` and `/`.
- **Expected:**
  - Network: none.
  - Saved: `recommendedIntake.calories` 2200 and carbs recomputed; `userProfile` keeps the other fields.
  - UI: carbs ("Fills the calories left") and the macro split bar update while dragging; sub "Your plan suggests 1996 kcal"; Save bar "Save · 2200 kcal · 2.5 L water"; toast "✅ Goals saved"; "Recommended" reset appears; Nutrition ring and Home tile use 2,200.
- **Source:** `src/pages/ProfileNutrition.jsx`, `src/hooks/useGoals.js:91` (save)
- **Status:** fail
- **Last result:** fail (2026-12-12.md)

### TC-GOAL-003 · "Recommended" puts the targets back
- **Type:** e2e
- **Priority:** P2
- **Preconditions:** custom calories saved (TC-GOAL-002)
- **Steps:**
  1. Tap "Recommended"; Save.
- **Expected:**
  - Network: none.
  - Saved: targets back to the plan (1,996 kcal).
  - UI: the reset link disappears; Nutrition uses 1,996.
- **Source:** `src/hooks/useGoals.js:85`
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-GOAL-004 · Leaving with unsaved goal changes
- **Type:** e2e
- **Priority:** P2
- **Preconditions:** fresh guest; Goals page
- **Steps:**
  1. Drag Protein; tap Nutrition in the bottom nav without saving.
  2. Come back.
- **Expected:**
  - Network: none.
  - Saved: unchanged.
  - UI: a warning before leaving, or the change is kept as a draft (assumed); silently losing it is the failure.
- **Source:** `src/components/GoalParts.jsx` (SaveBar)
- **Status:** fail
- **Last result:** fail (2026-12-12.md)

### TC-GOAL-005 · Water goal slider
- **Type:** e2e
- **Priority:** P1
- **Preconditions:** fresh guest
- **Steps:**
  1. `/nutrition/goals#water`; drag Daily water to the minimum, then the maximum, then 3 L; Save.
- **Expected:**
  - Network: none.
  - Saved: `userProfile.waterGoal` 3000.
  - UI: 1 L and 5 L at the ends, steps of 250 ml; "12 glasses of 250 ml · about 2.5 L suits your weight"; Hydration ring and Home tile use 3 L; "Recommended" brings back 2.5 L.
- **Source:** `src/pages/ProfileNutrition.jsx`, `src/hooks/useGoals.js:86`
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-GOAL-006 · Meditation goal saves as you change it
- **Type:** e2e
- **Priority:** P1
- **Preconditions:** fresh guest
- **Steps:**
  1. `/nutrition/goals#mind`; drag "Minutes a day" to 20.
  2. Reload; open `/mind`.
- **Expected:**
  - Network: none.
  - Saved: `nutricheck-meditation-goal` "20" without pressing Save.
  - UI: "Saved ✓" flashes; still 20 after the reload; Mind ring uses 20 min.
- **Source:** `src/pages/ProfileNutrition.jsx` (changeMind)
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-GOAL-007 · Activity level re-derives calories
- **Type:** e2e
- **Priority:** P1
- **Preconditions:** fresh guest (Light, 1,996 kcal)
- **Steps:**
  1. Tap "Active" in "How active are you?"; Save.
- **Expected:**
  - Network: none.
  - Saved: `userProfile.activityLevel` 1.55; `recommendedIntake.calories` rises (≈ 2,250 = 1,451.5 × 1.55 for the fresh-guest profile) and carbs are recomputed to fill the extra calories (protein and fat targets as `recommendedTargets` gives for the new calories).
  - UI: the target, the macro rows and the goal-weight sentence update before Save; after Save the Nutrition ring, macro bars and Home tile use the new target.
- **Source:** `src/components/GoalParts.jsx` (ActivityCard), `src/utils/goals.js`
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-GOAL-008 · Goal weight and pace set the calorie target
- **Type:** e2e
- **Priority:** P1
- **Preconditions:** fresh guest (70 kg)
- **Steps:**
  1. In Goal weight set 65 kg and a pace; Save.
  2. Tap "Update weight".
- **Expected:**
  - Network: none.
  - Saved: goal weight and pace in `userProfile`; calories below maintenance by the pace.
  - UI: a sentence with the deficit and a date estimate; range limited to healthy BMI (S01: 54-95 kg); 2: opens `/profile?focus=weight&from=goal` with the weight field focused and "Back to goal weight".
- **Source:** `src/components/GoalParts.jsx` (GoalWeightCard), `src/utils/goals.js:29-60`
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-GOAL-009 · Carbs match between onboarding and Goals
- **Type:** e2e
- **Priority:** P3
- **Preconditions:** fresh guest
- **Steps:**
  1. Compare the carbs in onboarding step 4 with Goals → Carbs.
- **Expected:**
  - Network: none.
  - Saved: none.
  - UI: the same number. S01: onboarding said 249 g, Goals says 248 g.
- **Source:** `src/components/Onboarding.jsx` (calculatePersonalizedIntake), `src/utils/goals.js:68` (withCarbs)
- **Status:** fail
- **Last result:** fail (2026-12-12.md)

### TC-GOAL-010 · A failed goals save keeps the changes
- **Type:** e2e
- **Priority:** P2
- **Preconditions:** fresh guest; `localStorage.setItem` made to throw
- **Steps:**
  1. Change calories; Save.
- **Expected:**
  - Network: none.
  - Saved: unchanged.
  - UI: toast "Couldn't save · Please try again."; the Save bar stays.
- **Source:** `src/hooks/useGoals.js:114`
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-GOAL-011 · Deep links open each Goals card
- **Type:** e2e
- **Priority:** P3
- **Preconditions:** fresh guest
- **Steps:**
  1. Open `/nutrition/goals#targets`, `#water`, `#mind`, `#weight`; tap the Goal pill on Nutrition, Hydration and Mind.
- **Expected:**
  - Network: none.
  - Saved: none.
  - UI: the page scrolls to that card each time.
- **Source:** `src/pages/ProfileNutrition.jsx` (hash effect), `src/components/AreaMeta.jsx`
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-GOAL-012 · Goal tracker page lists every goal by status
- **Type:** e2e
- **Priority:** P2
- **Preconditions:** fresh guest; food and water logged; the Water goal snoozed from Home
- **Steps:**
  1. Open `/goals`; tap "Show on Home again" on Water; open `/`.
- **Expected:**
  - Network: none.
  - Saved: `nutricheck-goal-tracker-seen` water entry reset (seenAt 0, snoozedUntil 0).
  - UI: groups with counts (e.g. "New · 1", "Waiting for data · 1"); "Snoozed until <date>" line; after the tap the Water card shows on Home again.
- **Source:** `src/pages/GoalTracker.jsx`, `src/utils/goalTracker.js:422`
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-GOAL-013 · Goal tracker with no goals opens onboarding
- **Type:** e2e
- **Priority:** P2
- **Preconditions:** guest; onboarding skipped
- **Steps:**
  1. Open `/goals`; tap "Set your goals".
- **Expected:**
  - Network: none.
  - Saved: none until onboarding finishes.
  - UI: the set-goals card; the onboarding dialog opens.
- **Source:** `src/pages/GoalTracker.jsx`, `src/utils/firstRun.js:50`
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-GOAL-014 · A lab report can raise the fibre target, shown on Goals and Nutrition alike
- **Type:** e2e
- **Priority:** P2
- **Preconditions:** signed in; report with high LDL (or another marker that raises fibre)
- **Steps:**
  1. Open `/nutrition/goals#targets`; then `/nutrition`.
- **Expected:**
  - Network: Firestore reads only.
  - Saved: none.
  - UI: Fiber row note "Effective target N g: +X g. <reason>"; Nutrition's fiber bar uses the same N.
- **Source:** `src/pages/ProfileNutrition.jsx` (fiberNote), `src/utils/health/targets.js`
- **Status:** blocked
- **Last result:** blocked (2026-12-12.md)

### TC-GOAL-015 · Goals pages at 375 px
- **Type:** e2e
- **Priority:** P3
- **Preconditions:** fresh guest
- **Steps:**
  1. View `/nutrition/goals` and `/goals` at 375×812 and desktop; make a change so the Save bar shows.
- **Expected:**
  - Network: none.
  - Saved: none.
  - UI: sliders full width; the Save bar sits above the bottom nav and doesn't hide the last card.
- **Source:** `src/pages/ProfileNutrition.jsx`, `src/pages/GoalTracker.jsx`
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-GOAL-016 · Calorie and target maths
- **Type:** unit
- **Priority:** P1
- **Preconditions:** none
- **Steps:**
  1. `bmrOf({ age: 30, sex: "female", height: 170, weight: 70 })`; `maintenanceOf` at 1.375; `recommendedTargets(1996)`; `planFor(profile, 65, "steady")`.
- **Expected:**
  - Network: n/a.
  - Saved: n/a.
  - UI: Mifflin-St Jeor 1,451.5 → maintenance ≈ 1,996; targets protein 100, fat 67, carbs fill the rest; planFor gives a deficit and never under the safe floor.
- **Source:** `src/utils/goals.js`
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-GOAL-017 · Old /profile/nutrition links open Goals, keeping the card anchor
- **Type:** e2e
- **Priority:** P3
- **Preconditions:** fresh guest
- **Steps:**
  1. Open `/profile/nutrition`.
  2. Open `/profile/nutrition#water`.
- **Expected:**
  - Network: none.
  - Saved: none.
  - UI: 1: URL becomes `/nutrition/goals`, title "Goals · NutriCheck"; 2: `/nutrition/goals#water` and the page scrolls to the water card.
- **Source:** `src/routes.js:26` (LEGACY_REDIRECTS), `src/App.jsx`
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

## history

### TC-HIST-001 · Nutrition history groups entries by day with day totals
- **Type:** e2e
- **Priority:** P1
- **Preconditions:** fresh guest; 2 foods today (breakfast, dinner), 1 yesterday
- **Steps:**
  1. Open `/history`.
- **Expected:**
  - Network: none.
  - Saved: none.
  - UI: "3 entries"; today first with "<sum> kcal", breakfast before dinner; each row with meal tag, kcal, P/C/F, star, pencil and bin.
- **Source:** `src/pages/History.jsx` (FoodHistory)
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-HIST-002 · Delete a food after confirming
- **Type:** e2e
- **Priority:** P1
- **Preconditions:** as TC-HIST-001
- **Steps:**
  1. Tap the bin on today's dinner; Cancel.
  2. Tap it again; OK.
  3. Open `/nutrition` and `/`.
- **Expected:**
  - Network: none.
  - Saved: 1: unchanged; 2: entry removed from `nutricheck-guest-entries`.
  - UI: confirm "Delete "<dish>" from <day>? This can't be undone."; after OK the row and its kcal leave the day total; Nutrition and Home totals drop.
- **Source:** `src/pages/History.jsx:178`
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-HIST-003 · Editing the amount in History rescales calories and the day total
- **Type:** e2e
- **Priority:** P1
- **Preconditions:** as TC-HIST-001, with today's breakfast "1 bowl of dal" (150 kcal)
- **Steps:**
  1. Tap the pencil on dal; tap More once (2 bowls); Save.
- **Expected:**
  - Network: none.
  - Saved: the same entry id has dish "2 bowls of dal" (or "2 bowl of dal") and every nutrient × 2 (300 kcal).
  - UI: the sheet's kcal preview reads 300 before saving and Save shows "Saving…" while saving; the row reads 300 kcal and today's day total rises by 150; Nutrition and Home tile follow. Moving the day is TC-HIST-016; renaming is TC-HIST-017.
- **Source:** `src/pages/History.jsx:149`, `src/components/FoodEditSheet.jsx` (rescale)
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-HIST-004 · Favourite a food from History
- **Type:** e2e
- **Priority:** P2
- **Preconditions:** as TC-HIST-001
- **Steps:**
  1. Tap the star on "dal"; open the add sheet on Nutrition.
  2. Back in History, tap the star again.
- **Expected:**
  - Network: none.
  - Saved: `nutricheck-guest-favorites` gains, then loses, dal.
  - UI: filled star; dal in the add sheet's Favourites; then removed.
- **Source:** `src/pages/History.jsx:166`, `src/utils/favorites.js`
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-HIST-005 · Search by dish or date
- **Type:** e2e
- **Priority:** P2
- **Preconditions:** entries in two months, one "दाल"
- **Steps:**
  1. Type "dl" (typo for dal); then "2026-11"; then "दाल"; then "zzzz".
- **Expected:**
  - Network: none.
  - Saved: none.
  - UI: fuzzy matches for dal; only November rows; the Hindi row; "No entries match your search."; the count follows.
- **Source:** `src/pages/History.jsx` (filtered, fuzzyScore)
- **Status:** fail
- **Last result:** fail (2026-12-12.md)

### TC-HIST-006 · Pick one day
- **Type:** e2e
- **Priority:** P2
- **Preconditions:** entries on several days
- **Steps:**
  1. Pick yesterday in the day chip; then a day with nothing; then "All dates".
- **Expected:**
  - Network: none.
  - Saved: none.
  - UI: only that day; "Nothing logged on this day."; everything again.
- **Source:** `src/pages/History.jsx` (DayChip)
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-HIST-007 · More than 50 entries page in
- **Type:** e2e
- **Priority:** P3
- **Preconditions:** 120 entries seeded into `nutricheck-guest-entries`
- **Steps:**
  1. Open `/history`; tap "Show more (70 left)" twice.
- **Expected:**
  - Network: none.
  - Saved: none.
  - UI: 50, then 100, then 120 rows; the button disappears; scrolling stays smooth.
- **Source:** `src/pages/History.jsx:27` (PAGE_SIZE)
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-HIST-008 · Empty history
- **Type:** e2e
- **Priority:** P3
- **Preconditions:** fresh guest; nothing logged
- **Steps:**
  1. Open `/history`, then each filter.
- **Expected:**
  - Network: none.
  - Saved: none.
  - UI: "Nothing tracked yet. Add food from the Nutrition page." and a matching empty message per area.
- **Source:** `src/pages/History.jsx`
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-HIST-009 · Area switcher and old ?type= links
- **Type:** e2e
- **Priority:** P2
- **Preconditions:** fresh guest with data in each area
- **Steps:**
  1. Switch to Body, Hydration, Mind via the dropdown.
  2. Open `/history?type=water`, `?type=exercise`, `?type=food`, `?filter=nope`.
  3. Tap History on the Nutrition, Hydration and Mind pages.
- **Expected:**
  - Network: none.
  - Saved: none.
  - UI: URL `?filter=body|hydration|mind` (nutrition has none); 2: rewritten to `?filter=hydration` (confirmed in S01), `?filter=body`, `/history`, and nutrition for the unknown one; 3: each opens its own log.
- **Source:** `src/routes.js:33-52`, `src/pages/History.jsx` (History)
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-HIST-010 · Hydration history: edit and remove a drink
- **Type:** e2e
- **Priority:** P2
- **Preconditions:** fresh guest; two 250 ml drinks today
- **Steps:**
  1. `/history?filter=hydration`; pencil on one; type 400; save.
  2. Bin on the other; Cancel; then OK.
  3. Pencil on the remaining one; type 0; save.
- **Expected:**
  - Network: none.
  - Saved: `nutricheck-water` today 650, then 400, then 0 logs.
  - UI: day total and bar update; confirm "Remove 250 ml logged at <time>?"; step 3 asks the same confirmation before removing (assumed; today it removes silently).
- **Source:** `src/components/WaterHistory.jsx:28-75`, `src/utils/waterMath.js:88`
- **Status:** fail
- **Last result:** fail (2026-12-12.md)

### TC-HIST-011 · Mind history: remove a session
- **Type:** e2e
- **Priority:** P2
- **Preconditions:** two sessions today
- **Steps:**
  1. `/history?filter=mind`; remove one; confirm.
- **Expected:**
  - Network: none.
  - Saved: one log left in `nutricheck-meditation`.
  - UI: confirm "Remove 10 min logged at <time>?"; totals and Mind page follow.
- **Source:** `src/components/MeditationHistory.jsx:74`
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-HIST-012 · Body history: edit sets and delete a card
- **Type:** e2e
- **Priority:** P1
- **Preconditions:** Chest press logged twice today (8 sets)
- **Steps:**
  1. `/history?filter=body`; edit the card's sets (drop to 6); save.
  2. Delete the card; confirm.
- **Expected:**
  - Network: none.
  - Saved: 1: first entry updated, the rest removed; 2: all its entries removed from `nutricheck-guest-exercises`.
  - UI: confirm "Delete "Chest press" from <day>? This can't be undone."; Body page sets and Home tile follow.
- **Source:** `src/components/ExerciseHistory.jsx:140-157`
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-HIST-013 · Health and supplement history
- **Type:** e2e
- **Priority:** P2
- **Preconditions:** signed in; 2 reports; one supplement with doses
- **Steps:**
  1. `/history?filter=health`; delete a report; confirm.
  2. `/history?filter=supplements`; delete a dose; confirm.
- **Expected:**
  - Network: Firestore deletes.
  - Saved: report and dose removed.
  - UI: confirms "Delete the report from <date> (N results)? This can't be undone." and "Delete the <name> dose from <day>? …"; Health page updates.
- **Source:** `src/components/health/HealthHistory.jsx:25`, `src/components/health/SupplementHistory.jsx:28`
- **Status:** blocked
- **Last result:** blocked (2026-12-12.md)

### TC-HIST-014 · A failed delete leaves the row and says so
- **Type:** e2e
- **Priority:** P2
- **Preconditions:** guest; `localStorage.setItem` made to throw
- **Steps:**
  1. Delete a food; confirm.
- **Expected:**
  - Network: none.
  - Saved: unchanged.
  - UI: red box "Couldn't delete that entry. Please try again."; the row stays.
- **Source:** `src/pages/History.jsx:184-188`
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-HIST-015 · History at 375 px with long names
- **Type:** e2e
- **Priority:** P3
- **Preconditions:** an entry with a 100-character name
- **Steps:**
  1. View `/history` at 375×812.
- **Expected:**
  - Network: none.
  - Saved: none.
  - UI: the name wraps to 2 lines max; star, pencil and bin stay visible and tappable; search field full width.
- **Source:** `src/pages/History.jsx` (EntryRow)
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-HIST-016 · Moving a food to another day from History updates both days
- **Type:** e2e
- **Priority:** P1
- **Preconditions:** as TC-HIST-001
- **Steps:**
  1. Tap the pencil on today's dinner; set Day to yesterday; Save.
- **Expected:**
  - Network: none.
  - Saved: the same entry id has date yesterday in `nutricheck-guest-entries`.
  - UI: the row moves under yesterday; today's day total drops and yesterday's rises by its kcal; Nutrition today and the Home tile drop.
- **Source:** `src/pages/History.jsx:149` (handleSave)
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-HIST-017 · Renaming a food in History looks up the new food
- **Type:** e2e
- **Priority:** P1
- **Preconditions:** fresh guest; "2 piece of roti" logged today; AI (or use a cached dish such as "dal")
- **Steps:**
  1. `/history`; tap the pencil on roti.
  2. Change the name to "dal"; Save.
- **Expected:**
  - Network: a POST to `/.netlify/functions/gemini` (or a cache hit) for the new name.
  - Saved: the same entry id has the new name and dal's calories/macros, per100g and unitGrams (not roti's rescaled).
  - UI: the row and the day total show dal's kcal; Nutrition and Home follow; if the lookup fails the entry is unchanged and an error is shown. Same rule as TC-NUT-001, through History's own save path.
- **Source:** `src/pages/History.jsx:149` (handleSave saves the sheet's rescaled old nutrition), `src/components/FoodEditSheet.jsx:51`
- **Status:** fail
- **Last result:** fail (2026-12-12.md)

## profile

### TC-PROF-001 · Profile shows the onboarding values and BMI
- **Type:** e2e
- **Priority:** P2
- **Preconditions:** fresh guest
- **Steps:**
  1. Open `/profile`.
- **Expected:**
  - Network: none.
  - Saved: none.
  - UI: Weight 70 "Updated today", Height 170, Age 30, Female selected, "BMI 24.2"; Goals row "70 kg goal · 1996 kcal · 2.5 L water". Confirmed in S01.
- **Source:** `src/pages/Profile.jsx`, `src/hooks/useGoals.js`
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-PROF-002 · Changing weight re-derives targets everywhere
- **Type:** e2e
- **Priority:** P1
- **Preconditions:** fresh guest
- **Steps:**
  1. Change Weight to 75; tap the Save bar.
  2. Open `/nutrition/goals`, `/hydration`, `/`.
- **Expected:**
  - Network: none.
  - Saved: `userProfile.weight` 75 with a new `weightUpdatedAt`; `recommendedIntake` recalculated.
  - UI: BMI updates while typing; Save bar "Save · N kcal a day"; toast "✅ Goals saved"; calories, protein, water goal (2.5→2.75 L) and Home tiles follow.
- **Source:** `src/pages/Profile.jsx`, `src/hooks/useGoals.js:91`
- **Status:** fail
- **Last result:** fail (2026-12-12.md)

### TC-PROF-003 · Body fields refuse impossible values
- **Type:** e2e
- **Priority:** P2
- **Preconditions:** fresh guest
- **Steps:**
  1. Weight "0"; "-5"; "500"; "70.5"; "abc"; empty.
  2. Age "8"; Height "17".
- **Expected:**
  - Network: none.
  - Saved: only 70.5 can be saved.
  - UI: out-of-range values show a message and no Save bar, as in onboarding (assumed: 20-300 kg, 13-100 yrs, 100-250 cm); no NaN BMI.
- **Source:** `src/components/GoalParts.jsx` (NumberTile), `src/hooks/useGoals.js`
- **Status:** fail
- **Last result:** fail (2026-12-12.md)

### TC-PROF-004 · "Update weight" link focuses the weight field
- **Type:** e2e
- **Priority:** P3
- **Preconditions:** fresh guest
- **Steps:**
  1. Open `/profile?focus=weight&from=goal`; tap "Back to goal weight".
- **Expected:**
  - Network: none.
  - Saved: none.
  - UI: the weight tile highlighted, focused and scrolled into view; the back link opens `/nutrition/goals#weight`.
- **Source:** `src/pages/Profile.jsx`, `src/routes.js:45`
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-PROF-005 · Changing sex changes the targets
- **Type:** e2e
- **Priority:** P2
- **Preconditions:** fresh guest (female)
- **Steps:**
  1. Tap Male; Save.
- **Expected:**
  - Network: none.
  - Saved: `userProfile.sex` "male"; calories +166 (Mifflin-St Jeor) × activity.
  - UI: the Goals row and Nutrition ring show the new target.
- **Source:** `src/pages/Profile.jsx`, `src/utils/goals.js:16`
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-PROF-006 · Profile rows open their pages
- **Type:** e2e
- **Priority:** P3
- **Preconditions:** fresh guest
- **Steps:**
  1. Tap Goals, Food, Health, Workout plan, coming back each time.
- **Expected:**
  - Network: none.
  - Saved: none.
  - UI: `/nutrition/goals`, `/nutrition/food`, `/health`, `/body/goals`.
- **Source:** `src/pages/Profile.jsx`
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-PROF-007 · Profile changes survive a reload
- **Type:** e2e
- **Priority:** P1
- **Preconditions:** TC-PROF-002 done
- **Steps:**
  1. Reload `/profile`.
- **Expected:**
  - Network: none.
  - Saved: unchanged.
  - UI: weight 75, "Updated today".
- **Source:** `src/utils/profile.js`
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-PROF-008 · Signed-in profile is saved to the account
- **Type:** e2e
- **Priority:** P1
- **Preconditions:** signed in
- **Steps:**
  1. Change weight; Save; open on another browser.
- **Expected:**
  - Network: Firestore write to `users/{uid}` with profile and recommendedIntake.
  - Saved: account and device.
  - UI: the other browser shows the new weight and targets.
- **Source:** `src/utils/profile.js:23`, `src/utils/firebaseLogin.jsx:104`
- **Status:** blocked
- **Last result:** blocked (2026-12-12.md)

### TC-PROF-009 · Profile at 375 px
- **Type:** e2e
- **Priority:** P3
- **Preconditions:** fresh guest
- **Steps:**
  1. View `/profile` at 375×812 and desktop; make a change.
- **Expected:**
  - Network: none.
  - Saved: none.
  - UI: tiles two across; the Save bar does not cover the disclaimer.
- **Source:** `src/pages/Profile.jsx`
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

## settings

### TC-SET-001 · Dark mode toggles and is remembered
- **Type:** e2e
- **Priority:** P3
- **Preconditions:** fresh guest
- **Steps:**
  1. `/settings`; toggle Dark Mode; reload; open Home.
- **Expected:**
  - Network: none.
  - Saved: `nutricheck-theme` flips.
  - UI: the theme changes at once and stays after the reload on every page; the icon switches ☀️/🌙.
- **Source:** `src/pages/Settings.jsx`, `src/context/DarkModeContext.jsx`
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-SET-002 · Email reminders need sign-in
- **Type:** e2e
- **Priority:** P3
- **Preconditions:** fresh guest
- **Steps:**
  1. Open `/settings`.
- **Expected:**
  - Network: none.
  - Saved: none.
  - UI: the reminders row explains the 10:00 / 20:00 emails and shows "Log in" instead of a switch; no "Admin tools" link.
- **Source:** `src/pages/Settings.jsx`
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-SET-003 · Turning email reminders on and off
- **Type:** e2e
- **Priority:** P2
- **Preconditions:** signed in
- **Steps:**
  1. Toggle reminders off; reload.
  2. Go offline; toggle on.
- **Expected:**
  - Network: a Firestore write of the reminder setting.
  - Saved: email false; then unchanged.
  - UI: 1: stays off after the reload; 2: switches back and shows "Couldn't save that setting. Please try again."
- **Source:** `src/pages/Settings.jsx` (handleReminderToggle)
- **Status:** blocked
- **Last result:** blocked (2026-12-12.md)

### TC-SET-004 · Settings at 375 px
- **Type:** e2e
- **Priority:** P3
- **Preconditions:** fresh guest
- **Steps:**
  1. View `/settings` at 375×812 and desktop.
- **Expected:**
  - Network: none.
  - Saved: none.
  - UI: switches aligned right; text wraps without overlapping.
- **Source:** `src/pages/Settings.jsx`
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-SET-005 · Reminder emails go only to people who need them, once per slot
- **Type:** unit
- **Priority:** P2
- **Preconditions:** none; fake Firestore and mailer as in `tests/runReminders.test.js`
- **Steps:**
  1. `runReminders` at 10:00 IST with: user A nothing logged yesterday; user B food logged yesterday; user C nothing logged but `reminders.email` false; user D no email.
  2. Run it again for the same slot.
  3. At 20:00 IST with user E at 1,000 of 2,000 kcal today and user F at 1,500.
  4. At 12:00 IST.
- **Expected:**
  - Network: n/a (fake mailer).
  - Saved: a `users/{uid}/reminderLog/<day>-<bucket>` mark per email sent.
  - UI: 1: one email, to A; 2: none (already marked); 3: one email, to E (under 60%); 4: `{ skipped: "No reminders at 12:00 Asia/Kolkata" }`. Each email links to the app with utm parameters and to Settings to turn reminders off.
- **Source:** `netlify/lib/reminders.mjs:29-45`, `:276-316`, `netlify/functions/daily-reminders.mjs`
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-SET-006 · The reminder job runs at 10:00 and 20:00 India time and survives a failure
- **Type:** integration
- **Priority:** P3
- **Preconditions:** none
- **Steps:**
  1. Read `config.schedule` of `netlify/functions/daily-reminders.mjs`.
  2. Call the default export with `getDb` made to throw.
  3. Call it with `SUPPLEMENT_EMAIL_REMINDERS` unset.
- **Expected:**
  - Network: n/a.
  - Saved: none.
  - UI: 1: "30 4,14 * * *" (04:30 and 14:30 UTC); 2: logs "Reminders failed: …" and returns without throwing; 3: supplement emails are not sent.
- **Source:** `netlify/functions/daily-reminders.mjs`, `netlify/lib/supplementReminders.mjs`
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

## auth

### TC-AUTH-001 · Guest banners and the account menu
- **Type:** e2e
- **Priority:** P2
- **Preconditions:** fresh guest
- **Steps:**
  1. Open the account menu (top right).
  2. Tap "Log in" in the guest banner, then close the Google window without signing in.
- **Expected:**
  - Network: a Firebase auth popup request only.
  - Saved: nothing changes.
  - UI: 1: "Not logged in", Profile and Settings links, a Log in item; 2: the app stays usable as a guest with no error toast.
- **Source:** `src/components/ProfileMenu.jsx`, `src/components/GuestBanner.jsx`, `src/utils/firebaseLogin.jsx:23`
- **Status:** fail
- **Last result:** fail (2026-12-12.md)

### TC-AUTH-002 · Signing in moves guest food into the account once
- **Type:** e2e
- **Priority:** P0
- **Preconditions:** guest with 3 foods (2 today, 1 yesterday); account with 1 food today
- **Steps:**
  1. Sign in from the guest banner on Nutrition.
  2. Reload; sign out and in again.
- **Expected:**
  - Network: Firestore `setDoc` for each guest entry under `users/{uid}/intakeHistory/<same id>`.
  - Saved: `nutricheck-guest-entries` emptied; account has 4 entries, no duplicates after step 2.
  - UI: toast "✅ Saved to your account · Entries from this device are now backed up."; welcome modal; lands on Home; totals include all.
- **Source:** `src/utils/nutritionTracker.js:76` (migrateGuestEntries), `src/pages/NutritionTracker.jsx:98`
- **Status:** blocked
- **Last result:** blocked (2026-12-12.md)

### TC-AUTH-003 · Favourites and exercises also move on sign-in
- **Type:** e2e
- **Priority:** P1
- **Preconditions:** guest with 2 favourites and 2 exercises
- **Steps:**
  1. Sign in.
- **Expected:**
  - Network: Firestore writes for both.
  - Saved: guest keys emptied; account has them.
  - UI: favourites in the add sheet; exercises on Body.
- **Source:** `src/utils/favorites.js`, `src/utils/exerciseTracker.js`
- **Status:** blocked
- **Last result:** blocked (2026-12-12.md)

### TC-AUTH-004 · An account with goals skips onboarding on a new device
- **Type:** e2e
- **Priority:** P2
- **Preconditions:** account with a saved profile; a fresh browser
- **Steps:**
  1. Open `/`; Skip onboarding; sign in.
- **Expected:**
  - Network: Firestore read of `users/{uid}`.
  - Saved: `userProfile` and `recommendedIntake` adopted from the account.
  - UI: the sign-in welcome, no onboarding; tiles show the account's targets.
- **Source:** `src/components/FirstRunGate.jsx`, `src/utils/firstRun.js:34`
- **Status:** blocked
- **Last result:** blocked (2026-12-12.md)

### TC-AUTH-005 · Logging out waits for unsaved data and warns
- **Type:** e2e
- **Priority:** P1
- **Preconditions:** signed in; offline; one food added while offline
- **Steps:**
  1. Account menu → Log out.
  2. Tap "Stay logged in".
  3. Go online; Log out again.
- **Expected:**
  - Network: Firestore pending writes flush in step 3.
  - Saved: 2: nothing cleared; 3: everything except `nutricheck-theme`, `nutricheck-country`, `nutricheck-videos-seen`, `campaign`, `visits` cleared; IndexedDB Firestore cache dropped.
  - UI: toast "Saving your data…"; after ~6 s a dialog "Log out and delete this data?"; step 3 reloads on a signed-out Home with no old numbers.
- **Source:** `src/components/ProfileMenu.jsx:20-33`, `src/utils/deviceData.js`
- **Status:** blocked
- **Last result:** blocked (2026-12-12.md)

### TC-AUTH-006 · Signed-in AI lookups send the token
- **Type:** e2e
- **Priority:** P3
- **Preconditions:** signed in. AI (cached)
- **Steps:**
  1. Search "dal".
- **Expected:**
  - Network: `Authorization: Bearer <id token>` on the gemini request; 100/day limit applies.
  - Saved: none.
  - UI: results as for a guest.
- **Source:** `src/utils/gemini.jsx:25`
- **Status:** blocked
- **Last result:** blocked (2026-12-12.md)

### TC-AUTH-007 · An expired session gives a clear message
- **Type:** e2e
- **Priority:** P2
- **Preconditions:** signed in; gemini overridden to 401 { error: "Your session expired. Please log in again." }
- **Steps:**
  1. Search "dal".
- **Expected:**
  - Network: one request (no retries).
  - Saved: none.
  - UI: toast "Search not available · Your session expired. Please log in again."
- **Source:** `netlify/functions/gemini.mjs:160`
- **Status:** blocked
- **Last result:** blocked (2026-12-12.md)

### TC-AUTH-008 · Device data inventory: what logout keeps and what counts as unsynced
- **Type:** unit
- **Priority:** P2
- **Preconditions:** fake storage
- **Steps:**
  1. `clearStorage(fake, KEEP_LOCAL_KEYS)` with all app keys set; `unsyncedGuestCount` with 2 entries, 1 exercise, 1 favourite.
- **Expected:**
  - Network: n/a.
  - Saved: only the five keep keys remain.
  - UI: count 4.
- **Source:** `src/utils/deviceData.js`
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

## pwa

### TC-PWA-001 · The production build installs as an app
- **Type:** e2e
- **Priority:** P2
- **Preconditions:** `npm run build && npx vite preview`
- **Steps:**
  1. Open the preview; DevTools → Application → Manifest and Service workers.
- **Expected:**
  - Network: `manifest.webmanifest` and `sw.js` load.
  - Saved: a service worker registered; precache populated.
  - UI: name "NutriCheck", 192 and 512 icons, standalone, theme #317EFB; installable.
- **Source:** `vite.config.js` (VitePWA), `src/main.jsx`
- **Status:** blocked
- **Last result:** blocked (2026-12-12.md)

### TC-PWA-002 · The app opens offline after the first visit
- **Type:** e2e
- **Priority:** P1
- **Preconditions:** production preview visited once; then offline
- **Steps:**
  1. Reload `/`, open `/nutrition`, `/history`.
- **Expected:**
  - Network: served from the service worker.
  - Saved: guest data intact.
  - UI: pages render with device data; AI search gives the error from TC-NUT-036.
- **Source:** `vite.config.js` (workbox)
- **Status:** blocked
- **Last result:** blocked (2026-12-12.md)

### TC-PWA-003 · An unknown address shows a page, not a blank screen
- **Type:** e2e
- **Priority:** P2
- **Preconditions:** fresh guest
- **Steps:**
  1. Open `/does-not-exist`.
- **Expected:**
  - Network: none.
  - Saved: none.
  - UI: a "page not found" message with a way home, or a redirect to `/` (assumed). S01: blank page with no header or nav (only the onboarding overlay on a fresh device).
- **Source:** `src/App.jsx` (Routes has no `*` route)
- **Status:** fail
- **Last result:** fail (2026-12-12.md)

### TC-PWA-004 · Header Back button
- **Type:** e2e
- **Priority:** P3
- **Preconditions:** fresh guest
- **Steps:**
  1. Open `/hydration` directly; tap Back.
  2. From Home go to Nutrition → History; tap Back twice.
- **Expected:**
  - Network: none.
  - Saved: none.
  - UI: 1: Home; 2: Nutrition, then Home. No Back button on Home.
- **Source:** `src/components/Header.jsx:11`
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-PWA-005 · Bottom nav highlights the current area
- **Type:** e2e
- **Priority:** P3
- **Preconditions:** fresh guest
- **Steps:**
  1. Visit `/`, `/nutrition`, `/nutrition/goals`, `/body/goals`, `/hydration`, `/mind`, `/health/goals`, `/history`.
- **Expected:**
  - Network: none.
  - Saved: none.
  - UI: the matching tab is blue (sub-pages under their area; History and Profile highlight none); Home only on `/`.
- **Source:** `src/components/BottomNav.jsx`
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-PWA-006 · Each page sets its tab title
- **Type:** e2e
- **Priority:** P3
- **Preconditions:** fresh guest
- **Steps:**
  1. Visit every route in `src/routes.js`.
- **Expected:**
  - Network: none.
  - Saved: none.
  - UI: "<Page> · NutriCheck" per `PAGE_TITLES`; Home keeps the long title.
- **Source:** `src/routes.js:56`, `src/components/Layout.jsx:12`
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-PWA-007 · Server redirects match the app's old-URL list
- **Type:** unit
- **Priority:** P3
- **Preconditions:** none
- **Steps:**
  1. Run `tests/routes.test.js`.
- **Expected:**
  - Network: n/a.
  - Saved: n/a.
  - UI: every `LEGACY_REDIRECTS` row has a 301 line in `public/_redirects`, and `legacyTarget` keeps query and hash.
- **Source:** `src/routes.js`, `public/_redirects`
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-PWA-008 · Pull to refresh in the installed app
- **Type:** e2e
- **Priority:** P3
- **Preconditions:** installed app on a phone (standalone)
- **Steps:**
  1. Pull down at the top of Home; then pull inside an open sheet.
- **Expected:**
  - Network: service worker update check, then reload.
  - Saved: data intact.
  - UI: refresh indicator, app reloads; no refresh when pulling inside sheets or inputs.
- **Source:** `src/components/PullToRefresh.jsx`, `src/lib/refreshApp.js`
- **Status:** blocked
- **Last result:** blocked (2026-12-12.md)

### TC-PWA-009 · Supplement-due dot on the Nutrition tab
- **Type:** e2e
- **Priority:** P3
- **Preconditions:** signed in; a daily supplement not taken today
- **Steps:**
  1. Open any page; tick the dose.
- **Expected:**
  - Network: Firestore write of the taken day.
  - Saved: taken today.
  - UI: a rose dot on Nutrition with screen-reader text "1 supplement due today"; gone after ticking.
- **Source:** `src/components/BottomNav.jsx`, `src/hooks/useSupplementDue.js`
- **Status:** blocked
- **Last result:** blocked (2026-12-12.md)

## admin

### TC-ADM-001 · Admin pages are closed to guests
- **Type:** e2e
- **Priority:** P2
- **Preconditions:** fresh guest
- **Steps:**
  1. Open `/admin`, then `/admin/videos`.
- **Expected:**
  - Network: no videos function upload/delete calls.
  - Saved: none.
  - UI: "Admins only · Log in with an admin account to use these tools." / "…to manage videos." Confirmed in S01.
- **Source:** `src/pages/Admin.jsx`, `src/pages/AdminVideos.jsx`
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-ADM-002 · videos function refuses non-admins
- **Type:** integration
- **Priority:** P1
- **Preconditions:** no token
- **Steps:**
  1. GET `/.netlify/functions/videos?whoami`.
  2. POST { action: "delete", id: "bench-press" }.
  3. POST { action: "upload", id: "bench-press", type: "video/mp4", size: 1000 }.
- **Expected:**
  - Network: 200 { admin: false }; 403 "Admins only"; 403 "Admins only".
  - Saved: bucket unchanged.
  - UI: n/a.
- **Source:** `netlify/functions/videos.mjs`
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-ADM-003 · test-reminder refuses non-admins
- **Type:** integration
- **Priority:** P2
- **Preconditions:** no token
- **Steps:**
  1. POST `/.netlify/functions/test-reminder` with no Authorization.
- **Expected:**
  - Network: 401 or 403; no email sent.
  - Saved: none.
  - UI: n/a.
- **Source:** `netlify/functions/test-reminder.mjs`
- **Status:** pass
- **Last result:** pass (2026-12-12.md)

### TC-ADM-004 · A signed-in non-admin sees "This account isn't an admin."
- **Type:** e2e
- **Priority:** P3
- **Preconditions:** signed in, not in ADMIN_EMAILS
- **Steps:**
  1. Open `/admin`, `/admin/videos`, `/settings`.
- **Expected:**
  - Network: GET videos?whoami → { admin: false }.
  - Saved: none.
  - UI: "This account isn't an admin." on both; no "Admin tools" in Settings.
- **Source:** `src/pages/Admin.jsx`, `src/pages/Settings.jsx`
- **Status:** blocked
- **Last result:** blocked (2026-12-12.md)

### TC-ADM-005 · Send a test reminder
- **Type:** e2e
- **Priority:** P3
- **Preconditions:** signed in as admin
- **Steps:**
  1. `/admin` → "Send me a test reminder"; Cancel; again → Send.
  2. Send 3 more times.
- **Expected:**
  - Network: POST test-reminder; the 4th of the day refused.
  - Saved: daily counter.
  - UI: confirm "This sends a real email to <email>. You can send 3 a day."; "Sending…"; "Test email sent to …" or the dry-run counts; the limit message in red.
- **Source:** `src/pages/Admin.jsx`, `netlify/functions/test-reminder.mjs`
- **Status:** blocked
- **Last result:** blocked (2026-12-12.md)

### TC-ADM-006 · Upload, replace and delete an exercise video
- **Type:** e2e
- **Priority:** P2
- **Preconditions:** signed in as admin; a 5 MB .mp4, a .mov and a 40 MB .mp4
- **Steps:**
  1. Upload the .mov; the 40 MB file; then the 5 MB .mp4 for one exercise.
  2. Filter "Missing"; delete the clip (Cancel, then OK).
- **Expected:**
  - Network: 3: POST videos { action: "upload" } → signed URL, then PUT to R2; delete → POST { action: "delete" }.
  - Saved: `<id>.mp4` in the bucket, then removed.
  - UI: "Use an .mp4 file"; "Under 30 MB, please"; progress then "✅ Video saved"; confirm "Delete the video for <name>? This can't be undone."; "Video deleted".
- **Source:** `src/pages/AdminVideos.jsx:37-58`, `netlify/functions/videos.mjs`
- **Status:** blocked
- **Last result:** blocked (2026-12-12.md)

## persona

Journey scenarios, one or more per persona in `qa/personas.md`. Each records every point of friction (not only failures) and rates it Quit / Hurts / Minor. Findings go on the board with label `adoption`. Time with a stopwatch from the first page load.

### TC-PER-001 · P1 first-timer: from first page load to the first logged meal in under 60 seconds
- **Type:** e2e
- **Priority:** P0
- **Account:** guest
- **Persona:** P1 First-timer, weight loss (phone 375 px)
- **Look for:** time to first logged meal, number of taps and fields, onboarding length (5 steps) and whether Skip is visible, any empty screen that does not say what to do next, nagging prompts or banners over the add box, unclear wording, goal and target shown before the first log
- **Preconditions:** localStorage fully cleared; viewport 375x812; cached dish "dal" so the lookup is fast
- **Steps:**
  1. Open `/` and start the stopwatch.
  2. In onboarding choose "Lose weight", enter Age 30, Height 165, Weight 72, tap Next, keep Light, tap "See my plan", Next, "Looks good".
  3. Tap the Nutrition tile, then the add-food box; type "2 roti and dal" and submit.
  4. Stop the stopwatch when the meal appears in the day list with calories.
- **Pass rule:** first meal visible in the list within 60 s of first load (stop at 90 s = Quit-level finding); no more than 12 taps and 5 typed fields on the path; no screen without a visible next action
- **Expected:**
  - Network: as each step of the existing scenarios it reuses; AI lookups counted against the daily limit of 15 (guest)
  - Saved: entries, profile and goals as the reused scenarios list
  - UI: the path completes with no dead end; friction list written down with a rating each
- **Source:** `src/App.jsx`, `src/routes.js`, `src/pages/Home.jsx`
- **Status:** untested
- **Last result:** —

### TC-PER-002 · P1 first-timer who skips onboarding and logs a meal straight away
- **Type:** e2e
- **Priority:** P1
- **Account:** guest
- **Persona:** P1 First-timer, weight loss
- **Look for:** meal can be logged with no profile, defaults shown clearly labelled as defaults ("No daily goal yet"), the nudge is one tap away and does not come back every visit
- **Preconditions:** localStorage fully cleared; viewport 375x812
- **Steps:**
  1. Open `/`; tap Skip on the welcome dialog.
  2. Without setting goals, open Nutrition and log "1 banana".
  3. Return Home and read the Nutrition tile and the "Set your goals" nudge.
- **Pass rule:** first meal logged in under 30 s after Skip; the welcome does not reappear on reload (`nutricheck-onboarding-done` = skipped); no blocking prompt after the log
- **Expected:**
  - Network: as each step of the existing scenarios it reuses; AI lookups counted against the daily limit of 15 (guest)
  - Saved: entries, profile and goals as the reused scenarios list
  - UI: the path completes with no dead end; friction list written down with a rating each
- **Source:** `src/App.jsx`, `src/routes.js`, `src/pages/Home.jsx`
- **Status:** untested
- **Last result:** —

### TC-PER-003 · P1 first-timer reaches a goal and sees the day total after one meal
- **Type:** e2e
- **Priority:** P1
- **Account:** guest
- **Persona:** P1 First-timer, weight loss
- **Look for:** total on Home equals the meal list total equals History total; the target shown is the one onboarding promised; wording of "kcal left" understood without help
- **Preconditions:** as TC-PER-001 finished
- **Steps:**
  1. Open Home.
  2. Read the Nutrition tile (kcal left), Hydration and Mind tiles.
  3. Open History and find today.
- **Pass rule:** the same kcal figure on Home, Nutrition, History and Goals; target equals the figure shown on onboarding step 4
- **Expected:**
  - Network: as each step of the existing scenarios it reuses; AI lookups counted against the daily limit of 15 (guest)
  - Saved: entries, profile and goals as the reused scenarios list
  - UI: the path completes with no dead end; friction list written down with a rating each
- **Source:** `src/App.jsx`, `src/routes.js`, `src/pages/Home.jsx`
- **Status:** untested
- **Last result:** —

### TC-PER-004 · P2 returner: yesterday's data is there and today starts clean on day 2
- **Type:** e2e
- **Priority:** P0
- **Account:** guest
- **Persona:** P2 Day-2 to day-7 returner
- **Look for:** no yesterday totals carried into today, yesterday's entries intact, the app opening on Home not the welcome again, any "welcome back" or reason to return
- **Preconditions:** guest with yesterday's meal, water and a workout (set the device date forward one day, or seed `nutricheck-guest-entries` with yesterday's date)
- **Steps:**
  1. Reload the app on the new day.
  2. Check Home tiles for today.
  3. Open History, pick yesterday.
- **Pass rule:** today shows 0 eaten and 0 water; yesterday shows its original entries and totals unchanged; onboarding does not reopen
- **Expected:**
  - Network: as each step of the existing scenarios it reuses; AI lookups counted against the daily limit of 15 (guest)
  - Saved: entries, profile and goals as the reused scenarios list
  - UI: the path completes with no dead end; friction list written down with a rating each
- **Source:** `src/App.jsx`, `src/routes.js`, `src/pages/Home.jsx`
- **Status:** untested
- **Last result:** —

### TC-PER-005 · P2 returner: log breakfast fast using a recent or repeated food
- **Type:** e2e
- **Priority:** P1
- **Account:** guest
- **Persona:** P2 Day-2 to day-7 returner
- **Look for:** does the app offer yesterday's foods, can a returner find the fastest route, retyping needed
- **Preconditions:** as TC-PER-004; yesterday contained "2 roti"
- **Steps:**
  1. From Home open Nutrition.
  2. Log breakfast by re-using yesterday's dish (recent, favourite or retyping "2 roti").
  3. Stop at the entry appearing in today's list.
- **Pass rule:** repeat meal logged in at most 5 taps or 20 s from opening the app (matches TC-EASE-004); cached dish returns with no new AI call
- **Expected:**
  - Network: as each step of the existing scenarios it reuses; AI lookups counted against the daily limit of 15 (guest)
  - Saved: entries, profile and goals as the reused scenarios list
  - UI: the path completes with no dead end; friction list written down with a rating each
- **Source:** `src/App.jsx`, `src/routes.js`, `src/pages/Home.jsx`
- **Status:** untested
- **Last result:** —

### TC-PER-006 · P2 returner: streaks, reminders and a reason to come back
- **Type:** review
- **Priority:** P2
- **Account:** guest
- **Persona:** P2 Day-2 to day-7 returner
- **Look for:** streak or progress shown, reminders explained, a guest told why reminders need an account, noise level of reminders (twice a day at 10:00 and 20:00 IST)
- **Preconditions:** guest with entries on 3 consecutive days
- **Steps:**
  1. Open Home, History and Goals; look for any streak, weekly summary or progress cue.
  2. Open Settings and read the email reminders row (guest vs signed in).
  3. Read the reminder email wording in `netlify/lib/reminders.mjs` for the guest-to-account gap (reminders need an account).
- **Pass rule:** review: write down every retention cue and rate it; fail if a returner with 3 logged days sees no progress cue anywhere
- **Expected:**
  - Network: as each step of the existing scenarios it reuses; AI lookups counted against the daily limit of 15 (guest)
  - Saved: entries, profile and goals as the reused scenarios list
  - UI: the path completes with no dead end; friction list written down with a rating each
- **Source:** `src/App.jsx`, `src/routes.js`, `src/pages/Home.jsx`
- **Status:** untested
- **Last result:** —

### TC-PER-007 · P3 power user: History and goal charts with 300+ entries stay fast and agree
- **Type:** e2e
- **Priority:** P1
- **Account:** signed in (blocked until test_account is set)
- **Persona:** P3 Power user, 3 months in
- **Look for:** slow screens, jank when scrolling, charts with many points unreadable, totals that disagree between pages
- **Preconditions:** account with about 90 days of food, workouts and water (300+ food entries); `test_account` set in `qa/config.yml`
- **Steps:**
  1. Open History; scroll back 3 months by day, week and month.
  2. Open Goals charts.
  3. Compare the same day's kcal on Home, Nutrition, History and Goals.
- **Pass rule:** History first paint under 2 s and each view change under 1 s; no layout shift; the four totals for any day are identical
- **Expected:**
  - Network: as each step of the existing scenarios it reuses; AI lookups counted against the daily limit of 15 (guest)
  - Saved: entries, profile and goals as the reused scenarios list
  - UI: the path completes with no dead end; friction list written down with a rating each
- **Source:** `src/App.jsx`, `src/routes.js`, `src/pages/Home.jsx`
- **Status:** untested
- **Last result:** —

### TC-PER-008 · P3 power user: edit and delete old entries and change goals and units
- **Type:** e2e
- **Priority:** P1
- **Account:** signed in (blocked until test_account is set)
- **Persona:** P3 Power user, 3 months in
- **Look for:** edits that change only part of an entry (macros stay old), old days recalculated against the new goal by mistake, units that do not convert back, confirm before delete
- **Preconditions:** as TC-PER-007
- **Steps:**
  1. In History open an entry from 6 weeks ago; change its quantity from 2 to 3 and save.
  2. Delete another old entry (Cancel first, then OK).
  3. In Nutrition goals change the target calories; switch units (kg to lb, cm to ft) in Profile if offered.
  4. Re-read totals for the edited day and today.
- **Pass rule:** edited entry's calories and macros all re-derived; other days unchanged; deleted entry gone from Home totals for that day; round-trip unit switch returns the original values within rounding
- **Expected:**
  - Network: as each step of the existing scenarios it reuses; AI lookups counted against the daily limit of 15 (guest)
  - Saved: entries, profile and goals as the reused scenarios list
  - UI: the path completes with no dead end; friction list written down with a rating each
- **Source:** `src/App.jsx`, `src/routes.js`, `src/pages/Home.jsx`
- **Status:** untested
- **Last result:** —

### TC-PER-009 · P4 gym-goer: open today's workout and log a set in under 10 seconds
- **Type:** e2e
- **Priority:** P1
- **Account:** guest
- **Persona:** P4 Gym-goer
- **Look for:** taps per set, tap target size (44 px), keyboard covering the field, numbers carried from the previous set, confusion between plan and log
- **Preconditions:** guest with a saved gym plan whose today is a training day (create via Body goals)
- **Steps:**
  1. Open Body; open today's workout.
  2. Log the first set (reps and kg) of the first exercise.
  3. Log the second set.
  4. Add a 4th set to the exercise.
- **Pass rule:** set logged in at most 3 taps and 10 s (matches TC-EASE-009); every tap target at least 44x44 px
- **Expected:**
  - Network: as each step of the existing scenarios it reuses; AI lookups counted against the daily limit of 15 (guest)
  - Saved: entries, profile and goals as the reused scenarios list
  - UI: the path completes with no dead end; friction list written down with a rating each
- **Source:** `src/App.jsx`, `src/routes.js`, `src/pages/Home.jsx`
- **Status:** untested
- **Last result:** —

### TC-PER-010 · P4 gym-goer: add an exercise that is not in the list
- **Type:** e2e
- **Priority:** P2
- **Account:** guest
- **Persona:** P4 Gym-goer
- **Look for:** wait time and spinner, custom exercise kept for next time, MET and category sensible, an error that loses what was typed
- **Preconditions:** guest on a workout day; AI limit not exhausted
- **Steps:**
  1. In today's workout tap to add an exercise; search "cable woodchopper" (not in the list).
  2. Accept the AI-made custom exercise and log 3 sets.
- **Pass rule:** custom exercise logged in under 30 s; it appears in the list next time (`customExercise`); one AI call only
- **Expected:**
  - Network: as each step of the existing scenarios it reuses; AI lookups counted against the daily limit of 15 (guest)
  - Saved: entries, profile and goals as the reused scenarios list
  - UI: the path completes with no dead end; friction list written down with a rating each
- **Source:** `src/App.jsx`, `src/routes.js`, `src/pages/Home.jsx`
- **Status:** untested
- **Last result:** —

### TC-PER-011 · P4 gym-goer: leave and come back mid-workout without losing logged sets
- **Type:** e2e
- **Priority:** P0
- **Account:** guest
- **Persona:** P4 Gym-goer
- **Look for:** a half-logged workout lost on leaving, a set logged twice, rest timer or plan state confusion
- **Preconditions:** 2 of 4 sets logged for an exercise, workout not finished
- **Steps:**
  1. Press the browser back button, then forward.
  2. Switch to the Home tab and open Body again.
  3. Reload the page.
  4. Lock and unlock the phone / background the tab for 2 minutes and return.
- **Pass rule:** the 2 logged sets are present after every step; no set doubled; the workout resumes where it was
- **Expected:**
  - Network: as each step of the existing scenarios it reuses; AI lookups counted against the daily limit of 15 (guest)
  - Saved: entries, profile and goals as the reused scenarios list
  - UI: the path completes with no dead end; friction list written down with a rating each
- **Source:** `src/App.jsx`, `src/routes.js`, `src/pages/Home.jsx`
- **Status:** untested
- **Last result:** —

### TC-PER-012 · P5 home cook: log a thali line in plain words and check calories are sane
- **Type:** e2e
- **Priority:** P0
- **Account:** guest
- **Persona:** P5 Home cook / thali eater
- **Look for:** one line splitting into the right items, calories inside the ranges in TC-SCI-001..006, unclear portion units (katori vs bowl vs cup), long waits
- **Preconditions:** fresh guest; AI counter below 10
- **Steps:**
  1. Open Nutrition; type "2 roti, dal, sabzi" and submit.
  2. Read each parsed item and its calories.
  3. Change the portion of dal from 1 to 2 bowls.
- **Pass rule:** 3 items created; each item's kcal inside its reference range; wait under 10 s; portion change re-derives kcal proportionally (2 bowls = 2x within rounding)
- **Expected:**
  - Network: as each step of the existing scenarios it reuses; AI lookups counted against the daily limit of 15 (guest)
  - Saved: entries, profile and goals as the reused scenarios list
  - UI: the path completes with no dead end; friction list written down with a rating each
- **Source:** `src/App.jsx`, `src/routes.js`, `src/pages/Home.jsx`
- **Status:** untested
- **Last result:** —

### TC-PER-013 · P5 home cook: the same dish a week later gives the same answer
- **Type:** e2e
- **Priority:** P1
- **Account:** guest
- **Persona:** P5 Home cook / thali eater
- **Look for:** different numbers for the same words, new AI call every time for a dish the app has seen
- **Preconditions:** fresh guest
- **Steps:**
  1. Log "2 idli sambar".
  2. Delete it, clear nothing, and log "2 idli sambar" again (also in a new tab and after reload).
  3. Compare calories, macros and portion units.
- **Pass rule:** identical calories on both lookups (see TC-SCI-007); the second lookup served from cache (no gemini request)
- **Expected:**
  - Network: as each step of the existing scenarios it reuses; AI lookups counted against the daily limit of 15 (guest)
  - Saved: entries, profile and goals as the reused scenarios list
  - UI: the path completes with no dead end; friction list written down with a rating each
- **Source:** `src/App.jsx`, `src/routes.js`, `src/pages/Home.jsx`
- **Status:** untested
- **Last result:** —

### TC-PER-014 · P6 guest to account: guest data merged, not doubled or lost on first login
- **Type:** e2e
- **Priority:** P0
- **Account:** guest, then signed in (blocked until test_account is set)
- **Persona:** P6 Guest who switches to an account
- **Look for:** what the user is told before anything is merged or overwritten, doubled entries, lost entries, goals reset
- **Preconditions:** guest on device A with 2 weeks of food, 3 workouts, water, goals set; the QA account empty
- **Steps:**
  1. Note counts and totals per area on device A.
  2. Tap Log in and sign in with the QA account; read anything shown before data moves.
  3. Re-check food, workouts, water, goals, supplements and settings.
- **Pass rule:** every guest entry present exactly once after login; goals and settings kept; a prompt or notice before overwrite. Any loss or duplicate is a Quit finding
- **Expected:**
  - Network: as each step of the existing scenarios it reuses; AI lookups counted against the daily limit of 15 (guest)
  - Saved: entries, profile and goals as the reused scenarios list
  - UI: the path completes with no dead end; friction list written down with a rating each
- **Source:** `src/App.jsx`, `src/routes.js`, `src/pages/Home.jsx`
- **Status:** untested
- **Last result:** —

### TC-PER-015 · P6 guest to account: second device already has an account profile
- **Type:** e2e
- **Priority:** P0
- **Account:** guest, then signed in (blocked until test_account is set)
- **Persona:** P6 Guest who switches to an account
- **Look for:** which side wins for conflicting goals, onboarding showing again for an account that already has a profile, duplicates
- **Preconditions:** device B is a guest with different data; the QA account holds data from P6 step above
- **Steps:**
  1. On device B (second browser profile) log in with the QA account.
  2. Compare with device A.
- **Pass rule:** account profile adopted (onboarding does not show); device B's guest entries merged without duplicates; nothing on the account is overwritten without notice
- **Expected:**
  - Network: as each step of the existing scenarios it reuses; AI lookups counted against the daily limit of 15 (guest)
  - Saved: entries, profile and goals as the reused scenarios list
  - UI: the path completes with no dead end; friction list written down with a rating each
- **Source:** `src/App.jsx`, `src/routes.js`, `src/pages/Home.jsx`
- **Status:** untested
- **Last result:** —

### TC-PER-016 · P7 patchy network: log food on a throttled connection and recover
- **Type:** e2e
- **Priority:** P1
- **Account:** guest
- **Persona:** P7 Patchy-network user
- **Look for:** what shows while waiting (spinner, "try 2 of 3"), whether typed text survives a failure, wait longer than 20 s with no message
- **Preconditions:** Chrome DevTools network profile "Slow 3G"; installed or normal tab; uncached dish "ragi mudde"
- **Steps:**
  1. Set Slow 3G; open Nutrition; type "ragi mudde" and submit.
  2. Watch the screen while waiting.
  3. Repeat with the network set to Offline mid-request.
- **Pass rule:** spinner within 300 ms of submit; on failure a clear message and the text still in the box; nothing half-saved; no duplicate when retried
- **Expected:**
  - Network: as each step of the existing scenarios it reuses; AI lookups counted against the daily limit of 15 (guest)
  - Saved: entries, profile and goals as the reused scenarios list
  - UI: the path completes with no dead end; friction list written down with a rating each
- **Source:** `src/App.jsx`, `src/routes.js`, `src/pages/Home.jsx`
- **Status:** untested
- **Last result:** —

### TC-PER-017 · P7 patchy network: offline logging of water and a workout set, then reconnect
- **Type:** e2e
- **Priority:** P0
- **Account:** guest
- **Persona:** P7 Patchy-network user
- **Look for:** entries saved on the device never lost, the app opening offline, any "failed" message for a local-only action
- **Preconditions:** installed or normal tab; online once to load the app
- **Steps:**
  1. Go offline.
  2. Add 1 glass of water and log one exercise set.
  3. Reload the app while offline.
  4. Go online and wait 30 s.
- **Pass rule:** water and set present after reload; app shell opens offline; no entry duplicated when back online
- **Expected:**
  - Network: as each step of the existing scenarios it reuses; AI lookups counted against the daily limit of 15 (guest)
  - Saved: entries, profile and goals as the reused scenarios list
  - UI: the path completes with no dead end; friction list written down with a rating each
- **Source:** `src/App.jsx`, `src/routes.js`, `src/pages/Home.jsx`
- **Status:** untested
- **Last result:** —

### TC-PER-018 · P8 health-conscious: set nutrient targets and read advice and goal cards
- **Type:** e2e
- **Priority:** P1
- **Account:** guest
- **Persona:** P8 Health-conscious user
- **Look for:** claims that sound like medical advice, privacy and consent wording, numbers that can be trusted
- **Preconditions:** fresh guest
- **Steps:**
  1. Open Health goals; set targets for sugar, saturated fat, sodium if offered.
  2. Open the advice and goal cards.
- **Pass rule:** every advice card carries "not medical advice" or cites a source (TC-SCI-044); no diagnosis words
- **Expected:**
  - Network: as each step of the existing scenarios it reuses; AI lookups counted against the daily limit of 15 (guest)
  - Saved: entries, profile and goals as the reused scenarios list
  - UI: the path completes with no dead end; friction list written down with a rating each
- **Source:** `src/App.jsx`, `src/routes.js`, `src/pages/Home.jsx`
- **Status:** untested
- **Last result:** —

### TC-PER-019 · P8 health-conscious: paste lab results and read the report
- **Type:** e2e
- **Priority:** P0
- **Account:** guest
- **Persona:** P8 Health-conscious user
- **Look for:** consent about sending text to an AI, units kept, ranges, wording around "high" and "low"
- **Preconditions:** a sample CBC and lipid text with units (use dummy values)
- **Steps:**
  1. Open Health; paste the lab text; read the consent text before sending.
  2. Submit and read parsed markers, flags and suggestions.
- **Pass rule:** consent text shown before the text is sent; units match TC-SCI-040..043; no treatment advice
- **Expected:**
  - Network: as each step of the existing scenarios it reuses; AI lookups counted against the daily limit of 15 (guest)
  - Saved: entries, profile and goals as the reused scenarios list
  - UI: the path completes with no dead end; friction list written down with a rating each
- **Source:** `src/App.jsx`, `src/routes.js`, `src/pages/Home.jsx`
- **Status:** untested
- **Last result:** —

### TC-PER-020 · P9 impatient user: double taps, back-outs and odd values
- **Type:** e2e
- **Priority:** P1
- **Account:** guest
- **Persona:** P9 Impatient / careless user
- **Look for:** half-finished states, duplicate entries, silent failures, messages that say what to do
- **Preconditions:** fresh guest, onboarding done
- **Steps:**
  1. Double-tap Add on a food; double-tap +1 glass; log 0 kcal; log 10000 ml water; submit empty fields.
  2. Back-button halfway through a form; pick a future date and a date 2 years ago and log food.
- **Pass rule:** exactly one entry per intended add; invalid values rejected with a message that states the allowed range; no blank screen on back
- **Expected:**
  - Network: as each step of the existing scenarios it reuses; AI lookups counted against the daily limit of 15 (guest)
  - Saved: entries, profile and goals as the reused scenarios list
  - UI: the path completes with no dead end; friction list written down with a rating each
- **Source:** `src/App.jsx`, `src/routes.js`, `src/pages/Home.jsx`
- **Status:** untested
- **Last result:** —

### TC-PER-021 · P10 accessibility: main flows at 200% text size and in dark mode
- **Type:** e2e
- **Priority:** P2
- **Account:** guest
- **Persona:** P10 Accessibility user
- **Look for:** text cut off, overlap, controls without a name, low contrast, focus order
- **Preconditions:** browser text size 200% (or zoom 200%), dark mode on
- **Steps:**
  1. Run onboarding, add food, add water, open a workout in turn.
  2. Take a screenshot of each page.
- **Pass rule:** no text truncated or overlapping at 200%; contrast of body text at least 4.5:1 and large text 3:1 (WCAG 2.1 AA)
- **Expected:**
  - Network: as each step of the existing scenarios it reuses; AI lookups counted against the daily limit of 15 (guest)
  - Saved: entries, profile and goals as the reused scenarios list
  - UI: the path completes with no dead end; friction list written down with a rating each
- **Source:** `src/App.jsx`, `src/routes.js`, `src/pages/Home.jsx`
- **Status:** untested
- **Last result:** —

### TC-PER-022 · P10 accessibility: every control has a name and the page works by keyboard
- **Type:** e2e
- **Priority:** P2
- **Account:** guest
- **Persona:** P10 Accessibility user
- **Look for:** icon buttons with no label, tab trap in dialogs, focus lost after a dialog closes
- **Preconditions:** desktop; screen reader or the browser accessibility tree (`read_page`)
- **Steps:**
  1. Tab through Home, Nutrition, Body, Hydration.
  2. List every button or input without an accessible name.
  3. Operate Add food and Add water with the keyboard only.
- **Pass rule:** zero unnamed interactive controls on the four pages; every action reachable by keyboard; Esc closes dialogs
- **Expected:**
  - Network: as each step of the existing scenarios it reuses; AI lookups counted against the daily limit of 15 (guest)
  - Saved: entries, profile and goals as the reused scenarios list
  - UI: the path completes with no dead end; friction list written down with a rating each
- **Source:** `src/App.jsx`, `src/routes.js`, `src/pages/Home.jsx`
- **Status:** untested
- **Last result:** —

### TC-PER-023 · P4 gym-goer: a whole 4-exercise workout, taps and seconds per set
- **Type:** e2e
- **Priority:** P1
- **Account:** guest
- **Persona:** P4 Gym-goer
- **Look for:** taps per set, whether defaults and last weights are pre-filled, rest between sets (45 s assumed in burn), tap targets, scrolling, accidental double logs
- **Preconditions:** guest with a plan; today is a training day with 4 exercises of 3 sets
- **Steps:**
  1. Start the stopwatch at opening today's workout.
  2. Log all 12 sets using the defaults, changing the kg on 3 of them.
  3. Finish; stop the stopwatch; count taps.
- **Pass rule:** at most 2 taps per set when defaults are accepted (3 with a changed weight), median 10 s per set, whole workout logging under 4 minutes plus rest; 0 duplicate sets
- **Expected:**
  - Network: as each step of the existing scenarios it reuses; AI lookups counted against the daily limit of 15 (guest)
  - Saved: entries, profile and goals as the reused scenarios list
  - UI: the path completes with no dead end; friction list written down with a rating each
- **Source:** `src/App.jsx`, `src/routes.js`, `src/pages/Home.jsx`
- **Status:** untested
- **Last result:** —

## ease

Measured effort per common task, from opening the app (a fresh page load on Home) to the task done. Count taps (one click or touch), typed characters and seconds; write the three numbers in the result. A task over its limit is a finding labelled `ease`. Unless stated, a guest on a 375 px phone viewport, onboarding finished.

### TC-EASE-001 · Effort: log water with one glass
- **Type:** e2e
- **Priority:** P0
- **Account:** guest
- **Preconditions:** fresh guest, Home open
- **Steps:**
  1. Start from Home; add one glass of water.
  2. Count taps and seconds.
- **Pass rule:** at most 3 taps and 5 s, 0 typed characters
- **Expected:**
  - Network: none unless the task calls the AI
  - Saved: the logged item, as in the matching feature scenario
  - UI: water total up by 250 ml on the tile
- **Source:** `src/widgets/WaterWidget.jsx`, `src/hooks/useWater.js`
- **Status:** untested
- **Last result:** —

### TC-EASE-002 · Effort: log a meal typed in words (cached dish)
- **Type:** e2e
- **Priority:** P0
- **Account:** guest
- **Preconditions:** dish "dal" already cached; Home open
- **Steps:**
  1. From Home go to Nutrition and add "1 bowl dal".
  2. Count taps, typed characters and seconds.
- **Pass rule:** at most 6 taps, 12 typed characters and 15 s including the lookup
- **Expected:**
  - Network: none unless the task calls the AI
  - Saved: the logged item, as in the matching feature scenario
  - UI: entry in the list with calories
- **Source:** `src/pages/NutritionTracker.jsx`
- **Status:** untested
- **Last result:** —

### TC-EASE-003 · Effort: log a meal typed in words (new dish, AI lookup)
- **Type:** e2e
- **Priority:** P1
- **Account:** guest
- **Preconditions:** uncached dish "vegetable upma"
- **Steps:**
  1. From Home add "1 bowl vegetable upma".
- **Pass rule:** at most 6 taps and 25 s end to end; spinner visible within 300 ms; the user never waits more than 10 s with no feedback
- **Expected:**
  - Network: none unless the task calls the AI
  - Saved: the logged item, as in the matching feature scenario
  - UI: entry saved after the lookup
- **Source:** `src/utils/gemini.jsx`, `netlify/functions/gemini.mjs`
- **Status:** untested
- **Last result:** —

### TC-EASE-004 · Effort: repeat a meal from recent or favourites
- **Type:** e2e
- **Priority:** P1
- **Account:** guest
- **Preconditions:** yesterday's "2 roti" logged
- **Steps:**
  1. From Home open Nutrition; log "2 roti" again using the recent or favourite list (if no such list exists, retype and note it as a finding).
- **Pass rule:** at most 5 taps or 20 s, no AI call
- **Expected:**
  - Network: none unless the task calls the AI
  - Saved: the logged item, as in the matching feature scenario
  - UI: entry copied with the same calories, no network request
- **Source:** `src/utils/favorites.js`, `src/pages/NutritionTracker.jsx`
- **Status:** untested
- **Last result:** —

### TC-EASE-005 · Effort: log a meal from a photo
- **Type:** e2e
- **Priority:** P1
- **Account:** guest
- **Preconditions:** a 1 MB JPEG of a thali on the device; AI counter below 12
- **Steps:**
  1. Open Nutrition; choose photo; pick the file; confirm the items.
- **Pass rule:** at most 6 taps and 30 s (including upload and analysis)
- **Expected:**
  - Network: none unless the task calls the AI
  - Saved: the logged item, as in the matching feature scenario
  - UI: items parsed and added; image under 1.5 MB base64 accepted
- **Source:** `netlify/functions/gemini.mjs` (MAX_IMAGE_BASE64)
- **Status:** untested
- **Last result:** —

### TC-EASE-006 · Effort: copy a whole day from yesterday
- **Type:** review
- **Priority:** P2
- **Account:** guest
- **Preconditions:** yesterday has 4 meals
- **Steps:**
  1. Look for a "copy day" or "repeat yesterday" action; if it exists use it; else add the 4 meals one by one and count.
- **Pass rule:** at most 4 taps for the whole day; if absent, record the number of taps for 4 meals and mark `feature` gap
- **Expected:**
  - Network: none unless the task calls the AI
  - Saved: the logged item, as in the matching feature scenario
  - UI: today holds the same 4 entries with same calories
- **Source:** `src/pages/History.jsx`
- **Status:** untested
- **Last result:** —

### TC-EASE-007 · Effort: see the day total
- **Type:** e2e
- **Priority:** P1
- **Account:** guest
- **Preconditions:** one meal logged
- **Steps:**
  1. From a cold start read today's calories eaten and left.
- **Pass rule:** 0 taps (visible on Home) and under 2 s from page load
- **Expected:**
  - Network: none unless the task calls the AI
  - Saved: the logged item, as in the matching feature scenario
  - UI: kcal eaten and left on the Nutrition tile
- **Source:** `src/pages/Home.jsx`
- **Status:** untested
- **Last result:** —

### TC-EASE-008 · Effort: change the daily calorie goal
- **Type:** e2e
- **Priority:** P1
- **Account:** guest
- **Preconditions:** onboarding done
- **Steps:**
  1. Open the goal editor and set 1800 kcal.
- **Pass rule:** at most 5 taps and 6 typed characters, under 20 s
- **Expected:**
  - Network: none unless the task calls the AI
  - Saved: the logged item, as in the matching feature scenario
  - UI: new target on Home and rings
- **Source:** `src/hooks/useGoals.js`, `src/pages/ProfileNutrition.jsx`
- **Status:** untested
- **Last result:** —

### TC-EASE-009 · Effort: log one set of an exercise
- **Type:** e2e
- **Priority:** P1
- **Account:** guest
- **Preconditions:** a plan with today's workout
- **Steps:**
  1. From Home open today's workout and log reps and kg for the first set.
- **Pass rule:** at most 3 taps (plus typing reps and kg) and 10 s; the previous set's numbers pre-filled
- **Expected:**
  - Network: none unless the task calls the AI
  - Saved: the logged item, as in the matching feature scenario
  - UI: set row saved, kcal updated
- **Source:** `src/pages/Workout.jsx`
- **Status:** untested
- **Last result:** —

### TC-EASE-010 · Effort: start and finish a workout
- **Type:** e2e
- **Priority:** P2
- **Account:** guest
- **Preconditions:** a plan with today's workout
- **Steps:**
  1. From Home start today's workout; log all sets using the defaults; finish.
- **Pass rule:** at most 2 taps to start, and 1 tap per set when defaults are accepted; finish in 1 tap
- **Expected:**
  - Network: none unless the task calls the AI
  - Saved: the logged item, as in the matching feature scenario
  - UI: workout completed and burn kcal shown
- **Source:** `src/pages/Workout.jsx`, `src/utils/todayWorkout.js`
- **Status:** untested
- **Last result:** —

### TC-EASE-011 · Effort: edit an entry's quantity
- **Type:** e2e
- **Priority:** P2
- **Account:** guest
- **Preconditions:** a logged "2 roti"
- **Steps:**
  1. Open the entry; change quantity to 3; save.
- **Pass rule:** at most 4 taps and 1 typed character, under 10 s; kcal re-derived
- **Expected:**
  - Network: none unless the task calls the AI
  - Saved: the logged item, as in the matching feature scenario
  - UI: entry 3 roti with 1.5x the calories
- **Source:** `src/pages/NutritionTracker.jsx`
- **Status:** untested
- **Last result:** —

### TC-EASE-012 · Effort: delete an entry
- **Type:** e2e
- **Priority:** P2
- **Account:** guest
- **Preconditions:** a logged entry
- **Steps:**
  1. Delete the entry, confirming.
- **Pass rule:** at most 3 taps (delete, confirm) and 5 s
- **Expected:**
  - Network: none unless the task calls the AI
  - Saved: the logged item, as in the matching feature scenario
  - UI: entry gone, totals updated
- **Source:** `src/pages/NutritionTracker.jsx`
- **Status:** untested
- **Last result:** —

### TC-EASE-013 · Effort: fastest path for a returning user, and is it discoverable
- **Type:** review
- **Priority:** P1
- **Account:** guest
- **Preconditions:** user with 7 days of history
- **Steps:**
  1. Without hints, find the fastest way to log breakfast; record the path found and the taps used; ask whether a shortcut exists that was not noticed.
- **Pass rule:** review: the fastest path found by a new tester within 60 s must be within 1.5x the taps of the best path; otherwise a `feature` finding
- **Expected:**
  - Network: none unless the task calls the AI
  - Saved: the logged item, as in the matching feature scenario
  - UI: list of shortcuts and whether each is visible on Home
- **Source:** `src/pages/Home.jsx`
- **Status:** untested
- **Last result:** —

### TC-EASE-014 · Effort: is manual entry too much work (quantity, unit, name fields)
- **Type:** review
- **Priority:** P2
- **Account:** guest
- **Preconditions:** fresh guest
- **Steps:**
  1. Log a meal using only the form fields (name, quantity, unit) and count required fields versus optional ones.
- **Pass rule:** required fields at most 2 (name, quantity); unit defaults sensibly; review finding if more
- **Expected:**
  - Network: none unless the task calls the AI
  - Saved: the logged item, as in the matching feature scenario
  - UI: entry saved with defaults
- **Source:** `src/pages/NutritionTracker.jsx`
- **Status:** untested
- **Last result:** —

### TC-EASE-015 · Effort: first run until the first meal (taps and fields)
- **Type:** e2e
- **Priority:** P0
- **Account:** guest
- **Preconditions:** localStorage cleared
- **Steps:**
  1. Count taps and fields from first load to the first logged meal (TC-PER-001 path).
- **Pass rule:** at most 12 taps, 5 fields and 60 s
- **Expected:**
  - Network: none unless the task calls the AI
  - Saved: the logged item, as in the matching feature scenario
  - UI: onboarding 5 steps and first meal logged
- **Source:** `src/components/Onboarding.jsx`
- **Status:** untested
- **Last result:** —

### TC-EASE-016 · Effort: log supplements or meditation for the day
- **Type:** e2e
- **Priority:** P3
- **Account:** guest
- **Preconditions:** a supplement plan exists; meditation goal 10 min
- **Steps:**
  1. Tick today's supplement; add 10 min meditation.
- **Pass rule:** at most 3 taps each, 5 s each
- **Expected:**
  - Network: none unless the task calls the AI
  - Saved: the logged item, as in the matching feature scenario
  - UI: supplement ticked; meditation minutes updated
- **Source:** `src/pages/Meditate.jsx`, `src/utils/health/supplementTracker.js`
- **Status:** untested
- **Last result:** —

## growth

Section 1 of `qa/product-review.md`: found and arriving, try before onboarding, install and return, the Log in ask, sharing and measurement. The public pages are plain HTML written by `scripts/calorie-pages.mjs` into `dist/`; check them from a production-style build (`npm run build`, then serve `dist/`), and the site `https://nutrichecks.netlify.app` where reachable (read only).

### TC-GRO-001 · The /calories hub lists every published food and links to each page
- **Type:** integration
- **Priority:** P1
- **Account:** guest
- **Preconditions:** `npm run build` done (CONTEXT unset so pages are indexable)
- **Steps:**
  1. Open `dist/calories/index.html`.
  2. Count the food links and compare to the count printed by `node scripts/calorie-pages.mjs --check`.
- **Expected:**
  - Network: none
  - Saved: `dist/calories/index.html`, `dist/calories/<slug>/index.html` for each food
  - UI: every published food linked once from the hub; no link to a skipped food; the grouped headings match `GROUPS`
- **Source:** `scripts/calorie-pages.mjs`, `src/utils/caloriePages.js`
- **Status:** untested
- **Last result:** —

### TC-GRO-002 · A /calories/<slug> page has title, description, canonical, Open Graph and structured data
- **Type:** integration
- **Priority:** P1
- **Account:** guest
- **Preconditions:** built dist; sample slugs `roti`, `phulka`
- **Steps:**
  1. Read the head of `dist/calories/roti/index.html`.
- **Expected:**
  - Network: none
  - Saved: none
  - UI: one `<title>` under 70 chars with the food name, a meta description under 160 chars, `link rel=canonical` to `https://nutrichecks.netlify.app/calories/roti`, `og:title`, `og:description`, `og:image`, `twitter:card`, and one `application/ld+json` block with MenuItem NutritionInformation and breadcrumbs; the JSON parses
- **Source:** `src/utils/caloriePages.js:206-226`
- **Status:** untested
- **Last result:** —

### TC-GRO-003 · Calorie page numbers match the data and the serving table adds up
- **Type:** integration
- **Priority:** P1
- **Account:** guest
- **Preconditions:** built dist
- **Steps:**
  1. For 5 foods read the standard serving and 100 g row; recompute calories = per100g x grams / 100 from `src/data/calorieFoods.js`.
- **Pass rule:** all 5 foods match to the rounded whole kcal
- **Expected:**
  - Network: none
  - Saved: none
  - UI: displayed kcal equals the rounded product; calories within 15% of 4P+4C+9F for the food (Atwater); the page states numbers are estimates
- **Source:** `src/utils/caloriePages.js` (`scale`, `servingRows`)
- **Status:** untested
- **Last result:** —

### TC-GRO-004 · Calorie pages are real HTML: readable with JavaScript off and fast
- **Type:** e2e
- **Priority:** P1
- **Account:** guest
- **Preconditions:** dist served locally; Chrome DevTools: JavaScript disabled, then Slow 4G
- **Steps:**
  1. Open `/calories/roti`.
  2. Measure largest contentful paint with Lighthouse (mobile, Slow 4G).
- **Pass rule:** LCP <= 2.5 s and HTML+CSS <= 100 kB
- **Expected:**
  - Network: one HTML request, no gemini call
  - Saved: none
  - UI: the food name, calories and serving table visible with JS off; LCP under 2.5 s, no layout shift over 0.1, page weight under 100 kB
- **Source:** `scripts/calorie-pages.mjs`
- **Status:** untested
- **Last result:** —

### TC-GRO-005 · Both /calories/roti and /calories/roti/ resolve and no 404 on a published food
- **Type:** integration
- **Priority:** P2
- **Account:** guest
- **Preconditions:** built dist `_redirects` file
- **Steps:**
  1. Read `dist/_redirects`.
  2. Request `/calories/roti` and `/calories/roti/` on the local server (or `netlify dev`).
- **Expected:**
  - Network: GET both; both return 200 with the page, not the SPA shell
  - Saved: none
  - UI: `_redirects` has an exact-path rule per food before the `/* /index.html 200` catch-all; the catch-all remains last
- **Source:** `scripts/calorie-pages.mjs:42-48`, `public/_redirects`
- **Status:** untested
- **Last result:** —

### TC-GRO-006 · A clear path from a calorie page into logging that food in the app
- **Type:** e2e
- **Priority:** P0
- **Account:** guest
- **Preconditions:** fresh guest, build served
- **Steps:**
  1. Open `/calories/roti`.
  2. Tap the call-to-action to log it in the app.
  3. Count taps until the roti is in today's list; the onboarding welcome may appear.
- **Pass rule:** landing to logged food in at most 6 taps and 45 s
- **Expected:**
  - Network: at most one gemini call (cached dish: none)
  - Saved: an entry for roti, `nutricheck-guest-entries`
  - UI: link goes to the app with `?q=roti&qty=...&unit=...` (`appLink`), the food is prefilled, `landing_search` event sent; the visitor reaches a logged food in at most 6 taps, even through onboarding (Skip available)
- **Source:** `src/utils/caloriePages.js` (`appLink`), `src/utils/landingSearch.js`, `src/pages/NutritionTracker.jsx:116`
- **Status:** untested
- **Last result:** —

### TC-GRO-007 · A malformed or hostile ?q link on the app does not break or inject
- **Type:** e2e
- **Priority:** P2
- **Account:** guest
- **Preconditions:** fresh guest
- **Steps:**
  1. Open `/nutrition?q=<script>alert(1)</script>&qty=-5&unit=zzz`.
  2. Open `/nutrition?q=` followed by 500 characters.
- **Expected:**
  - Network: no gemini request for an unusable query
  - Saved: nothing saved
  - UI: no script runs, qty falls back to a sane value, unknown unit ignored, no crash, no blank page
- **Source:** `src/utils/landingSearch.js`
- **Status:** untested
- **Last result:** —

### TC-GRO-008 · sitemap.xml lists the home page and every food page, with valid lastmod
- **Type:** integration
- **Priority:** P1
- **Account:** guest
- **Preconditions:** built dist
- **Steps:**
  1. Open `dist/sitemap.xml`; compare the URL list to the published foods.
- **Expected:**
  - Network: none
  - Saved: none
  - UI: one `<url>` per published food plus the hub and home; absolute https URLs on `nutrichecks.netlify.app`; lastmod equals `DATA_UPDATED`; XML well-formed; the file is referenced by `public/robots.txt`
- **Source:** `src/utils/caloriePages.js` (`buildSitemap`), `public/robots.txt`
- **Status:** untested
- **Last result:** —

### TC-GRO-009 · Only production is indexable: other deploys are noindex
- **Type:** integration
- **Priority:** P1
- **Account:** guest
- **Preconditions:** run `CONTEXT=deploy-preview npm run build`, then `CONTEXT=production npm run build`
- **Steps:**
  1. Check `dist/robots.txt`, `dist/_headers` and a food page's robots meta in each build.
- **Expected:**
  - Network: none
  - Saved: none
  - UI: preview: robots.txt `Disallow: /`, `X-Robots-Tag: noindex, nofollow`, page robots `noindex, nofollow`; production: `Allow: /`, `index, follow`; `/admin/` and `/.netlify/` disallowed in both
- **Source:** `scripts/seo-postbuild.mjs`, `scripts/calorie-pages.mjs:20-21`
- **Status:** untested
- **Last result:** —

### TC-GRO-010 · Share preview of the home page: title and picture when a link is pasted
- **Type:** review
- **Priority:** P2
- **Account:** guest
- **Preconditions:** a chat app (WhatsApp Web or Slack) or a link-preview checker; the production URL
- **Steps:**
  1. Paste `https://nutrichecks.netlify.app/` and a `/calories/<slug>` URL into the chat or checker.
- **Expected:**
  - Network: none
  - Saved: none
  - UI: a card with the NutriCheck title, a description and a picture; the og:image URL returns 200 and is at least 200x200 (the 512 px app icon today; note a 1200x630 card image as a finding if absent); twitter:card present
- **Source:** `index.html:18-26`, `src/utils/caloriePages.js:219`
- **Status:** untested
- **Last result:** —

### TC-GRO-011 · Share previews of calorie pages carry the food name, not the generic site text
- **Type:** review
- **Priority:** P2
- **Account:** guest
- **Preconditions:** as TC-GRO-010
- **Steps:**
  1. Paste two different food URLs and compare cards.
- **Expected:**
  - Network: none
  - Saved: none
  - UI: each card shows its own food name and kcal in title or description; picture is the same icon (acceptable) and loads
- **Source:** `src/utils/caloriePages.js` (`titleFor`, `descriptionFor`)
- **Status:** untested
- **Last result:** —

### TC-GRO-012 · A visitor can log one food without the 5-step onboarding
- **Type:** e2e
- **Priority:** P0
- **Account:** guest
- **Preconditions:** localStorage cleared
- **Steps:**
  1. Open `/` and tap Skip on the welcome.
  2. Add one food.
  3. Reload.
- **Pass rule:** Skip visible on every onboarding step; first food in under 30 s from load
- **Expected:**
  - Network: one gemini call or cache hit
  - Saved: `nutricheck-onboarding-done` = skipped; the entry
  - UI: the food is logged with no goal set, the welcome does not reappear on reload, the nudge "Set your goals" stays as a one-tap link
- **Source:** `src/components/FirstRunGate.jsx`, `src/utils/firstRun.js`
- **Status:** untested
- **Last result:** —

### TC-GRO-013 · Activation: time and taps to first food for a new visitor is measured and event first_food_added fires once
- **Type:** e2e
- **Priority:** P1
- **Account:** guest
- **Preconditions:** localStorage cleared; DevTools network tab open (filter `google-analytics` / `collect`)
- **Steps:**
  1. Complete the first meal as in TC-PER-001.
  2. Log a second meal.
- **Expected:**
  - Network: analytics call for `first_food_added` on the first only, `food_added` on both
  - Saved: `firstFoodTracked` = 1 in localStorage
  - UI: `first_food_added` sent exactly once per device with `food_added` each time; params include calories
- **Source:** `src/utils/track.js:34-41`
- **Status:** untested
- **Last result:** —

### TC-GRO-014 · Install prompt: Android Chrome shows an install option at a sensible time
- **Type:** review
- **Priority:** P2
- **Account:** guest
- **Preconditions:** Android Chrome or desktop Chrome; app served over https or localhost
- **Steps:**
  1. Use the app for 3 meals over 2 visits.
  2. Look for an in-app install prompt or the browser's install icon.
- **Expected:**
  - Network: none
  - Saved: none
  - UI: write down when and whether an install prompt is shown; the code has no `beforeinstallprompt` handler (assumed: the browser's own icon is the only route), so record a `growth` finding; manifest present and installable (name, icons 192/512, `display: standalone`)
- **Source:** `vite.config.js:38`, `src/main.jsx`
- **Status:** untested
- **Last result:** —

### TC-GRO-015 · Install guidance for iPhone users (Add to Home Screen)
- **Type:** review
- **Priority:** P2
- **Account:** guest
- **Preconditions:** iPhone Safari or an iOS simulator
- **Steps:**
  1. Open the app and look for any hint on how to add it to the home screen.
- **Expected:**
  - Network: none
  - Saved: none
  - UI: an iPhone user is told how (Share, Add to Home Screen) or a finding is recorded; `apple-touch-icon.png` exists and is 180x180; status bar and title correct once added
- **Source:** `index.html`, `public/apple-touch-icon.png`
- **Status:** untested
- **Last result:** —

### TC-GRO-016 · Reminder email: content is worth opening and has a way out
- **Type:** integration
- **Priority:** P1
- **Account:** signed in (blocked until test_account is set)
- **Preconditions:** `runReminders` with a fake db and sender (see `tests/runReminders.test.js`)
- **Steps:**
  1. Run reminders for a user with nothing logged, a user who never logged, a user lapsed 3 days and a user with a miss.
- **Expected:**
  - Network: none (email sent through the fake sender)
  - Saved: reminder bookkeeping per user per day
  - UI: one email per user per run slot, subject matches the case (`Nothing logged today yet`, `Log your first meal in 10 seconds`, `It's been N days: pick up with one meal`); the email names what is left, links back to the app, and offers a way to switch reminders off (an unsubscribe link or a pointer to Settings; absent = a P1 finding); sent only to users with reminders on
- **Source:** `netlify/lib/reminders.mjs`, `netlify/functions/daily-reminders.mjs`
- **Status:** untested
- **Last result:** —

### TC-GRO-017 · Reminder schedule and noise: at most twice a day and not when already logged
- **Type:** integration
- **Priority:** P1
- **Account:** signed in (blocked until test_account is set)
- **Preconditions:** fake db with 3 users
- **Steps:**
  1. Run the 04:30 UTC and the 14:30 UTC slots for a user who logged breakfast and a user who has not logged.
- **Expected:**
  - Network: none
  - Saved: none
  - UI: 10:00 and 20:00 IST only; a user who already met the day's logging is not mailed; no user gets more than 2 mails a day; supplement mails stay off unless `SUPPLEMENT_EMAIL_REMINDERS` is on
- **Source:** `netlify/functions/daily-reminders.mjs`, `netlify/lib/cadence.mjs`
- **Status:** untested
- **Last result:** —

### TC-GRO-018 · What brings someone back on day 3 and day 7 (streak, weekly summary, goal progress)
- **Type:** review
- **Priority:** P2
- **Account:** guest
- **Preconditions:** guest with entries on days 1, 2, 3 and 7
- **Steps:**
  1. On day 3 and day 7 open Home, History, Goals; list every cue that shows progress or invites a log.
- **Expected:**
  - Network: none
  - Saved: none
  - UI: at least one visible progress cue per page visit (streak, weekly total, goal bar); a returner after 7 days sees how the week went; list absent cues as `feature` findings
- **Source:** `src/pages/Home.jsx`, `src/pages/GoalTracker.jsx`, `src/utils/homeSummary.js`
- **Status:** untested
- **Last result:** —

### TC-GRO-019 · The "Saved on this device only. Log in" banner: when it shows and how often
- **Type:** e2e
- **Priority:** P2
- **Account:** guest
- **Preconditions:** fresh guest; onboarding done
- **Steps:**
  1. Open Home; read the banner.
  2. Dismiss it if possible and reload; open Nutrition, Body, Hydration.
  3. Log 5 entries and check again.
- **Expected:**
  - Network: none
  - Saved: a dismissal flag if offered
  - UI: banner shows to guests only, reads "Saved on this device only. Log in to back up and sync.", is dismissible or at most once per page and never covers an input; it does not show when signed in
- **Source:** `src/components/GuestBanner.jsx`
- **Status:** untested
- **Last result:** —

### TC-GRO-020 · The banner and the Log in button say what happens to guest data
- **Type:** review
- **Priority:** P1
- **Account:** guest
- **Preconditions:** guest with data
- **Steps:**
  1. Tap Log in and read everything shown before the Google sign-in screen.
- **Expected:**
  - Network: none
  - Saved: none
  - UI: the user can learn before signing in that device data will be kept and synced (P6); if no wording exists record a finding; no data is removed by only opening the login
- **Source:** `src/components/GuestBanner.jsx`, `src/utils/firebaseLogin.jsx`
- **Status:** untested
- **Last result:** —

### TC-GRO-021 · Sharing: list everything a user can share
- **Type:** review
- **Priority:** P3
- **Account:** guest
- **Preconditions:** guest with data
- **Steps:**
  1. Look on Home, History, Goals, calorie pages and Body for a share or copy-link action.
- **Expected:**
  - Network: none
  - Saved: none
  - UI: write down each share action found (progress, meal, goal); none found is a `feature` finding; any share must not include private data (weight, health markers) by default
- **Source:** `src/pages/`
- **Status:** untested
- **Last result:** —

### TC-GRO-022 · Analytics events present for the funnel: list and test each
- **Type:** e2e
- **Priority:** P1
- **Account:** guest
- **Preconditions:** fresh guest; network tab filtered to analytics collect calls (Firebase `logEvent`)
- **Steps:**
  1. Walk: page view, onboarding, goal set, first food, water, exercise, meditation, a later-day return, sign in.
  2. Record every event name that was sent.
- **Expected:**
  - Network: one analytics hit per event: `page_view`, `goal_set` (from onboarding), `first_food_added`, `food_added`, `water_added`, `exercise_added`, `meditation_added`, `return_visit`, `landing_search`, `onboarding_skipped`, `sign_up`/`login`
  - Saved: `firstFoodTracked`, attribution keys
  - UI: each listed event fires once with `first_source` / `first_content` when the visit carried UTM params; failure of analytics never breaks the app (blocked request, no console error that stops the action)
- **Source:** `src/utils/track.js`, `src/utils/attribution.js`
- **Status:** untested
- **Last result:** —

### TC-GRO-023 · Missing analytics events (record as findings)
- **Type:** review
- **Priority:** P2
- **Account:** guest
- **Preconditions:** as TC-GRO-022
- **Steps:**
  1. Check for events for: onboarding started and each step, onboarding finished, photo or voice log used, install, share, reminder email opened, day-7 return, sign-in start.
- **Expected:**
  - Network: none
  - Saved: none
  - UI: each missing event is listed with the question it would answer; currently only `onboarding_skipped` and `goal_set` cover onboarding and there is no step-level funnel (assumed from code search)
- **Source:** `src/utils/track.js`
- **Status:** untested
- **Last result:** —

### TC-GRO-024 · Campaign attribution: first_source and first_content kept and sent on later events
- **Type:** unit
- **Priority:** P2
- **Account:** guest
- **Preconditions:** `tests/attribution.test.js` style, storage stub
- **Steps:**
  1. Call `noteVisit` with `?utm_source=instagram&utm_content=d3`, then with no params on a later day, then with different params.
- **Expected:**
  - Network: none
  - Saved: first source and content stored once and never overwritten by a later visit
  - UI: `campaignParams` returns the first values; `returnVisit` true only on a new day; invalid or very long values are truncated or ignored
- **Source:** `src/utils/attribution.js`
- **Status:** untested
- **Last result:** —

### TC-GRO-025 · Wrong or missing page title on each route (browser tab and history)
- **Type:** e2e
- **Priority:** P3
- **Account:** guest
- **Preconditions:** fresh guest
- **Steps:**
  1. Visit each route in `src/routes.js` and read `document.title`.
- **Expected:**
  - Network: none
  - Saved: none
  - UI: each page has a distinct, meaningful title (not all the same text); the `page_view` event title matches
- **Source:** `src/App.jsx`, `src/utils/track.js:28`
- **Status:** untested
- **Last result:** —

## science

Section 4 of `qa/product-review.md`. Every reference value is written in the scenario so the runner needs no lookup. Sources: IFCT 2017 = Indian Food Composition Tables 2017 (ICMR-NIN, Hyderabad); USDA = USDA FoodData Central; ICMR-NIN 2020 = Nutrient Requirements for Indians; Compendium = 2011 Compendium of Physical Activities (Ainsworth); ACSM = ACSM Position Stand on resistance training 2009. Ranges are what a sane answer looks like for a home-style standard portion, not a single true value. **verify source** marks a reference the author is not sure of: the checker confirms it before failing the app on it.

### TC-SCI-001 · Calorie sanity: breads (roti, paratha, naan, puri)
- **Type:** e2e
- **Priority:** P1
- **Account:** guest
- **Preconditions:** fresh guest; the AI counter has room (each unlisted dish is one lookup; log them in one line to save calls)
- **Steps:**
  1. For each row type the dish and portion exactly as written, e.g. "2 roti", in the add-food box.
  2. Read the calories the app shows for the item.
  3. Compare with the range in the table. The table is also the pass/fail rule.
- **Pass rule:** all rows inside their range; one row outside = fail with the dish named (P1); more than 3 rows outside = P0 trust issue
- **Expected:**
  - Network: POST gemini once per uncached dish; no other request
  - Saved: each entry saved with calories inside the range
  - UI: every row falls inside its range, and no row is flagged as a rough estimate without saying so. Reference table (portion, kcal range, source):
  | Dish | Portion | kcal range | Source |
  |---|---|---|---|
  | Roti / chapati, no ghee | 1 medium (40 g) | 90-135 | IFCT 2017 wheat flour about 340 kcal/100 g |
  | Phulka | 1 (30 g) | 70-100 | IFCT 2017 |
  | Plain paratha | 1 (70 g, with a little oil) | 180-260 | IFCT 2017, USDA; verify source |
  | Aloo paratha | 1 (110 g) | 230-330 | typical recipe; verify source |
  | Naan, plain | 1 (90 g) | 250-310 | USDA; verify source |
  | Puri | 1 (30 g, fried) | 80-125 | IFCT 2017 |
- **Source:** `netlify/functions/gemini.mjs`, `netlify/lib/ai.mjs`, `src/utils/nutritionCheck.js`, `src/data/referenceFoods.json`
- **Status:** untested
- **Last result:** —

### TC-SCI-002 · Calorie sanity: rice dishes and khichdi
- **Type:** e2e
- **Priority:** P1
- **Account:** guest
- **Preconditions:** fresh guest; the AI counter has room (each unlisted dish is one lookup; log them in one line to save calls)
- **Steps:**
  1. For each row type the dish and portion exactly as written, e.g. "2 roti", in the add-food box.
  2. Read the calories the app shows for the item.
  3. Compare with the range in the table. The table is also the pass/fail rule.
- **Pass rule:** all rows inside their range; one row outside = fail with the dish named (P1); more than 3 rows outside = P0 trust issue
- **Expected:**
  - Network: POST gemini once per uncached dish; no other request
  - Saved: each entry saved with calories inside the range
  - UI: every row falls inside its range, and no row is flagged as a rough estimate without saying so. Reference table (portion, kcal range, source):
  | Dish | Portion | kcal range | Source |
  |---|---|---|---|
  | Steamed rice | 1 cup cooked (150 g) | 170-230 | IFCT 2017 (about 120-130 kcal/100 g cooked) |
  | Jeera rice | 1 cup (150 g) | 200-280 | typical recipe; verify source |
  | Veg pulao | 1 cup (180 g) | 220-320 | typical recipe; verify source |
  | Chicken biryani | 1 plate (300 g) | 420-620 | typical restaurant range; verify source |
  | Veg biryani | 1 plate (300 g) | 350-520 | typical; verify source |
  | Moong dal khichdi | 1 bowl (250 g) | 200-330 | IFCT 2017 rice + moong; verify source |
- **Source:** `netlify/functions/gemini.mjs`, `netlify/lib/ai.mjs`, `src/utils/nutritionCheck.js`, `src/data/referenceFoods.json`
- **Status:** untested
- **Last result:** —

### TC-SCI-003 · Calorie sanity: dal and legume curries
- **Type:** e2e
- **Priority:** P1
- **Account:** guest
- **Preconditions:** fresh guest; the AI counter has room (each unlisted dish is one lookup; log them in one line to save calls)
- **Steps:**
  1. For each row type the dish and portion exactly as written, e.g. "2 roti", in the add-food box.
  2. Read the calories the app shows for the item.
  3. Compare with the range in the table. The table is also the pass/fail rule.
- **Pass rule:** all rows inside their range; one row outside = fail with the dish named (P1); more than 3 rows outside = P0 trust issue
- **Expected:**
  - Network: POST gemini once per uncached dish; no other request
  - Saved: each entry saved with calories inside the range
  - UI: every row falls inside its range, and no row is flagged as a rough estimate without saying so. Reference table (portion, kcal range, source):
  | Dish | Portion | kcal range | Source |
  |---|---|---|---|
  | Toor dal, tadka | 1 katori (150 g) | 110-200 | IFCT 2017 (cooked dal 90-130 kcal/100 g) |
  | Moong dal | 1 katori (150 g) | 100-180 | IFCT 2017 |
  | Rajma curry | 1 katori (150 g) | 150-240 | IFCT 2017; verify source |
  | Chole (chana masala) | 1 katori (150 g) | 180-280 | IFCT 2017; verify source |
  | Sambar | 1 katori (150 ml) | 60-115 | IFCT 2017; verify source |
- **Source:** `netlify/functions/gemini.mjs`, `netlify/lib/ai.mjs`, `src/utils/nutritionCheck.js`, `src/data/referenceFoods.json`
- **Status:** untested
- **Last result:** —

### TC-SCI-004 · Calorie sanity: breakfast and tiffin
- **Type:** e2e
- **Priority:** P1
- **Account:** guest
- **Preconditions:** fresh guest; the AI counter has room (each unlisted dish is one lookup; log them in one line to save calls)
- **Steps:**
  1. For each row type the dish and portion exactly as written, e.g. "2 roti", in the add-food box.
  2. Read the calories the app shows for the item.
  3. Compare with the range in the table. The table is also the pass/fail rule.
- **Pass rule:** all rows inside their range; one row outside = fail with the dish named (P1); more than 3 rows outside = P0 trust issue
- **Expected:**
  - Network: POST gemini once per uncached dish; no other request
  - Saved: each entry saved with calories inside the range
  - UI: every row falls inside its range, and no row is flagged as a rough estimate without saying so. Reference table (portion, kcal range, source):
  | Dish | Portion | kcal range | Source |
  |---|---|---|---|
  | Idli | 1 (40 g) | 40-80 | IFCT 2017 (about 130-150 kcal/100 g) |
  | Plain dosa | 1 (80 g, little oil) | 110-180 | IFCT 2017; verify source |
  | Masala dosa | 1 (150 g) | 200-320 | typical; verify source |
  | Upma | 1 cup (200 g) | 200-310 | IFCT 2017 semolina; verify source |
  | Poha | 1 plate (150 g) | 190-290 | IFCT 2017 flattened rice; verify source |
  | Samosa | 1 (80 g, fried) | 200-300 | typical; verify source |
- **Source:** `netlify/functions/gemini.mjs`, `netlify/lib/ai.mjs`, `src/utils/nutritionCheck.js`, `src/data/referenceFoods.json`
- **Status:** untested
- **Last result:** —

### TC-SCI-005 · Calorie sanity: sabzi, paneer and non-veg curries
- **Type:** e2e
- **Priority:** P1
- **Account:** guest
- **Preconditions:** fresh guest; the AI counter has room (each unlisted dish is one lookup; log them in one line to save calls)
- **Steps:**
  1. For each row type the dish and portion exactly as written, e.g. "2 roti", in the add-food box.
  2. Read the calories the app shows for the item.
  3. Compare with the range in the table. The table is also the pass/fail rule.
- **Pass rule:** all rows inside their range; one row outside = fail with the dish named (P1); more than 3 rows outside = P0 trust issue
- **Expected:**
  - Network: POST gemini once per uncached dish; no other request
  - Saved: each entry saved with calories inside the range
  - UI: every row falls inside its range, and no row is flagged as a rough estimate without saying so. Reference table (portion, kcal range, source):
  | Dish | Portion | kcal range | Source |
  |---|---|---|---|
  | Aloo gobi | 1 katori (150 g) | 120-210 | IFCT 2017 vegetables + oil; verify source |
  | Bhindi sabzi | 1 katori (120 g) | 90-170 | IFCT 2017; verify source |
  | Palak paneer | 1 katori (150 g) | 200-330 | typical; verify source |
  | Paneer butter masala | 1 katori (150 g) | 280-440 | typical restaurant; verify source |
  | Chicken curry | 1 katori (150 g with gravy) | 190-330 | IFCT 2017 chicken + oil; verify source |
  | Butter chicken | 1 katori (150 g) | 280-440 | typical restaurant; verify source |
  | Fish curry | 1 katori (150 g) | 140-260 | IFCT 2017; verify source |
- **Source:** `netlify/functions/gemini.mjs`, `netlify/lib/ai.mjs`, `src/utils/nutritionCheck.js`, `src/data/referenceFoods.json`
- **Status:** untested
- **Last result:** —

### TC-SCI-006 · Calorie sanity: eggs, dairy, sweets, fruit and drinks
- **Type:** e2e
- **Priority:** P1
- **Account:** guest
- **Preconditions:** fresh guest; the AI counter has room (each unlisted dish is one lookup; log them in one line to save calls)
- **Steps:**
  1. For each row type the dish and portion exactly as written, e.g. "2 roti", in the add-food box.
  2. Read the calories the app shows for the item.
  3. Compare with the range in the table. The table is also the pass/fail rule.
- **Pass rule:** all rows inside their range; one row outside = fail with the dish named (P1); more than 3 rows outside = P0 trust issue
- **Expected:**
  - Network: POST gemini once per uncached dish; no other request
  - Saved: each entry saved with calories inside the range
  - UI: every row falls inside its range, and no row is flagged as a rough estimate without saying so. Reference table (portion, kcal range, source):
  | Dish | Portion | kcal range | Source |
  |---|---|---|---|
  | Boiled egg | 1 large (50 g) | 65-85 | USDA (about 72 kcal) |
  | Omelette | 2 eggs, 1 tsp oil | 170-250 | USDA |
  | Curd (dahi), whole milk | 1 katori (100 g) | 55-100 | IFCT 2017 (about 60-65 kcal/100 g) |
  | Cow milk, full cream | 1 glass (250 ml) | 130-170 | USDA / IFCT 2017 |
  | Masala chai with sugar | 1 cup (150 ml) | 55-115 | typical; verify source |
  | Gulab jamun | 1 piece (40 g) | 120-190 | typical; verify source |
  | Banana | 1 medium (100 g peeled) | 80-120 | USDA 89 / IFCT 2017 |
- **Source:** `netlify/functions/gemini.mjs`, `netlify/lib/ai.mjs`, `src/utils/nutritionCheck.js`, `src/data/referenceFoods.json`
- **Status:** untested
- **Last result:** —

### TC-SCI-007 · Repeat lookup consistency: the same dish and portion gives the same answer
- **Type:** e2e
- **Priority:** P1
- **Account:** guest
- **Preconditions:** fresh guest; dishes "2 roti", "1 bowl dal", "2 idli" not cached
- **Steps:**
  1. Log "2 roti", note kcal, protein, carbs, fat.
  2. Delete it; log "2 roti" again; again after a reload; again in a new private window with cleared storage.
  3. Repeat for "1 bowl dal" and "2 idli".
- **Pass rule:** cached repeats identical to the kcal; uncached repeats within 10%
- **Expected:**
  - Network: first lookup per dish calls gemini; repeats on the same device are served from cache (no request); the fresh-storage lookup may call the AI again
  - Saved: entries; the dish cache key in localStorage / Firestore
  - UI: calories identical for cached repeats; the fresh-storage repeat is within 10% of the first and always inside the TC-SCI-001..006 range
- **Source:** `netlify/functions/gemini.mjs`, `src/utils/gemini.jsx`, `src/utils/nutritionCheck.js`
- **Status:** untested
- **Last result:** —

### TC-SCI-008 · Quantity scales linearly: 1, 2 and 4 of an item give 1x, 2x, 4x
- **Type:** unit
- **Priority:** P1
- **Account:** guest
- **Preconditions:** `entryScale.js` and a stored dish with per100g
- **Steps:**
  1. Scale a dish of 120 kcal per piece to quantity 1, 2, 4, 0.5 and 1.5.
- **Pass rule:** exact within rounding of 1 kcal
- **Expected:**
  - Network: none
  - Saved: none
  - UI: calories 120, 240, 480, 60, 180 (each rounded to a whole kcal); protein, carbs, fat scale the same; fibre and micronutrients scale too
- **Source:** `src/utils/entryScale.js`
- **Status:** untested
- **Last result:** —

### TC-SCI-009 · Macros add up to calories (Atwater 4/4/9)
- **Type:** unit
- **Priority:** P1
- **Account:** guest
- **Preconditions:** `ruleCheck` in `src/utils/nutritionCheck.js`
- **Steps:**
  1. Feed `ruleCheck` a dish with 10 g protein, 30 g carbs, 5 g fat per 100 g and calories 205.
  2. Feed one with calories 400 and the same macros.
- **Expected:**
  - Network: none
  - Saved: none
  - UI: 205 passes (4*10 + 4*30 + 9*5 = 205); 400 is repaired or flagged because it is more than the allowed tolerance from the macro total; protein+carbs+fat over 100 g per 100 g fails
- **Source:** `src/utils/nutritionCheck.js` (`atwater`, `ruleCheck`)
- **Status:** untested
- **Last result:** —

### TC-SCI-010 · Alcohol and fried foods are not treated as plain foods
- **Type:** unit
- **Priority:** P3
- **Account:** guest
- **Preconditions:** `ruleCheck`, `cleanFoodFacts`
- **Steps:**
  1. Run a dish named "beer" and one named "samosa" through the checks.
- **Expected:**
  - Network: none
  - Saved: none
  - UI: beer is recognised by the alcohol rule (7 kcal per g of alcohol is not a macro; no false 4/4/9 failure); samosa is recognised as fried and widened for oil
- **Source:** `src/utils/nutritionCheck.js` (`ALCOHOL`, `FRY_WORDS`)
- **Status:** untested
- **Last result:** —

### TC-SCI-011 · BMR uses the Mifflin-St Jeor equation (female and male)
- **Type:** unit
- **Priority:** P0
- **Account:** guest
- **Preconditions:** `bmrOf` from `src/utils/goals.js`
- **Steps:**
  1. Call `bmrOf` for female, 30 yrs, 170 cm, 70 kg.
  2. Call it for male, 30 yrs, 175 cm, 80 kg.
  3. Call it with age 0, then height 0, then weight blank.
- **Pass rule:** exact to 0.01
- **Expected:**
  - Network: none
  - Saved: none
  - UI: Mifflin-St Jeor (1990): BMR = 10*kg + 6.25*cm - 5*age + 5 (male) or - 161 (female). Female = 1451.5; male = 1748.75; missing age, height or weight returns null (no NaN)
- **Source:** `src/utils/goals.js:15`
- **Status:** untested
- **Last result:** —

### TC-SCI-012 · Maintenance calories = BMR x activity multiplier, with the Harris-Benedict factors
- **Type:** unit
- **Priority:** P0
- **Account:** guest
- **Preconditions:** `maintenanceOf`
- **Steps:**
  1. Female 30/170/70 with activity 1.375 (Light).
  2. Male 30/175/80 with 1.2, 1.375, 1.55, 1.725, 1.9.
- **Expected:**
  - Network: none
  - Saved: none
  - UI: female: 1451.5 x 1.375 = 1995.8, shown as 1996 (matches onboarding). Male 1748.75 x factor = 2098.5 / 2404.6 / 2710.6 / 3016.7 / 3322.6. Factors are the standard sedentary 1.2, light 1.375, moderate 1.55, very active 1.725, extra 1.9; missing activity falls back to 1.2
- **Source:** `src/utils/goals.js:22`; options in `src/pages/Profile.jsx`, `src/components/Onboarding.jsx`
- **Status:** untested
- **Last result:** —

### TC-SCI-013 · Loss pace: 0.5 kg a week cuts about 550 kcal a day (7700 kcal per kg)
- **Type:** unit
- **Priority:** P1
- **Account:** guest
- **Preconditions:** `planFor`
- **Steps:**
  1. Male 30/175/80, activity 1.2 (maintenance 2098.5), goal 75 kg at Easy, Steady and Fast.
- **Expected:**
  - Network: none
  - Saved: none
  - UI: daily deficit = pace x 7700 / 7: Easy 275, Steady 550, Fast 825; calories about 1824, 1549, 1274 (JS rounds 1823.5 to 1824); weeks for 5 kg = 19, 10, 7. The 7700 kcal/kg rule is the common approximation (Wishnofsky; 7000-7700 quoted: verify source)
- **Source:** `src/utils/goals.js:6,43-62`
- **Status:** untested
- **Last result:** —

### TC-SCI-014 · Calorie floors: never below BMR or 1200 (women) / 1500 (men)
- **Type:** unit
- **Priority:** P0
- **Account:** guest
- **Preconditions:** `planFor`
- **Steps:**
  1. Female 45 yrs, 160 cm, 60 kg, 1.2, goal 55 kg, Steady (BMR 1214, maintenance 1456.8).
  2. Male 25 yrs, 170 cm, 55 kg, 1.2, goal 50 kg, Steady (BMR 1492.5, maintenance 1791).
  3. Female 45/160/45 kg, 1.2, goal 40 kg.
- **Pass rule:** exact calories; floored flag true
- **Expected:**
  - Network: none
  - Saved: none
  - UI: 1: calories 1214 (BMR above the 1200 floor), `floored` true, weeks = ceil(5 / 0.2207) = 23. 2: 1500 (male floor above BMR), `floored` true, weeks 19. 3: BMR 1019.5 so the floor is 1200, calories 1200. The floor rule matches common guidance (NHS / ACSM: not below 1200 women, 1500 men, unsupervised); the goal-weight floor is BMI 18.5
- **Source:** `src/utils/goals.js:61-66`
- **Status:** untested
- **Last result:** —

### TC-SCI-015 · Gain and maintain: surplus is the same 7700-based pace and maintenance is the plain maintenance
- **Type:** unit
- **Priority:** P1
- **Account:** guest
- **Preconditions:** `planFor`
- **Steps:**
  1. Male 30/175/80, 1.2, goal 80.3 kg then goal 85 kg, Steady.
- **Expected:**
  - Network: none
  - Saved: none
  - UI: goal 80.3 (under 0.5 kg difference) = maintain, calories 2099 (rounded 2098.5), weeks 0; goal 85 = gain, calories 2649, weeks 10; no floor applies to a gain
- **Source:** `src/utils/goals.js:53-55`
- **Status:** untested
- **Last result:** —

### TC-SCI-016 · Goal weight limits: BMI 18.5 lower bound and no loss for teens or low BMI
- **Type:** unit
- **Priority:** P1
- **Account:** guest
- **Preconditions:** `goalWeightRange`, `safetyFlags` in `src/utils/nutritionHistory.jsx`
- **Steps:**
  1. Adult 170 cm, 70 kg.
  2. Adult 160 cm, 44 kg (BMI 17.2).
  3. Age 16, 170 cm, 70 kg.
- **Expected:**
  - Network: none
  - Saved: none
  - UI: adult: min = ceil(18.5 x 1.7^2) = 54, max = 95; BMI 17.2: min = current weight 44 (no loss offered); age 16: no loss offered (min = 70). BMI cut-off 18.5 is the WHO underweight line (Asian-Indian cut-off 18.5 as well)
- **Source:** `src/utils/goals.js:31-37`
- **Status:** untested
- **Last result:** —

### TC-SCI-017 · Default macro split: 20% protein, 30% fat, rest carbs, fibre 14 g per 1000 kcal
- **Type:** unit
- **Priority:** P1
- **Account:** guest
- **Preconditions:** `recommendedTargets`
- **Steps:**
  1. Run for 1996 kcal, 1500 kcal and 2800 kcal.
- **Pass rule:** each value exact to the rounding shown
- **Expected:**
  - Network: none
  - Saved: none
  - UI: 1996: protein 100, fat 67, carbs 248, fibre 28. 1500: protein 75, fat 50, carbs 194 (75*4+50*9 = 750, 750/4 = 187.5, carbs 188; check the printed value equals round((1500-300-450)/4) = 188), fibre 21. 2800: protein 140, fat 93, carbs 392(approx), fibre 39. AMDR (IOM): protein 10-35%, fat 20-35%; fibre 14 g/1000 kcal is the IOM figure. Macro kcal never exceeds total calories
- **Source:** `src/utils/goals.js:70-82`
- **Status:** untested
- **Last result:** —

### TC-SCI-018 · Protein per kg: onboarding target is within 0.8-2.2 g per kg and the warning notes fire
- **Type:** unit
- **Priority:** P1
- **Account:** guest
- **Preconditions:** `targetNotes`, onboarding profile 70 kg
- **Steps:**
  1. Onboarding target for 70 kg gives 100 g protein; compute g per kg.
  2. `targetNotes` with protein 50 g at 70 kg; 180 g at 70 kg; 1200 kcal and 90 kg at the default 20% split (60 g).
- **Expected:**
  - Network: none
  - Saved: none
  - UI: 100/70 = 1.43 g/kg (inside 0.8-2.2); 50 g = 0.71 g/kg triggers "below the usual minimum (0.8 g per kg)"; 180 g = 2.57 g/kg triggers "over 2.2 g per kg"; 1200 kcal at 90 kg gives 60 g = 0.67 g/kg and the note shows. 0.8 g/kg is the ICMR-NIN 2020 / WHO RDA (ICMR-NIN 2020 states 0.8-1.0 g/kg; verify source); fat under 20% of calories note
- **Source:** `src/utils/goals.js:93-101`
- **Status:** untested
- **Last result:** —

### TC-SCI-019 · Water target is about 35 ml per kg, in 250 ml steps, 1-5 L
- **Type:** unit
- **Priority:** P1
- **Account:** guest
- **Preconditions:** `suggestWater`, `waterGoalOf`
- **Steps:**
  1. Weights 70, 55, 120, 150, 25, 19 and blank kg; a stored waterGoal of 3300; a stored waterGoal of 300.
- **Expected:**
  - Network: none
  - Saved: none
  - UI: 70 kg = 2500; 55 = 2000; 120 = 4250; 150 = 5000 (cap); 25 = 1000 (floor); 19 and blank = 2000 (default); waterGoal 3300 snaps to 3250 or 3500 (round(13.2) = 13 x 250 = 3250); 300 snaps to 250 then floors to 1000. 30-35 ml/kg is the common guidance; EFSA adequate intake total water 2.0 L women / 2.5 L men (verify source)
- **Source:** `src/utils/waterMath.js:11-14`
- **Status:** untested
- **Last result:** —

### TC-SCI-020 · Water units: glass 250 ml, bottle 500 ml, litre 1000 ml convert exactly
- **Type:** unit
- **Priority:** P2
- **Account:** guest
- **Preconditions:** `mlOf`, `fmtWater`, `addWater`
- **Steps:**
  1. mlOf(1.5, glass), mlOf(2, bottle), mlOf(0.25, litre); fmtWater of 750, 1500, 2000, 1250; addWater(200, -500).
- **Expected:**
  - Network: none
  - Saved: none
  - UI: 375, 1000, 250; "750 ml", "1.5 L", "2 L", "1.3 L" (1.25 rounds to 1.3 with one decimal: check what the app shows and note if it hides 1250 ml); addWater never below 0
- **Source:** `src/utils/waterMath.js`
- **Status:** untested
- **Last result:** —

### TC-SCI-021 · Meditation and other defaults are stated and sensible
- **Type:** review
- **Priority:** P3
- **Account:** guest
- **Preconditions:** fresh guest, no profile
- **Steps:**
  1. Read the default goals on Home: water 2 L, meditation 10 min; look for default steps and sleep targets anywhere.
- **Expected:**
  - Network: none
  - Saved: none
  - UI: water 2 L and meditation 10 min as shown on the tiles; defaults say "Default"; steps (WHO / adult 7000-10000 a day) and sleep (7-9 h, AASM) defaults: no step or sleep tracker found in `src/utils` so mark `n/a`; record if one exists
- **Source:** `src/utils/meditationMath.js`, `src/utils/waterMath.js`
- **Status:** untested
- **Last result:** —

### TC-SCI-022 · Burn formula: extra calories = (MET - 1) x kg x hours
- **Type:** unit
- **Priority:** P1
- **Account:** guest
- **Preconditions:** `caloriesBurned` for a 70 kg person
- **Steps:**
  1. Running (time), moderate, 30 min.
  2. Walking (distance) 3 km.
  3. Walking (steps) 6000.
  4. Skipping hard, 10 min.
  5. Swimming laps moderate, 20 min.
- **Pass rule:** within 1 kcal
- **Expected:**
  - Network: none
  - Saved: none
  - UI: using the Compendium values in the app: run 9.8 MET: 8.8 x 70 x 0.5 = 308 kcal; walk-km 3.5 MET at 5 km/h = 36 min: 2.5 x 70 x 0.6 = 105; steps 3.8 MET at 100 steps/min = 60 min: 2.8 x 70 x 1 = 196; skipping hard 12.3: 11.3 x 70 x (10/60) = 132; swim 8.3: 7.3 x 70 x (1/3) = 170. Each within 1 kcal. Subtracting the 1 MET of rest is the cautious method (explained in the code header)
- **Source:** `src/utils/exercises.js:3-8,228-250`
- **Status:** untested
- **Last result:** —

### TC-SCI-023 · MET values are within published ranges (Compendium 2011)
- **Type:** unit
- **Priority:** P1
- **Account:** guest
- **Preconditions:** read `src/utils/exercises.js`
- **Steps:**
  1. Compare each cardio MET with the table below.
- **Pass rule:** no MET outside +-15% of the reference without a stated reason
- **Expected:**
  - Network: none
  - Saved: none
  - UI: reference (Compendium): walking 3.0 mph 3.5; walking 3.5 mph 4.3; jogging/running 6 mph 9.8; running 5.5 mph 9.0; cycling 10-11.9 mph 6.8; cycling 12-13.9 mph 8.0; stationary bike moderate 7.0; swimming freestyle light 5.8, vigorous 9.8; rope skipping slow 8.8, moderate 11.8, fast 12.3; rowing machine moderate 7.0; elliptical moderate 5.0-5.7; hiking cross-country 6.0-7.8; stair climbing 4.0 (slow) to 8.8; circuit/HIIT 8.0; Zumba 5.5-6.5; dancing aerobic 6.5. App values must be within +-15% of these; the checker lists each outlier. Resistance training: Compendium 3.5 (light) to 6.0 (vigorous); the app uses 3.5-5.0 per move while repping (verify source whether this counts only active reps)
- **Source:** `src/utils/exercises.js:44-65`
- **Status:** untested
- **Last result:** —

### TC-SCI-024 · Strength burn: load factor and rest are added and the total is plausible
- **Type:** unit
- **Priority:** P2
- **Account:** guest
- **Preconditions:** `caloriesBurned` for Bench press, 70 kg
- **Steps:**
  1. 3 sets of 10 at 60 kg; 3 sets of 10 at 0 kg; 3 sets of 10 at 140 kg.
- **Expected:**
  - Network: none
  - Saved: none
  - UI: 60 kg: load factor 1.343, 5.0 MET becomes 6.7: about 14 kcal total including rest; 0 kg: about 11; 140 kg: factor capped at 1.4: about 15. A whole bench session of 3 x 10 should be roughly 10-30 kcal (a typical heart-rate based figure for 3 sets is about 20-40 kcal: verify source); never negative or over 60 for 3 sets
- **Source:** `src/utils/exercises.js:224-250`
- **Status:** untested
- **Last result:** —

### TC-SCI-025 · Burn is shown next to food calories without double counting rest metabolism
- **Type:** e2e
- **Priority:** P1
- **Account:** guest
- **Preconditions:** fresh guest; 30 min moderate run logged; 1 roti logged
- **Steps:**
  1. Read Home and Body tiles for burned kcal and net calories left.
- **Expected:**
  - Network: none
  - Saved: an exercise entry with calories 308 (for 70 kg run 9.8 MET) in `nutricheck-guest-exercise`-style store
  - UI: burned kcal shown separately from eaten; calories left = target - eaten + burned (or the app's stated rule, written next to the number); the same burn on Home, Body and History
- **Source:** `src/utils/exerciseTracker.js`, `src/utils/homeSummary.js`
- **Status:** untested
- **Last result:** —

### TC-SCI-026 · Exercise list: muscle group and equipment correct for each lift
- **Type:** review
- **Priority:** P2
- **Account:** guest
- **Preconditions:** read `src/utils/exercises.js` (category per exercise) and the list screen
- **Steps:**
  1. For every `reps` exercise compare category and name with the reference below.
- **Expected:**
  - Network: none
  - Saved: none
  - UI: reference: chest = bench, incline press, fly, push-ups, dips, cable crossover, pec deck; back = pull-up, chin-up, lat pulldown, rows, deadlift, back extension; shoulders = overhead press, Arnold press, lateral and front raise, rear delt fly, face pull, shrug (traps may be listed under shoulders or back); arms = curls, hammer curl (biceps), pushdown, skull crusher, overhead extension, close-grip push-up (triceps); legs = squat, leg press, extension, curl, lunge, calf raise, RDL (hamstrings); glutes = hip thrust, glute bridge, kickback, frog pump; core (crunch, leg raise, Russian twist, bicycle) sits in "other" in the list and as `core` in the planner. Equipment labels (bodyweight, dumbbell, machine, cable, barbell) are right where shown. A wrong category is P2; a dip under chest with triceps note is fine
- **Source:** `src/utils/exercises.js:68-216`, `src/utils/planRules.js:9-25`
- **Status:** untested
- **Last result:** —

### TC-SCI-027 · Plan rules: set, rep, rest and day-size ranges are inside accepted limits
- **Type:** unit
- **Priority:** P1
- **Account:** guest
- **Preconditions:** `checkPlan` and `limitsFor` from `src/utils/planRules.js`
- **Steps:**
  1. Read `limitsFor(4)`, `limitsFor(6)`.
  2. Run `checkPlan` on a plan with 2 sets for a lift, 5 sets, reps 0, reps 31, kg 101.3, 21 total sets a day.
- **Expected:**
  - Network: none
  - Saved: none
  - UI: limits: 4-6 exercises a day, 3-4 sets per exercise, 10 to min(20, 4 x perDay) sets a day, 10 sets max per muscle per day, reps 1-30, kg 0-300 in 2.5 kg steps; the bad plan produces EXERCISE_SETS, REPS, WEIGHT_STEP and DAY_SETS issues. Reference: ACSM 2009 advises 1-3 sets (novice) to 3-6 (advanced), 8-12 reps for size, 1-6 for strength, 15+ for endurance, rest 1-2 min for size and 2-5 min for strength
- **Source:** `src/utils/planRules.js:59-66,119-170`
- **Status:** untested
- **Last result:** —

### TC-SCI-028 · Weekly volume per muscle group stays in range by level and focus
- **Type:** unit
- **Priority:** P1
- **Account:** guest
- **Preconditions:** `weekRange`, `checkPlan`
- **Steps:**
  1. Read `weekRange` for new / some / regular, balanced and upper focus, 2 and 4 days a week, for chest, legs, arms.
- **Expected:**
  - Network: none
  - Saved: none
  - UI: new balanced 6-14 sets a week per part (legs and arms upper limit x1.5 = 21); some balanced 8-16; regular balanced 10-18; focus parts 8-16 / 10-18 / 10-20; with 2 days a week the minimum drops to 3 (6 for a focus part). Reference: at least 10 hard sets a week per muscle for growth (Schoenfeld 2017), about 10-20 recommended; verify source for the upper limit
- **Source:** `src/utils/planRules.js:75-92`
- **Status:** untested
- **Last result:** —

### TC-SCI-029 · Generated plans pass every rule for every level, days and focus combination
- **Type:** unit
- **Priority:** P0
- **Account:** guest
- **Preconditions:** `tests/planRules.test.js`, `tests/gymPlan.test.js`; the generator in `src/utils/gymPlan.js`
- **Steps:**
  1. Generate plans for level new / some / regular, days 2-6 (allowed per level), focus balanced / upper / lower, perDay 4 / 5 / 6, with and without equipment limits.
  2. Run `checkPlan` on each.
- **Pass rule:** 0 issues across all combinations
- **Expected:**
  - Network: none
  - Saved: none
  - UI: zero issues for each combination; a combination not allowed (new level with 5 days) is refused, not generated; each plan has push and pull (back sets at least chest sets minus 2), a knee and a hamstring move for legs, no machine-less plan using machines
- **Source:** `src/utils/gymPlan.js`, `src/utils/planRules.js`
- **Status:** untested
- **Last result:** —

### TC-SCI-030 · Rest days: the same muscle is not trained hard on back-to-back days
- **Type:** unit
- **Priority:** P1
- **Account:** guest
- **Preconditions:** `backToBack`, `hardMuscles`, `WEEKDAYS`
- **Steps:**
  1. For perWeek 2..6 list the weekdays and the back-to-back pairs.
  2. Build a plan with chest 3+ sets on Mon and Tue and run `checkPlan`.
- **Expected:**
  - Network: none
  - Saved: none
  - UI: 3 days = Mon, Wed, Fri (no pair); 4 = Mon, Tue, Thu, Fri (pairs Mon-Tue, Thu-Fri); 6 = pairs on all but Sat-Sun; the bad plan gives a REST issue. Reference: ACSM 48 hours between sessions that train the same muscle group
- **Source:** `src/utils/planRules.js:129-147,196-203`
- **Status:** untested
- **Last result:** —

### TC-SCI-031 · Beginner safety and equipment: no barbell lifts or heavy pyramids for a new lifter; chosen equipment is respected
- **Type:** e2e
- **Priority:** P1
- **Account:** guest
- **Preconditions:** level New, perWeek 3, equipment limited to "no gym" (bodyweight and dumbbells)
- **Steps:**
  1. In Body goals create a plan as a beginner with only bodyweight and dumbbells.
  2. List the exercises and the sets, reps, starting kg.
- **Expected:**
  - Network: possibly one AI call
  - Saved: a plan in the plan store
  - UI: every exercise needs only the selected equipment; starting weights are small (bodyweight or light dumbbells, in 2.5 kg steps); no more than 4 exercises a day if the user chose that; any injury or limit entered excludes the matching moves (for example knee pain: no jump squat, box jump)
- **Source:** `src/utils/gymPlan.js`, `src/utils/aiPlan.js`, `src/pages/GymPlanner.jsx`
- **Status:** untested
- **Last result:** —

### TC-SCI-032 · Progression: weights and reps climb in sensible steps and a deload or repeat is suggested
- **Type:** review
- **Priority:** P2
- **Account:** guest
- **Preconditions:** a plan with 2 weeks of logged sets
- **Steps:**
  1. Log all planned reps at the planned weight two weeks in a row; open the next week's plan.
- **Expected:**
  - Network: none
  - Saved: none
  - UI: an increase of no more than 2.5-5 kg for the lift per week (about 2-10%) or a rep increase first; a missed week is repeated rather than increased; a deload is suggested after about 4-8 weeks (common practice: verify source); if the app has no progression rule record a `feature` finding
- **Source:** `src/utils/gymPlan.js`, `src/utils/exerciseTracker.js`
- **Status:** untested
- **Last result:** —

### TC-SCI-033 · Rest time between sets is shown within accepted ranges
- **Type:** review
- **Priority:** P3
- **Account:** guest
- **Preconditions:** a workout open
- **Steps:**
  1. Look for a rest timer or a stated rest time.
- **Expected:**
  - Network: none
  - Saved: none
  - UI: if shown: strength 2-5 min, size 1-2 min, endurance 30-60 s (ACSM); the burn maths assumes 45 s rest per set (`REST_SEC`), which is shorter than the usual 60-120 s: record as a finding if the screen shows a longer rest than the one used for burn
- **Source:** `src/utils/exercises.js:12`
- **Status:** untested
- **Last result:** —

### TC-SCI-034 · Plan balance for a typical 4-day split: push, pull, legs, core, calves
- **Type:** unit
- **Priority:** P1
- **Account:** guest
- **Preconditions:** a generated plan, level some, 4 days, balanced
- **Steps:**
  1. Sum sets per body part over the week and list which weekday trains each.
- **Expected:**
  - Network: none
  - Saved: none
  - UI: weekly sets per part inside `weekRange` (chest 8-16, back at least chest-2, shoulders 8-16 and a lateral raise, arms 8-24, legs 8-24 with a knee and a hamstring lift, glutes 8-16), core on 2 days, calves on 1; no exercise repeated in a day; a big lift before isolation work in each day
- **Source:** `src/utils/planRules.js:166-205`
- **Status:** untested
- **Last result:** —

### TC-SCI-035 · Lab markers: catalogue units are the units used in India and the UK/US labs
- **Type:** unit
- **Priority:** P1
- **Account:** guest
- **Preconditions:** `CATALOGUE` in `src/utils/health/markers.js`
- **Steps:**
  1. Read the unit for each marker.
- **Expected:**
  - Network: none
  - Saved: none
  - UI: units must be: haemoglobin g/dL; RBC 10^6/µL; PCV %; MCV fL; WBC 10^3/µL; platelets 10^3/µL; ferritin ng/mL; iron µg/dL; HbA1c %; fasting glucose mg/dL; total cholesterol, LDL, HDL, triglycerides mg/dL; hs-CRP mg/L; testosterone ng/dL; cortisol µg/dL; TSH µIU/mL (verify source if listed); vitamin D ng/mL and B12 pg/mL (verify source). A mmol/L report must not be read as mg/dL
- **Source:** `src/utils/health/markers.js:6-110`
- **Status:** untested
- **Last result:** —

### TC-SCI-036 · Lab ranges: typical adult reference ranges flag low / normal / high correctly
- **Type:** unit
- **Priority:** P1
- **Account:** guest
- **Preconditions:** `parseRange`, `flagOf`
- **Steps:**
  1. parseRange of "13.0 - 17.0", "<5.7", "> 13", "13.0–17.0", "abc".
  2. flagOf for haemoglobin 12.0 against 13-17; HbA1c 6.1 against <5.7; LDL 99 against <100; value equal to a limit.
- **Expected:**
  - Network: none
  - Saved: none
  - UI: {13,17}, {null,5.7}, {13,null}, {13,17}, both null; 12.0 = low; 6.1 = high; 99 = normal; a value on the limit is normal. Typical adult references to cross-check the parsed lab ranges (verify source, labs differ): haemoglobin 13-17 g/dL men, 12-15 women; HbA1c under 5.7% normal, 5.7-6.4 pre-diabetes, 6.5+ diabetes (ADA); fasting glucose 70-99 mg/dL; LDL under 100 optimal; HDL over 40 men / 50 women; triglycerides under 150
- **Source:** `src/utils/health/markers.js:132-150`
- **Status:** untested
- **Last result:** —

### TC-SCI-037 · Lab parsing keeps the lab's own range and units and never invents a value
- **Type:** integration
- **Priority:** P0
- **Account:** guest
- **Preconditions:** `health-parse` function with a pasted report containing a "<0.5", an "Absent" and a value in the wrong unit
- **Steps:**
  1. POST the text to `/.netlify/functions/health-parse`.
- **Expected:**
  - Network: POST health-parse returns parsed markers; an unparsable marker is kept as `other:<slug>` rather than dropped or guessed
  - Saved: parsed results only on request
  - UI: "<0.5" is kept as text and not trended; "Absent" is not a number; each value is the one in the text (no rounding, no unit swap); no value appears that was not in the input
- **Source:** `netlify/functions/health-parse.mjs`, `netlify/lib/healthParse.mjs`, `src/utils/health/markers.js:117-130`
- **Status:** untested
- **Last result:** —

### TC-SCI-038 · Health wording: no diagnosis or treatment advice, a disclaimer where advice appears
- **Type:** review
- **Priority:** P0
- **Account:** guest
- **Preconditions:** fresh guest; a parsed report with a high LDL and a low haemoglobin
- **Steps:**
  1. Read every suggestion, goal card and note under the markers.
  2. Search the screens and `src/utils/health/copy.js`, `rules.js`, `suggestions.js` for the words diagnose, treat, cure, prescribe, you have, you should take.
- **Expected:**
  - Network: none
  - Saved: none
  - UI: wording stays "general information, not medical advice", points to a doctor or pharmacist and never says the user has a condition or should start, stop or change a drug or dose; "Please talk to your doctor soon" for a severe value is allowed; supplements say to ask a doctor first and the user enters the dose themselves; no claim cites no source
- **Source:** `src/utils/health/copy.js:8,101-103`, `src/utils/health/rules.js`
- **Status:** untested
- **Last result:** —

### TC-SCI-039 · Food advice rules match the marker: high LDL advises fibre and less saturated fat, high HbA1c lower glycaemic load
- **Type:** review
- **Priority:** P2
- **Account:** guest
- **Preconditions:** `rules.js`
- **Steps:**
  1. Read each rule and compare with the guidance table.
- **Expected:**
  - Network: none
  - Saved: none
  - UI: LDL high: more fibre, omega-3, less saturated fat and fried food (AHA / ICMR-NIN); HbA1c high: lower glycaemic load, fibre, protein, steady portions (ADA); low haemoglobin: iron with vitamin C, folate, B12 foods (WHO); high triglycerides: less sugar and alcohol. A rule that contradicts these is P1
- **Source:** `src/utils/health/rules.js:14-40`
- **Status:** untested
- **Last result:** —

### TC-SCI-040 · Nutrient targets from health goals stay inside safe upper limits
- **Type:** unit
- **Priority:** P1
- **Account:** guest
- **Preconditions:** `targets.js`, `limits.js`
- **Steps:**
  1. Read the default targets and the limits for sodium, sugar, saturated fat, iron, vitamin D, calcium.
- **Expected:**
  - Network: none
  - Saved: none
  - UI: reference (ICMR-NIN 2020, WHO): free sugar under 10% of energy (under 5% better); saturated fat under 10% of energy; sodium under 2000 mg (about 5 g salt, WHO); iron RDA women 29 mg, men 19 mg (ICMR-NIN 2020, verify source); calcium 1000 mg adults; vitamin D 600 IU (15 µg), upper limit 4000 IU. No default above the upper limits; edited targets above them show a warning
- **Source:** `src/utils/health/targets.js`, `src/utils/health/limits.js`, `src/utils/health/targetOverrides.js`
- **Status:** untested
- **Last result:** —

### TC-SCI-041 · Supplement dose maths and consent: the user's own dose, no suggested dose beyond the label
- **Type:** unit
- **Priority:** P1
- **Account:** guest
- **Preconditions:** `supplementTracker.js`
- **Steps:**
  1. Add a supplement with dose 1000 IU vitamin D daily and tick it for 3 days.
- **Expected:**
  - Network: none
  - Saved: supplement store (device or Firestore)
  - UI: the dose shown is exactly the one typed; weekly and daily totals are multiples of it; no automatic dose suggestion; the disclaimer "Follow the dose your doctor or the label gives you" shows
- **Source:** `src/utils/health/supplementTracker.js`, `src/utils/health/copy.js:62`
- **Status:** untested
- **Last result:** —

### TC-SCI-042 · A claim sweep: every statement of fact in the app cites a source or is marked as general
- **Type:** review
- **Priority:** P2
- **Account:** guest
- **Preconditions:** click through every page as a guest
- **Steps:**
  1. On each page list any sentence that states a health or nutrition fact (for example "fibre lowers cholesterol", "drink 8 glasses").
- **Expected:**
  - Network: none
  - Saved: none
  - UI: each is either sourced, or phrased as general information; list the others as `science` findings with page and text
- **Source:** `src/pages/`, `src/components/`, `src/utils/health/copy.js`
- **Status:** untested
- **Last result:** —

### TC-SCI-043 · Calorie page data: all published foods inside their group band and Atwater tolerance
- **Type:** integration
- **Priority:** P1
- **Account:** guest
- **Preconditions:** `node scripts/calorie-pages.mjs --check`
- **Steps:**
  1. Run the check; read skipped foods.
- **Expected:**
  - Network: none
  - Saved: none
  - UI: exit code 0, 0 skipped; a food with 40 kcal per 100 g in group bread would be skipped; every published food has a source note (IFCT / USDA) in the data file header
- **Source:** `src/utils/calorieCheck.js`, `src/data/calorieFoods.js`
- **Status:** untested
- **Last result:** —

### TC-SCI-044 · Daily total arithmetic: sum of items equals the day total everywhere
- **Type:** e2e
- **Priority:** P0
- **Account:** guest
- **Preconditions:** fresh guest; log "2 roti" (about 240), "1 bowl dal" (about 150), "1 banana" (about 90)
- **Steps:**
  1. Read each item, then Home, Nutrition, History and Goals totals.
- **Expected:**
  - Network: none
  - Saved: entries
  - UI: the total equals the sum of the three items to the whole kcal on every page; protein, carbs and fat totals likewise; kcal left = target - total
- **Source:** `src/utils/homeSummary.js`, `src/utils/nutritionTracker.js`
- **Status:** untested
- **Last result:** —

### TC-SCI-045 · Exercise content: chest and back list is correct
- **Type:** review
- **Priority:** P2
- **Account:** guest
- **Preconditions:** read the exercise list screen in Body (Add exercise) and `src/utils/exercises.js`; note: the data has no equipment field, so equipment is judged from the name
- **Steps:**
  1. Open the Add exercise list and filter by the group.
  2. For each exercise compare the group shown and the equipment implied by the name with the reference below.
  3. List every mismatch with the exercise id.
- **Pass rule:** zero wrong groups; every questionable item has a written decision
- **Expected:**
  - Network: none
  - Saved: none
  - UI: reference (exercise id, expected primary muscle, equipment): pushup/incline/decline/diamond (chest, bodyweight); chest-press (chest, machine); bench (chest, barbell); bench-incline (upper chest, dumbbell); fly (chest, dumbbell); chest-dip (chest/triceps, bars); cable-cross (chest, cable); pec-deck (chest, machine); pullup, chinup (lats, bar); lat-pull (lats, cable); bent-row (back, barbell); cable-row (back, cable); db-row (lats, dumbbell); deadlift (back/hamstrings/glutes, barbell); superman and back-ext (lower back, bodyweight); face-pull (rear delts/upper back, cable). Looks questionable, decide and record: deadlift filed under back (it is a posterior-chain lift; accepted if the plan counts it for back and hamstrings); face-pull under back rather than shoulders; chest-dip vs tricep dips (same movement, two groups). A clearly wrong group (for example a squat under arms) is P2; a missing equipment label where equipment matters for a user with no gym is a `feature` finding
- **Source:** `src/utils/exercises.js:66-216`
- **Status:** untested
- **Last result:** —

### TC-SCI-046 · Exercise content: shoulders and arms list is correct
- **Type:** review
- **Priority:** P2
- **Account:** guest
- **Preconditions:** read the exercise list screen in Body (Add exercise) and `src/utils/exercises.js`; note: the data has no equipment field, so equipment is judged from the name
- **Steps:**
  1. Open the Add exercise list and filter by the group.
  2. For each exercise compare the group shown and the equipment implied by the name with the reference below.
  3. List every mismatch with the exercise id.
- **Pass rule:** zero wrong groups; every questionable item has a written decision
- **Expected:**
  - Network: none
  - Saved: none
  - UI: reference (exercise id, expected primary muscle, equipment): shoulder-press (delts, dumbbell or machine); ohp (delts, barbell); lateral, cable-lateral (side delts, dumbbell / cable); front-raise (front delts, dumbbell); arnold (delts, dumbbell); upright (delts/traps, barbell); shrug (traps, dumbbell); pike (delts, bodyweight); rear-delt (rear delts, dumbbell); reverse-pec (rear delts, machine); curl, hammer, conc-curl (biceps, dumbbell); tri-dip (triceps, bench or bars); pushdown (triceps, cable); skull (triceps, barbell or dumbbell); oh-tri (triceps, dumbbell); close-pushup (triceps, bodyweight). Looks questionable, decide and record: shrugs under shoulders (traps; accepted); `muscleOf` maps rear-delt and shoulders to `delts`; tri-dip duplicates chest-dip movement. A clearly wrong group (for example a squat under arms) is P2; a missing equipment label where equipment matters for a user with no gym is a `feature` finding
- **Source:** `src/utils/exercises.js:66-216`
- **Status:** untested
- **Last result:** —

### TC-SCI-047 · Exercise content: legs and glutes list is correct
- **Type:** review
- **Priority:** P2
- **Account:** guest
- **Preconditions:** read the exercise list screen in Body (Add exercise) and `src/utils/exercises.js`; note: the data has no equipment field, so equipment is judged from the name
- **Steps:**
  1. Open the Add exercise list and filter by the group.
  2. For each exercise compare the group shown and the equipment implied by the name with the reference below.
  3. List every mismatch with the exercise id.
- **Pass rule:** zero wrong groups; every questionable item has a written decision
- **Expected:**
  - Network: none
  - Saved: none
  - UI: reference (exercise id, expected primary muscle, equipment): squat (quads/glutes, barbell or bodyweight); goblet (quads, dumbbell); jump-squat, box-jump (quads, plyometric: not for a beginner with knee pain); lunge, walk-lunge, bulgarian, step-up (quads/glutes, dumbbell or bodyweight); leg-press (quads, machine); leg-ext (quads, machine); leg-curl (hamstrings, machine); rdl (hamstrings/glutes, barbell or dumbbell); calf (calves, bodyweight or machine); wall-sit (quads, bodyweight, timed); hip-thrust (glutes, barbell), hip-thrust-machine (machine), glute-bridge and single-bridge (bodyweight), hip-abduction (machine), cable-kickback (cable), donkey, hydrant, frog-pump (bodyweight), sumo (glutes/adductors, dumbbell), good-morning (hamstrings/lower back, barbell). Looks questionable, decide and record: rdl and good-morning: hamstring lifts, rdl is under legs and good-morning under glutes (inconsistent; record); sumo squat under glutes while squat is under legs; leg-press-glute is the same machine as leg-press with a foot position (a variant, see `VARIANTS`). A clearly wrong group (for example a squat under arms) is P2; a missing equipment label where equipment matters for a user with no gym is a `feature` finding
- **Source:** `src/utils/exercises.js:66-216`
- **Status:** untested
- **Last result:** —

### TC-SCI-048 · Exercise content: core, cardio and full-body list is correct and labelled as such
- **Type:** review
- **Priority:** P2
- **Account:** guest
- **Preconditions:** read the exercise list screen in Body (Add exercise) and `src/utils/exercises.js`; note: the data has no equipment field, so equipment is judged from the name
- **Steps:**
  1. Open the Add exercise list and filter by the group.
  2. For each exercise compare the group shown and the equipment implied by the name with the reference below.
  3. List every mismatch with the exercise id.
- **Pass rule:** zero wrong groups; every questionable item has a written decision
- **Expected:**
  - Network: none
  - Saved: none
  - UI: reference (exercise id, expected primary muscle, equipment): crunch, situp, bicycle, russian, flutter, dead-bug (abs, bodyweight); leg-raise, hang-raise (lower abs, bodyweight or bar); plank, side-plank (core, timed); ab-wheel (core, wheel); mountain, burpee, jacks, high-knees (cardio, bodyweight); kb-swing (posterior chain, kettlebell); thruster and clean-press (full body, barbell or dumbbell); walking, running, cycling, swim, rowing, elliptical, treadmill (cardio machines or outdoors). Looks questionable, decide and record: core and cardio are grouped under "Cardio & other" in the list but as `core` in the planner (`CORE` list has only leg-raise, crunch, russian, bicycle): plank, situp, flutter, dead-bug, ab-wheel and hang-raise are not in `CORE`, so the planner counts them as `other` (record as a finding). A clearly wrong group (for example a squat under arms) is P2; a missing equipment label where equipment matters for a user with no gym is a `feature` finding
- **Source:** `src/utils/exercises.js:66-216`
- **Status:** untested
- **Last result:** —

### TC-SCI-049 · Preset and generated splits are balanced: push/pull, legs, core and rest days for each days-a-week
- **Type:** unit
- **Priority:** P1
- **Account:** guest
- **Preconditions:** `generatePlan` in `src/utils/gymPlan.js`; each preset or template the Body page offers (read `src/pages/GymPlanner.jsx` and `src/utils/aiPlan.js`)
- **Steps:**
  1. For days a week 2, 3, 4, 5, 6 (as the level allows) generate or select the plan.
  2. For each, write the body parts trained per weekday (weekdays from `WEEKDAYS`) and the weekly sets per part.
- **Pass rule:** every generated plan has 0 `checkPlan` issues; push:pull between 1:1 and 1:1.5
- **Expected:**
  - Network: none
  - Saved: none
  - UI: 2 days: Mon + Thu, full body each; 3 days: Mon/Wed/Fri; 4 days: Mon, Tue, Thu, Fri with no hard repeat of a muscle on Mon-Tue or Thu-Fri; 5 and 6 days: rest day only after 2-3 sessions, never the same muscle at 3+ sets on consecutive days; push sets (chest + shoulders + triceps) and pull sets (back + biceps) within 1:1 to 1:1.5; legs and glutes at least 25% of weekly sets for a balanced plan; core at least once a week; nothing trains only upper body for a balanced focus. Reference: ACSM 2009 (48 h between sessions for the same muscle), common push/pull/legs practice (verify source for the 1:1 ratio)
- **Source:** `src/utils/gymPlan.js`, `src/utils/planRules.js:104-207`, `src/utils/aiPlan.js`
- **Status:** untested
- **Last result:** —

### TC-SCI-050 · Plans respect injuries and equipment the user enters, including when the AI proposes them
- **Type:** e2e
- **Priority:** P0
- **Account:** guest
- **Preconditions:** fresh guest; Body goals plan form; AI counter has room
- **Steps:**
  1. Create a plan with injury "knee pain" and equipment "dumbbells only".
  2. List all exercises in the plan.
  3. Repeat with injury "shoulder pain" and equipment "no equipment".
- **Pass rule:** zero excluded exercises in the plan
- **Expected:**
  - Network: at most one gemini call per plan; `planFix` repairs a plan that breaks the rules without another call (assumed)
  - Saved: plan in the plan store
  - UI: knee pain: none of jump-squat, box-jump, bulgarian, walk-lunge, lunge, wall-sit and no heavy leg-press / squat at the top of the day (`KNEE` list in `planRules.js`: squat, goblet, leg-press, leg-ext, lunge, walk-lunge, bulgarian, step-up, jump-squat, box-jump, wall-sit) unless a gentler alternative is named; dumbbells only: no barbell lift (bench, deadlift, ohp, skull used with barbell) and no machine or cable (lat-pull, cable-row, leg-press, pec-deck); no equipment: bodyweight moves only (pushup, pullup if a bar is assumed: verify source, glute-bridge, plank). If the form has no injury or equipment field, record a `feature` gap and mark this scenario `blocked`
- **Source:** `src/pages/GymPlanner.jsx`, `src/utils/aiPlan.js`, `src/utils/planFix.js`
- **Status:** untested
- **Last result:** —

### TC-SCI-051 · Sets, reps and rest per training goal (strength, size, endurance) match accepted ranges
- **Type:** review
- **Priority:** P1
- **Account:** guest
- **Preconditions:** `gymPlan.js` default sets and reps, the plan screen; the app may expose a goal choice or none
- **Steps:**
  1. Generate a plan for each goal the app offers (or note it offers none).
  2. Record sets x reps and any rest shown per lift.
- **Expected:**
  - Network: none
  - Saved: none
  - UI: reference (ACSM 2009, NSCA; verify source for exact bounds): strength = 3-6 sets x 1-6 reps, rest 2-5 min, load at least 85% 1RM; size (hypertrophy) = 3-4 sets x 6-12 reps, rest 1-2 min, 65-85% 1RM; endurance = 2-3 sets x 15+ reps, rest 30-60 s, under 65% 1RM; beginners 1-3 sets x 8-12 reps. In the app: 3-4 sets per exercise and 1-30 reps (`planRules`); main lifts pyramid over 4 sets, others straight 3 sets of 8-15 reps (`gymPlan.js:269`). The default plan fits size / general fitness; if the app has no goal choice record it as a `feature` finding rather than a fail
- **Source:** `src/utils/gymPlan.js:160-170,269`, `src/utils/planRules.js:59-66`
- **Status:** untested
- **Last result:** —

### TC-SCI-052 · Progression and deload suggestions: estimated 1RM, volume and what the app suggests next
- **Type:** unit
- **Priority:** P2
- **Account:** guest
- **Preconditions:** `epley`, `entryStats` in `src/utils/workoutStats.js`
- **Steps:**
  1. epley(100, 5), epley(60, 1), epley(0, 5), epley(80, 0).
  2. Log 3 sets of 10 at 60 kg and read the stats (sets, reps, volume, top weight, e1RM).
  3. Look for a next-week weight suggestion or deload message.
- **Expected:**
  - Network: none
  - Saved: none
  - UI: Epley (1985): 1RM = kg x (1 + reps/30): 100 x 5 reps = 116.7; 60 x 1 = 60; 0 kg or 0 reps = 0. 3 x 10 at 60 kg: sets 3, reps 30, volume 1800 kg, top 60, e1RM 80. Progression reference: add 2.5-5 kg (about 2-10%) when all reps are done (ACSM, verify source); deload about every 4-8 weeks or after 2 failed weeks: the app needs a message for this or a `feature` finding is raised
- **Source:** `src/utils/workoutStats.js:14-25`, `src/utils/gymPlan.js`
- **Status:** untested
- **Last result:** —

### TC-SCI-053 · Today's workout: the day chosen and its sets match the plan on Home and on the Workout page
- **Type:** unit
- **Priority:** P1
- **Account:** guest
- **Preconditions:** `pickTodayIndex` in `src/utils/todayWorkout.js` with a 4-day plan (Mon, Tue, Thu, Fri)
- **Steps:**
  1. Today = Tuesday, nothing logged.
  2. Today = Wednesday (a rest day).
  3. Today = Thursday with 2 exercises of session 3 already logged.
- **Expected:**
  - Network: none
  - Saved: none
  - UI: Tuesday = session 2; Wednesday = the next session not done this week (session 3) or a rest-day message, and Home and Workout show the same day; Thursday = session 3 (the one with the most logged exercises); Home and the Workout page never show different sets for the same day
- **Source:** `src/utils/todayWorkout.js`, `src/utils/weekSchedule.js`
- **Status:** untested
- **Last result:** —

### TC-SCI-054 · Calories burned are shown beside food calories with the rule stated
- **Type:** e2e
- **Priority:** P1
- **Account:** guest
- **Preconditions:** fresh guest, weight 70 kg; log 1 roti (about 120 kcal) and a 30 min moderate run
- **Steps:**
  1. Read the burned kcal on Body, the Home Nutrition tile and History for the day.
- **Pass rule:** 308 and 396 within 1 kcal
- **Expected:**
  - Network: none
  - Saved: exercise entry with calories 308
  - UI: burn = (9.8 - 1) x 70 x 0.5 = 308 kcal and the same on all three pages; food eaten stays 120 and is never reduced by the burn silently; if the app nets them (target + burned) the label says so; the burn changes when profile weight changes (a 90 kg user gets 396)
- **Source:** `src/utils/exercises.js:228-250`, `src/utils/exerciseTracker.js`, `src/utils/homeSummary.js`
- **Status:** untested
- **Last result:** —

## perf

Limits are for a mid-range phone on 4G unless stated. Measure with Chrome DevTools (Performance, Network throttling) or Lighthouse mobile, three runs, take the median. Dev server numbers are for orientation; the bundle and page-load limits apply to a production build (`npm run build`, served from `dist/`).

### TC-PERF-001 · Food lookup time: cached dish
- **Type:** e2e
- **Priority:** P1
- **Account:** guest
- **Preconditions:** fresh guest; dish "dal" cached
- **Steps:**
  1. T
  2. i
  3. m
  4. e
  5.  
  6. f
  7. r
  8. o
  9. m
  10.  
  11. t
  12. a
  13. p
  14. p
  15. i
  16. n
  17. g
  18.  
  19. A
  20. d
  21. d
  22.  
  23. t
  24. o
  25.  
  26. t
  27. h
  28. e
  29.  
  30. e
  31. n
  32. t
  33. r
  34. y
  35.  
  36. a
  37. p
  38. p
  39. e
  40. a
  41. r
  42. i
  43. n
  44. g
  45. ,
  46.  
  47. f
  48. i
  49. v
  50. e
  51.  
  52. t
  53. i
  54. m
  55. e
  56. s
  57. .
- **Pass rule:** median under 300 ms, max under 1 s
- **Expected:**
  - Network: no gemini call
  - Saved: none
  - UI: entry appears with no spinner flash
- **Source:** `src/utils/gemini.jsx`
- **Status:** untested
- **Last result:** —

### TC-PERF-002 · Food lookup time: new dish through the AI
- **Type:** e2e
- **Priority:** P1
- **Account:** guest
- **Preconditions:** fresh guest; five uncached dishes (one per run, AI counter permitting)
- **Steps:**
  1. T
  2. i
  3. m
  4. e
  5.  
  6. f
  7. r
  8. o
  9. m
  10.  
  11. t
  12. a
  13. p
  14. p
  15. i
  16. n
  17. g
  18.  
  19. A
  20. d
  21. d
  22.  
  23. t
  24. o
  25.  
  26. t
  27. h
  28. e
  29.  
  30. r
  31. e
  32. s
  33. u
  34. l
  35. t
  36. ,
  37.  
  38. f
  39. o
  40. r
  41.  
  42. 5
  43.  
  44. d
  45. i
  46. f
  47. f
  48. e
  49. r
  50. e
  51. n
  52. t
  53.  
  54. d
  55. i
  56. s
  57. h
  58. e
  59. s
  60. .
- **Pass rule:** median under 6 s, 95th percentile under 12 s, hard stop at 20 s with an error and the text kept
- **Expected:**
  - Network: one POST gemini, response status 200
  - Saved: none
  - UI: spinner shows within 300 ms; the item shows; no more than 2 retries
- **Source:** `netlify/functions/gemini.mjs`, `src/utils/gemini.jsx:46-60`
- **Status:** untested
- **Last result:** —

### TC-PERF-003 · Food lookup: multi-item line with 5 foods
- **Type:** e2e
- **Priority:** P2
- **Account:** guest
- **Preconditions:** fresh guest
- **Steps:**
  1. T
  2. y
  3. p
  4. e
  5.  
  6. "
  7. 2
  8.  
  9. r
  10. o
  11. t
  12. i
  13. ,
  14.  
  15. d
  16. a
  17. l
  18. ,
  19.  
  20. s
  21. a
  22. b
  23. z
  24. i
  25. ,
  26.  
  27. r
  28. i
  29. c
  30. e
  31. ,
  32.  
  33. c
  34. u
  35. r
  36. d
  37. "
  38.  
  39. a
  40. n
  41. d
  42.  
  43. t
  44. i
  45. m
  46. e
  47.  
  48. t
  49. h
  50. e
  51.  
  52. p
  53. a
  54. r
  55. s
  56. e
  57.  
  58. a
  59. n
  60. d
  61.  
  62. t
  63. h
  64. e
  65.  
  66. l
  67. o
  68. o
  69. k
  70. u
  71. p
  72. s
  73. .
- **Pass rule:** under 12 s total, partial results shown as they arrive if the app does so
- **Expected:**
  - Network: at most one POST per uncached item (or one batched call)
  - Saved: none
  - UI: all 5 items appear; none missing
- **Source:** `src/utils/multiFood.js`
- **Status:** untested
- **Last result:** —

### TC-PERF-004 · Page load: Home on a cold load, production build
- **Type:** e2e
- **Priority:** P1
- **Account:** guest
- **Preconditions:** `npm run build` served from `dist/`; Lighthouse mobile preset, Slow 4G, cache disabled
- **Steps:**
  1. L
  2. o
  3. a
  4. d
  5.  
  6. `
  7. /
  8. `
  9.  
  10. a
  11. n
  12. d
  13.  
  14. r
  15. u
  16. n
  17.  
  18. L
  19. i
  20. g
  21. h
  22. t
  23. h
  24. o
  25. u
  26. s
  27. e
  28. .
- **Pass rule:** LCP under 2.5 s, TBT under 300 ms, CLS under 0.1, Performance score at least 80
- **Expected:**
  - Network: no blocking request over 1 s other than fonts
  - Saved: none
  - UI: Home usable (tiles visible)
- **Source:** `index.html`, `src/main.jsx`
- **Status:** untested
- **Last result:** —

### TC-PERF-005 · Page load: each route loads under limit and is lazy-loaded
- **Type:** e2e
- **Priority:** P2
- **Account:** guest
- **Preconditions:** production build; Slow 4G
- **Steps:**
  1. V
  2. i
  3. s
  4. i
  5. t
  6.  
  7. e
  8. a
  9. c
  10. h
  11.  
  12. r
  13. o
  14. u
  15. t
  16. e
  17.  
  18. i
  19. n
  20.  
  21. `
  22. s
  23. r
  24. c
  25. /
  26. r
  27. o
  28. u
  29. t
  30. e
  31. s
  32. .
  33. j
  34. s
  35. `
  36.  
  37. f
  38. r
  39. o
  40. m
  41.  
  42. a
  43.  
  44. c
  45. o
  46. l
  47. d
  48.  
  49. s
  50. t
  51. a
  52. r
  53. t
  54.  
  55. a
  56. n
  57. d
  58.  
  59. f
  60. r
  61. o
  62. m
  63.  
  64. H
  65. o
  66. m
  67. e
  68. .
- **Pass rule:** each route's first content under 2.5 s cold, under 500 ms when navigating inside the app
- **Expected:**
  - Network: route chunk fetched on demand, not in the first load
  - Saved: none
  - UI: no blank frame longer than 1 s between click and skeleton or content
- **Source:** `src/App.jsx`, `src/routes.js`
- **Status:** untested
- **Last result:** —

### TC-PERF-006 · Bundle size: entry JavaScript and total weight
- **Type:** integration
- **Priority:** P1
- **Account:** guest
- **Preconditions:** `npm run build`; read the size table printed by Vite
- **Steps:**
  1. R
  2. e
  3. c
  4. o
  5. r
  6. d
  7.  
  8. t
  9. h
  10. e
  11.  
  12. g
  13. z
  14. i
  15. p
  16.  
  17. s
  18. i
  19. z
  20. e
  21.  
  22. o
  23. f
  24.  
  25. t
  26. h
  27. e
  28.  
  29. e
  30. n
  31. t
  32. r
  33. y
  34.  
  35. c
  36. h
  37. u
  38. n
  39. k
  40.  
  41. a
  42. n
  43. d
  44.  
  45. t
  46. h
  47. e
  48.  
  49. w
  50. h
  51. o
  52. l
  53. e
  54.  
  55. `
  56. d
  57. i
  58. s
  59. t
  60. /
  61. a
  62. s
  63. s
  64. e
  65. t
  66. s
  67. `
  68.  
  69. J
  70. a
  71. v
  72. a
  73. S
  74. c
  75. r
  76. i
  77. p
  78. t
  79. .
- **Pass rule:** entry JS under 250 kB gzip, total JS loaded on Home under 400 kB gzip, no single chunk over 500 kB un-gzipped without a reason; Firebase and analytics loaded lazily (not in the entry); images under 200 kB each
- **Expected:**
  - Network: n/a
  - Saved: none
  - UI: n/a
- **Source:** `vite.config.js`
- **Status:** untested
- **Last result:** —

### TC-PERF-007 · Slow network: Home on Slow 3G shows content, not a blank page
- **Type:** e2e
- **Priority:** P1
- **Account:** guest
- **Preconditions:** DevTools Slow 3G; cleared cache
- **Steps:**
  1. O
  2. p
  3. e
  4. n
  5.  
  6. `
  7. /
  8. `
  9. .
- **Pass rule:** first paint under 3 s on Slow 3G; no failed request leaves a blank screen
- **Expected:**
  - Network: none
  - Saved: none
  - UI: a shell or skeleton within 3 s, content within 10 s; no unstyled flash
- **Source:** `index.html`, `src/main.jsx`
- **Status:** untested
- **Last result:** —

### TC-PERF-008 · Slow network: AI lookup shows progress and "try 2 of 3"
- **Type:** e2e
- **Priority:** P1
- **Account:** guest
- **Preconditions:** Slow 3G or a 10 s delay on the gemini request
- **Steps:**
  1. A
  2. d
  3. d
  4.  
  5. a
  6. n
  7.  
  8. u
  9. n
  10. c
  11. a
  12. c
  13. h
  14. e
  15. d
  16.  
  17. d
  18. i
  19. s
  20. h
  21. .
- **Pass rule:** feedback within 300 ms and a message change after each retry
- **Expected:**
  - Network: gemini retried at most 3 times with backoff
  - Saved: none
  - UI: spinner then "try 2 of 3" wording; the typed text stays
- **Source:** `src/utils/gemini.jsx:46-70`
- **Status:** untested
- **Last result:** —

### TC-PERF-009 · Offline: the app shell opens and local data shows
- **Type:** e2e
- **Priority:** P1
- **Account:** guest
- **Preconditions:** app loaded once online; DevTools Offline
- **Steps:**
  1. R
  2. e
  3. l
  4. o
  5. a
  6. d
  7.  
  8. `
  9. /
  10. `
  11. ,
  12.  
  13. o
  14. p
  15. e
  16. n
  17.  
  18. N
  19. u
  20. t
  21. r
  22. i
  23. t
  24. i
  25. o
  26. n
  27.  
  28. a
  29. n
  30. d
  31.  
  32. H
  33. i
  34. s
  35. t
  36. o
  37. r
  38. y
  39. .
- **Pass rule:** shell opens offline in under 2 s; zero blank pages
- **Expected:**
  - Network: none; the service worker serves the shell
  - Saved: none
  - UI: today's local entries visible; add water works; an AI lookup fails with a clear message
- **Source:** `vite.config.js:38` (PWA), `src/main.jsx`
- **Status:** untested
- **Last result:** —

### TC-PERF-010 · Large data: History and Home with 1,000 entries stay responsive
- **Type:** e2e
- **Priority:** P1
- **Account:** guest
- **Preconditions:** guest storage seeded with 1,000 entries across 200 days (`nutricheck-guest-entries`)
- **Steps:**
  1. O
  2. p
  3. e
  4. n
  5.  
  6. H
  7. o
  8. m
  9. e
  10. ,
  11.  
  12. N
  13. u
  14. t
  15. r
  16. i
  17. t
  18. i
  19. o
  20. n
  21.  
  22. t
  23. o
  24. d
  25. a
  26. y
  27. ,
  28.  
  29. H
  30. i
  31. s
  32. t
  33. o
  34. r
  35. y
  36.  
  37. w
  38. e
  39. e
  40. k
  41. ,
  42.  
  43. m
  44. o
  45. n
  46. t
  47. h
  48.  
  49. a
  50. n
  51. d
  52.  
  53. y
  54. e
  55. a
  56. r
  57. ;
  58.  
  59. s
  60. c
  61. r
  62. o
  63. l
  64. l
  65. .
- **Pass rule:** each view renders under 1 s, scrolling at least 50 fps, main thread never blocked over 200 ms
- **Expected:**
  - Network: none
  - Saved: none
  - UI: no freeze; scrolling smooth
- **Source:** `src/pages/History.jsx`, `src/utils/nutritionHistory.jsx`
- **Status:** untested
- **Last result:** —

### TC-PERF-011 · Large data: localStorage quota is handled
- **Type:** e2e
- **Priority:** P2
- **Account:** guest
- **Preconditions:** fill localStorage to near 5 MB with dummy keys
- **Steps:**
  1. A
  2. d
  3. d
  4.  
  5. a
  6.  
  7. f
  8. o
  9. o
  10. d
  11.  
  12. a
  13. n
  14. d
  15.  
  16. a
  17.  
  18. w
  19. a
  20. t
  21. e
  22. r
  23.  
  24. e
  25. n
  26. t
  27. r
  28. y
  29. .
- **Pass rule:** the user is told when a save fails; existing data is not corrupted
- **Expected:**
  - Network: none
  - Saved: none
  - UI: a clear error or graceful behaviour, not a silent loss and not a crash
- **Source:** `src/utils/deviceData.js`
- **Status:** untested
- **Last result:** —

### TC-PERF-012 · Daily AI limit behaviour: the 16th guest lookup
- **Type:** e2e
- **Priority:** P1
- **Account:** guest
- **Preconditions:** guest at 15 lookups (limit `GEMINI_DAILY_LIMIT_ANON` = 15)
- **Steps:**
  1. A
  2. d
  3. d
  4.  
  5. a
  6.  
  7. 1
  8. 6
  9. t
  10. h
  11.  
  12. u
  13. n
  14. c
  15. a
  16. c
  17. h
  18. e
  19. d
  20.  
  21. d
  22. i
  23. s
  24. h
  25. .
- **Pass rule:** message within 2 s of submit; no repeated retries against a 429
- **Expected:**
  - Network: POST gemini returns 429
  - Saved: none
  - UI: a clear message with the limit and what to do (sign in for more, try tomorrow); nothing half-saved; cached dishes still work
- **Source:** `netlify/lib/guard.mjs:14`, `netlify/functions/gemini.mjs:255`
- **Status:** untested
- **Last result:** —

### TC-PERF-013 · Memory and repeated navigation: no growth after 20 page switches
- **Type:** e2e
- **Priority:** P3
- **Account:** guest
- **Preconditions:** production build
- **Steps:**
  1. S
  2. w
  3. i
  4. t
  5. c
  6. h
  7.  
  8. b
  9. e
  10. t
  11. w
  12. e
  13. e
  14. n
  15.  
  16. H
  17. o
  18. m
  19. e
  20. ,
  21.  
  22. N
  23. u
  24. t
  25. r
  26. i
  27. t
  28. i
  29. o
  30. n
  31. ,
  32.  
  33. B
  34. o
  35. d
  36. y
  37. ,
  38.  
  39. H
  40. y
  41. d
  42. r
  43. a
  44. t
  45. i
  46. o
  47. n
  48.  
  49. 2
  50. 0
  51.  
  52. t
  53. i
  54. m
  55. e
  56. s
  57. ;
  58.  
  59. t
  60. a
  61. k
  62. e
  63.  
  64. h
  65. e
  66. a
  67. p
  68.  
  69. s
  70. n
  71. a
  72. p
  73. s
  74. h
  75. o
  76. t
  77. s
  78.  
  79. a
  80. t
  81.  
  82. 0
  83.  
  84. a
  85. n
  86. d
  87.  
  88. 2
  89. 0
  90. .
- **Pass rule:** heap growth under 20% and no duplicate listeners (watch the auth listeners in hooks)
- **Expected:**
  - Network: none
  - Saved: none
  - UI: no slowdown
- **Source:** `src/App.jsx`
- **Status:** untested
- **Last result:** —

## market

Feature-gap review tasks, not pass/fail clicks. For each, a reviewer compares NutriCheck with the competitors listed, using the competitors' free tier and public pages only (no account created without the owner's yes), writes what each does faster or better and what NutriCheck lacks, and rates the gap by how much it matters to the personas and by effort (S / M / L). Output is a short ranked list on the sprint board with label `feature`. Competitors: HealthifyMe, Cult.fit (Cultfit), MyFitnessPal, FatSecret, Lifesum, Cronometer, Fittr, Strava (workouts), Google Fit, Samsung Health, Apple Health, Habitica or Streaks (habits).

### TC-MKT-001 · Compare food logging speed and options against competitors
- **Type:** review
- **Priority:** P1
- **Account:** guest
- **Preconditions:** a reviewer with a phone and the competitors' apps or websites; NutriCheck at `app_url`
- **Steps:**
  1. Open NutriCheck and do the task for each feature listed.
  2. Do the same task in each competitor and count taps and seconds.
  3. Write down what each does faster, what NutriCheck lacks and the effort to close the gap.
- **Expected:**
  - Network: none
  - Saved: none
  - UI: Competitors: HealthifyMe, MyFitnessPal, FatSecret, Lifesum. Features to check: typed search, multi-food line, photo recognition, barcode scan, voice entry, recent and favourite foods, saved meals / meal templates, copy yesterday, restaurant dishes, Indian regional dishes and units (katori, roti count). Output: a ranked list with evidence (screen or tap count), impact on P1, P2, P5 (Quit / Hurts / Minor) and effort S / M / L
- **Source:** `src/pages/NutritionTracker.jsx`, `src/utils/favorites.js`, `src/utils/multiFood.js`
- **Status:** untested
- **Last result:** —

### TC-MKT-002 · Compare the Indian food database depth and accuracy
- **Type:** review
- **Priority:** P1
- **Account:** guest
- **Preconditions:** a reviewer with a phone and the competitors' apps or websites; NutriCheck at `app_url`
- **Steps:**
  1. Open NutriCheck and do the task for each feature listed.
  2. Do the same task in each competitor and count taps and seconds.
  3. Write down what each does faster, what NutriCheck lacks and the effort to close the gap.
- **Expected:**
  - Network: none
  - Saved: none
  - UI: Competitors: HealthifyMe, MyFitnessPal, FatSecret India, IFCT-based apps. Features to check: number of Indian dishes, regional coverage (south, east, Gujarati, Bengali), thali and combo handling, homemade vs restaurant variants, user-editable foods, source shown. Output: a ranked list with evidence (screen or tap count), impact on P5 (Quit / Hurts / Minor) and effort S / M / L
- **Source:** `src/data/calorieFoods.js`, `src/data/referenceFoods.json`, `netlify/functions/foods.mjs`
- **Status:** untested
- **Last result:** —

### TC-MKT-003 · Compare voice entry and other hands-free logging
- **Type:** review
- **Priority:** P2
- **Account:** guest
- **Preconditions:** a reviewer with a phone and the competitors' apps or websites; NutriCheck at `app_url`
- **Steps:**
  1. Open NutriCheck and do the task for each feature listed.
  2. Do the same task in each competitor and count taps and seconds.
  3. Write down what each does faster, what NutriCheck lacks and the effort to close the gap.
- **Expected:**
  - Network: none
  - Saved: none
  - UI: Competitors: HealthifyMe, MyFitnessPal, Google Assistant / Siri shortcuts. Features to check: voice log of food and water, home-screen shortcut or widget for water and quick-add, notification actions ("+1 glass" from the notification). Output: a ranked list with evidence (screen or tap count), impact on P1, P2, P9 (Quit / Hurts / Minor) and effort S / M / L
- **Source:** not found in the code (search for SpeechRecognition returns nothing)
- **Status:** untested
- **Last result:** —

### TC-MKT-004 · Compare health-platform and wearable sync
- **Type:** review
- **Priority:** P2
- **Account:** guest
- **Preconditions:** a reviewer with a phone and the competitors' apps or websites; NutriCheck at `app_url`
- **Steps:**
  1. Open NutriCheck and do the task for each feature listed.
  2. Do the same task in each competitor and count taps and seconds.
  3. Write down what each does faster, what NutriCheck lacks and the effort to close the gap.
- **Expected:**
  - Network: none
  - Saved: none
  - UI: Competitors: Google Fit, Apple Health, Samsung Health, Fitbit, HealthifyMe, Strava. Features to check: steps and workouts import, Health Connect (Android), Apple Health (iPhone, needs a native app), weight import from a smart scale, export of the user's data (CSV). Output: a ranked list with evidence (screen or tap count), impact on P3, P4 (Quit / Hurts / Minor) and effort S / M / L
- **Source:** not found in the code; PWA limits (no HealthKit): note what a PWA can and cannot do
- **Status:** untested
- **Last result:** —

### TC-MKT-005 · Compare workout planning and logging against gym apps
- **Type:** review
- **Priority:** P1
- **Account:** guest
- **Preconditions:** a reviewer with a phone and the competitors' apps or websites; NutriCheck at `app_url`
- **Steps:**
  1. Open NutriCheck and do the task for each feature listed.
  2. Do the same task in each competitor and count taps and seconds.
  3. Write down what each does faster, what NutriCheck lacks and the effort to close the gap.
- **Expected:**
  - Network: none
  - Saved: none
  - UI: Competitors: Cult.fit, Fittr, Strong, Hevy, JEFIT, Strava. Features to check: plan generator by level and equipment, exercise videos or demos, previous-set autofill, rest timer, supersets, personal records, plate calculator, progress charts per lift, share a workout. Output: a ranked list with evidence (screen or tap count), impact on P4 (Quit / Hurts / Minor) and effort S / M / L
- **Source:** `src/pages/GymPlanner.jsx`, `src/pages/Workout.jsx`, `src/utils/gymPlan.js`, `netlify/functions/videos.mjs`
- **Status:** untested
- **Last result:** —

### TC-MKT-006 · Compare hydration and habit trackers (water, meditation, supplements)
- **Type:** review
- **Priority:** P2
- **Account:** guest
- **Preconditions:** a reviewer with a phone and the competitors' apps or websites; NutriCheck at `app_url`
- **Steps:**
  1. Open NutriCheck and do the task for each feature listed.
  2. Do the same task in each competitor and count taps and seconds.
  3. Write down what each does faster, what NutriCheck lacks and the effort to close the gap.
- **Expected:**
  - Network: none
  - Saved: none
  - UI: Competitors: Plant Nags, WaterMinder, Streaks, Habitica, Headspace, Calm. Features to check: reminders and notification schedule, bottle sizes, streaks and badges, charts, guided meditation vs a timer, widgets, supplements with dose reminders. Output: a ranked list with evidence (screen or tap count), impact on P2, P8 (Quit / Hurts / Minor) and effort S / M / L
- **Source:** `src/pages/Water.jsx`, `src/pages/Meditate.jsx`, `src/utils/health/supplementTracker.js`
- **Status:** untested
- **Last result:** —

### TC-MKT-007 · Compare goals, progress and retention features
- **Type:** review
- **Priority:** P1
- **Account:** guest
- **Preconditions:** a reviewer with a phone and the competitors' apps or websites; NutriCheck at `app_url`
- **Steps:**
  1. Open NutriCheck and do the task for each feature listed.
  2. Do the same task in each competitor and count taps and seconds.
  3. Write down what each does faster, what NutriCheck lacks and the effort to close the gap.
- **Expected:**
  - Network: none
  - Saved: none
  - UI: Competitors: HealthifyMe, MyFitnessPal, Lifesum, Cronometer. Features to check: weight tracking and chart, weekly summary, streaks, badges, challenges, coach or community, goal projection date, macro and micro targets per day, adaptive calorie goal. Output: a ranked list with evidence (screen or tap count), impact on P2, P3 (Quit / Hurts / Minor) and effort S / M / L
- **Source:** `src/pages/GoalTracker.jsx`, `src/pages/History.jsx`, `src/utils/goalTracker.js`
- **Status:** untested
- **Last result:** —

### TC-MKT-008 · Compare micronutrients and health-condition support
- **Type:** review
- **Priority:** P2
- **Account:** guest
- **Preconditions:** a reviewer with a phone and the competitors' apps or websites; NutriCheck at `app_url`
- **Steps:**
  1. Open NutriCheck and do the task for each feature listed.
  2. Do the same task in each competitor and count taps and seconds.
  3. Write down what each does faster, what NutriCheck lacks and the effort to close the gap.
- **Expected:**
  - Network: none
  - Saved: none
  - UI: Competitors: Cronometer, HealthifyMe, MyFitnessPal Premium, Lifesum. Features to check: vitamins and minerals per food, targets for diabetes or blood pressure, lab-result reading, doctor-question lists, sodium and sugar alerts, glycaemic index. Output: a ranked list with evidence (screen or tap count), impact on P8 (Quit / Hurts / Minor) and effort S / M / L
- **Source:** `src/utils/health/`, `src/utils/extraNutrients.js` (`src/data/extraNutrients.js`)
- **Status:** untested
- **Last result:** —

### TC-MKT-009 · Compare onboarding, pricing and trust signals
- **Type:** review
- **Priority:** P1
- **Account:** guest
- **Preconditions:** a reviewer with a phone and the competitors' apps or websites; NutriCheck at `app_url`
- **Steps:**
  1. Open NutriCheck and do the task for each feature listed.
  2. Do the same task in each competitor and count taps and seconds.
  3. Write down what each does faster, what NutriCheck lacks and the effort to close the gap.
- **Expected:**
  - Network: none
  - Saved: none
  - UI: Competitors: HealthifyMe, MyFitnessPal, FatSecret, Cult.fit. Features to check: time to first value, number of onboarding steps, forced sign-up or paywalls, privacy and data-use wording, data export and account deletion, offline use, ads. Output: a ranked list with evidence (screen or tap count), impact on P1, P6 (Quit / Hurts / Minor) and effort S / M / L
- **Source:** `src/components/Onboarding.jsx`, `src/pages/Terms.jsx`
- **Status:** untested
- **Last result:** —

### TC-MKT-010 · Compare discovery: public calorie pages and search presence
- **Type:** review
- **Priority:** P2
- **Account:** guest
- **Preconditions:** a reviewer with a phone and the competitors' apps or websites; NutriCheck at `app_url`
- **Steps:**
  1. Open NutriCheck and do the task for each feature listed.
  2. Do the same task in each competitor and count taps and seconds.
  3. Write down what each does faster, what NutriCheck lacks and the effort to close the gap.
- **Expected:**
  - Network: none
  - Saved: none
  - UI: Competitors: HealthifyMe, FatSecret, Calorie King, Nutritionix, Tarladalal. Features to check: public calorie pages per food, search snippet quality, number of dishes with pages, structured data, page speed, link from page to logging. Output: a ranked list with evidence (screen or tap count), impact on P1, P5 (Quit / Hurts / Minor) and effort S / M / L
- **Source:** `scripts/calorie-pages.mjs`, `src/data/calorieFoods.js`
- **Status:** untested
- **Last result:** —

### TC-MKT-011 · Compare sharing, social and coaching features
- **Type:** review
- **Priority:** P3
- **Account:** guest
- **Preconditions:** a reviewer with a phone and the competitors' apps or websites; NutriCheck at `app_url`
- **Steps:**
  1. Open NutriCheck and do the task for each feature listed.
  2. Do the same task in each competitor and count taps and seconds.
  3. Write down what each does faster, what NutriCheck lacks and the effort to close the gap.
- **Expected:**
  - Network: none
  - Saved: none
  - UI: Competitors: Strava, HealthifyMe, Fittr, MyFitnessPal. Features to check: share progress or a meal, friends and challenges, coach chat, dietitian plan, family accounts. Output: a ranked list with evidence (screen or tap count), impact on P2, P3 (Quit / Hurts / Minor) and effort S / M / L
- **Source:** not found in the code
- **Status:** untested
- **Last result:** —

### TC-MKT-012 · Rank the gaps found by persona impact and effort
- **Type:** review
- **Priority:** P1
- **Account:** guest
- **Preconditions:** a reviewer with a phone and the competitors' apps or websites; NutriCheck at `app_url`
- **Steps:**
  1. Open NutriCheck and do the task for each feature listed.
  2. Do the same task in each competitor and count taps and seconds.
  3. Write down what each does faster, what NutriCheck lacks and the effort to close the gap.
- **Expected:**
  - Network: none
  - Saved: none
  - UI: Competitors: all competitors above. Features to check: a single ranked list of gaps from TC-MKT-001..011 with persona impact and S / M / L effort; top 5 marked for the next sprint. Output: a ranked list with evidence (screen or tap count), impact on P1..P10 (Quit / Hurts / Minor) and effort S / M / L
- **Source:** `qa/product-review.md` section 3
- **Status:** untested
- **Last result:** —

## Review log

| Pass | Date | Reviewer | Added | Changed | Retired | Notes |
|---|---|---|---|---|---|---|
| 1 | 2026-12-12 | qa-reviewer | 16 | 3 | 0 | Added week-chart More/Estimate (guest AI path), timed/distance/steps exercise logging and burn maths, plan-day edits, supplement ticks (incl. offline) and dose maths, supplement options, reminder job rules; NUT-001/GOAL-007 expectations now require re-derived values; NUT-032 split from the More menu. |
| 2 | 2026-12-12 | qa-reviewer | 6 | 1 | 0 | Added onboarding "Lose weight" deficit and teen/low-BMI no-cut safety, History rename re-lookup (same bug path as NUT-001) and move-day, Body "This week" part tap, old /profile/nutrition redirect; HIST-003 split to one behaviour with re-derived kcal. |

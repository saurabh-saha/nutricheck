# QA run · 2026-12-13 · S01 · live check of the run-2 recheck fixes (guest)

- **Status:** complete
- **Branch / commit:** claude/qa-run2-recheck-750b1b = cb38cd6 + merge of claude/fix-s01-signed-in-failures (48ce645), merge commit 7324820
- **App:** http://localhost:8891 (own `netlify dev`, Vite 5183), fresh guest, viewport 375x812, real Gemini through the local function (4 live calls)
- **Scope:** the scenarios named for this check, plus a smoke test that the 18 files switched to `safeSetItem` still save (onboarding, food, water, meditation, exercise, profile, goals, reload)
- **Checker:** qa-runner (one pass). New failures from F-450.

## Totals

| Pass | Still fail | Not confirmed | Total |
|---|---|---|---|
| 15 | 2 | 0 | 17 (+ smoke test, below) |

## Results

| ID | Result | Evidence |
|---|---|---|
| TC-NUT-058 | pass | `parseFoodQuery`: "2x roti" = 2 roti; "1.5L milk" = 1500 ml; "4 oz paneer" = 113.4 g; "1/2 bowl dal" = 0.5 bowl; "1,5 bowl dal" = 1.5 bowl. |
| TC-INP-009 | pass | Same parser run, plus "8 fl oz milk" = 236.56 ml. |
| TC-INP-001 | pass (absurd amounts) / **fail (250 g)** | "999999999 roti": red alert "That amount looks wrong. Use 0.1 to 100.", Show calories pressed, no gemini request. 0 and -5 give "The amount must be more than zero." "2 roti", "2 eggs" searched, priced and added (209 and 143 kcal). "250 g paneer" searches, but picking a result turns it into 250 bowls, see F-450. |
| TC-SCI-055 | pass | "2 dhokla pieces" (live AI): amount "2 pieces", cards "2 pieces · … 240 kcal", added as "2 piece of dhokla". The AI's 240 kcal is above the 80-140 range, but the unit is read right now (was 2 bowls, 480). |
| TC-INP-010 | pass | History edit of a food: date input max = 2026-12-13; typing 2026-12-14 shows "Pick today or an earlier day." and Save is disabled, entry date unchanged. Changing to 2026-12-11 saves normally. |
| TC-INP-012 | pass | Same as TC-INP-010; Body day chip max = today, min = 6 days back; yesterday and today both log. |
| TC-PERF-011 | pass | Storage filled to the quota, then Add 250 ml: toast "Your device storage is full / This was not saved…", nutricheck-water unchanged, every other key identical before/after (nothing lost). The screen still shows the glass until reload, as documented. |
| TC-PROF-012 | pass | Goal weight 70 (lose, 1,473 kcal); weight 69 saved: goal stays lose, 1,982 kcal (maintenance, no surplus). Goals page: "You reached your goal weight. We kept your goal and set your calories to maintenance, not a surplus. Switch to maintain?"; the Switch to maintain button + Save gives goal "maintain", goalWeight 69. The message is on the Goals page only, not on Profile after saving. |
| TC-BODY-034 | pass (fixed part) / still differs | 4 sets chest press today (Done 4/4, "4 / 20 sets"), then Bench press 3 sets for yesterday. Today: "Done 4/4" (never 4/1 or 8/1), "14 sets left" = 18 planned - 4. Still differs from the scenario: today's plan shrinks 20 → 18 sets, Chest 4/5, Incline dumbbell press 0/1, because a session yesterday counts (known, needs your decision). |
| TC-BODY-037 | pass | Add exercise search: walk → Walking (steps/distance/time), run → Running (distance/time), cycl → Cycling, swim → Swimming laps, skipping → Skipping; zero network requests. Walking (time) 30 min + 3.2 km logged: stored `minutes 30, km 3.2`, 114 kcal. |
| TC-PER-022 | pass | Account menu: Tab reaches Login with Google (a menuitem button); Escape closes the menu and focus returns to "Account menu". (Login not clicked.) |
| TC-A11Y-005 | pass | Same run as TC-PER-022. |
| TC-A11Y-004 | pass | /settings switch has aria-label "Dark mode"; toggling flips nutricheck-theme dark ⇄ light and back. |
| TC-A11Y-006 | pass | Onboarding age 8: `role=alert` "NutriCheck is for ages 13 and up", input aria-describedby "onboarding-err-age". |
| TC-AUTH-009 | pass | "Saved on this device only…" banner now on /profile and /nutrition/goals (and Mind). |
| TC-A11Y-002 | **fail (Nutrition)** / pass (Hydration) | Hydration chart labels now rgb(156,163,175). Nutrition week chart letters and "goal" are still rgb(107,114,128) on the card, 3.04:1, because `src/components/WeekChart.jsx:102` was not changed (only DayBars.jsx was). See F-451. |
| TC-DATA-009 | pass (code read) | `GymPlanner.jsx:202` uses `getTodayDate()` (local day), not `toISOString()`. |

## Smoke test: normal use with `safeSetItem` (18 files)

| Step | Result |
|---|---|
| Onboarding (Lose weight, F 30/170/70) → plan → Home | pass: onboarding-done "done", recommendedIntake 1,496, Home shows it |
| Add food: 2 roti, 2 eggs, 2 dhokla pieces | pass: 3 entries stored (209, 240, 143 kcal) |
| Edit a food's date in History | pass (stored) |
| Water 250 ml; Mind 10 min | pass: stored under today |
| Exercise: chest press 4 sets, bench press yesterday, walking 30 min | pass: 3 entries |
| Profile weight 70→72 Save; Goals goal-weight and Switch to maintain Save | pass: userProfile and recommendedIntake updated |
| Dark mode switch | pass |
| Reload Body page | pass: 3 foods, water 250, meditation 10, 3 exercises still there |
| Old data from the previous build on the same origin | pass: opened fine (Home showed the earlier run's foods, water, meditation) |

## Failures

### F-450 · TC-INP-001 (normal food in grams)
- **Severity:** major
- **Seen:** Type or open `/nutrition?q=250 g paneer`: the Amount row reads "250 g" and the result cards read "250 g · … 725 kcal". Tap a card: the Amount becomes "250 bowls · ~50000 g", the button reads "Add to breakfast · 145000 kcal" and the entry is stored as "250 bowl of paneer", 145,000 kcal. **Not caused by the fix branch:** the same result with `units.js` and `DishInput.jsx` swapped back to cb38cd6.
- **Expected:** "250 g of paneer" with about 725 kcal.
- **Repro:** fresh guest, open `/nutrition?q=250%20g%20paneer`, wait for the cards, tap the first one, read the Add button.
- **Suspected file:** the code in `DishInput.jsx` that takes the picked item's `defaultUnit` ("bowl") and keeps the typed quantity 250 (lines ~320-350, `onSelect(... quantity, unit ...)`); the gram unit is lost on pick. Not checked for other gram or ml amounts (200 g dal etc.).

### F-451 · TC-A11Y-002 (Nutrition week chart)
- **Severity:** minor
- **Seen:** `WeekChart.jsx:102` day letters and `WeekChart.jsx` "goal" label have no dark variant: 3.04:1 on the Nutrition page (Hydration/DayBars is fixed).
- **Suspected file:** src/components/WeekChart.jsx (add `dark:text-gray-400`).

## Observations (not scenario failures)
- Editing the weight on Profile after onboarding with "Lose weight" (no goal weight set) moves the goal weight with the weight and the plan becomes maintenance (1,496 → 2,023 kcal). This is the documented F-036 behaviour, but the person asked to lose weight and is not told.
- The Switch to maintain button needs a Save afterwards; the screen does not say so.

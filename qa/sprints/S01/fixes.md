# S01 fixes for run 2026-12-12 (F-001..F-039)

- **Branch:** `claude/fix-s01-run1-failures-1cfc01` (cut from `508f3e8`, the S01 catalogue head that already contains `sprint/S01`). Not pushed, no PR.
- **Worktree:** `/Users/saurabh/Documents/proj/nutricheck/.claude/worktrees/fix-s01-run1-failures-1cfc01`
- **Checks:** `npm test -- --run` 1130 passed (73 files); `npm run lint` shows the same 9 problems as before the work (7 errors, 2 warnings in `use-toast.js`, `tailwind.config.js` and others untouched here), none added.
- **Re-check method:** own dev server on port 5175, guest, in-page DOM events and real clicks in the Browser pane; the AI (`/.netlify/functions/gemini`) was stubbed with an in-page `fetch` override except one live cached "1 bowl dal" lookup. Dates were emulated by replacing `Date` in the page.

## Counts

| Status | Count | Findings |
|---|---|---|
| fixed | 34 | all except those below |
| needs CTO decision | 5 | F-005, F-013, F-014, F-017, F-021 |
| not an app bug | 0 | (one half of F-001 is, see its row) |
| could not fix | 0 | |

Of the 12 majors, 11 are fixed; F-021 is a product decision.

## Table

| F | Sev | Status | Commit | Files | Test | Re-check |
|---|---|---|---|---|---|---|
| F-001 | minor | fixed | 3843c00, ec296d7 | `utils/bodyRanges.js`, `Onboarding.jsx` | `goalFixes.test.js` | Typed `e` in Weight then Next: "Enter 20–300 kg". The "cm suggestion for 17" half of the expectation is **not an app bug**: 17 is no sensible metres or feet value, so only the range message shows (age 8, -5 and 70.5 were already right). |
| F-002 | minor | fixed | 3843c00 | `Onboarding.jsx` | none (UI flow) | Onboarding to step 4, Skip: flag stays `done`, profile and 1,496 kept, no modal. |
| F-003 | minor | fixed | 0c2265e, 4d38d9b | `NutritionTracker.jsx`, `DishInput.jsx` | none (UI flow) | `/?q=dal&qty=2&unit=bowl`: one gemini POST (was two); closing the sheet drops `?q=` from the URL so a reload does not search again. |
| F-004 | minor | fixed | 0c2265e | `hooks/useToday.js`, `Home.jsx` | none (needs a browser clock) | Same hook as F-015, verified there; Home itself was not re-checked past midnight. |
| F-005 | minor | **needs CTO decision** | – | – | – | Not changed. The 1-day snooze is by design for a *slipping* goal (`goalTracker.js` `quietDays`, the button says "for a day", test `goalTracker.test.js:257`); the Water card was in that state. "Snoozed until" on Mind is the "seen, comes back in 7 days" rule (`hiddenUntil`), shown with a snooze wording. **Recommend:** keep behaviour, change the list label for a merely seen card to "Back on Home Sat 19 Dec", and correct TC-HOME-016 to say 1 day for slipping goals. |
| F-006 | major | fixed | 8622f39 | `hooks/useGoals.js` | `goalFixes.test.js` | Onboarding-style profile (lose, 1,496 saved, no `targets`): `/nutrition/goals` shows 1496, no pending Save bar. Remaining wrinkle: the hint under Calories still says "Your plan suggests 1452 kcal" because onboarding uses a flat 500 kcal cut and Goals a 0.5 kg/week pace (550). |
| F-007 | major | fixed | c3359fb | `FoodEditSheet.jsx`, `utils/entryScale.js`, `nutritionTracker.js` (`updateEntry`), `NutritionTracker.jsx` | `renameFood.test.js` | Same code path as F-035. Rename calls the AI with the new name. |
| F-008 | minor | fixed | 4d38d9b | `DishInput.jsx` | none (network) | Type "roti", pick "Roti": no second `foods?q=Roti` request. |
| F-009 | minor | fixed | 6317356 | `DishComposer.jsx`, `utils/imageCheck.js`, `gemini.jsx` | none (needs a decoder) | A `plate.heic` file the browser cannot decode: toast "Couldn't read that photo. Use a JPEG or PNG picture.", nothing attached. |
| F-010 | minor | fixed | 6317356 | `DishInput.jsx` | none (UI flow) | Gemini stubbed to `200 {result:{name:"x"}}`: toast "No match found". Invalid-JSON body takes the same path (not run separately). |
| F-011 | minor | fixed | 5df875a | `utils/fuzzy.js` | `fuzzy.test.js` | Same root cause as F-033: the matcher dropped every non a-z character. Adding Hindi/emoji foods already worked; History search for "दाल" now finds it. |
| F-012 | major | fixed | b0aa93e | `DishInput.jsx` | none (UI flow) | Picked a favourite, double-clicked "Add to dinner": entries 4 -> 5 (one added). |
| F-013 | minor | **needs CTO decision** | – | – | – | Not changed. Rescale maths is right; only the step (0.5) and the singular label differ from the scenario. **Recommend:** step 1 for count units (piece, plate, bowl), 0.5 only below 1 or on request; change TC-NUT-026 to match whichever is chosen. |
| F-014 | minor | **needs CTO decision** | – | – | – | Not changed. The scenario's own expectation is marked assumed. Delete exists on History. **Recommend:** add a "Delete" (with the same confirm) to the edit sheet on Nutrition; it is a small change, but it adds UI, so it is your call. |
| F-015 | minor | fixed | 0c2265e | `hooks/useToday.js` (`useSelectedDay`), Nutrition/Water/Mind/Body pages, `DateChip.jsx` | none (needs a browser clock) | Nutrition open, clock moved +26 h, `visibilitychange`+`focus`: chip value 2026-12-14, label "Today" (was "Yesterday"), chip range moved on. |
| F-016 | cosmetic | fixed | f3c7833 | `DishInput.jsx`, `DishComposer.jsx` | none | Star on a recent: a "Favourites" group appears above "Recent". |
| F-017 | cosmetic | **needs CTO decision** | – | – | – | Not changed. "2 piece of Roti" is the stored label that `parseServing` and many entries rely on. **Recommend:** keep the stored form, pluralise only in the display (UI helper), as a separate small change. |
| F-018 | major | fixed | 4d38d9b, a0ebe13 | `DishInput.jsx`, `DishComposer.jsx` | none (UI flow) | At 375 px with the catalogue list open over the sheet, "Show calories" ran one gemini lookup, the 3 result cards showed and the list closed (was: stayed over the results). A tap landing within 350 ms of the list changing is now ignored. The exact late-arrival race was not reproduced with a real finger. |
| F-019 | minor | fixed (not run live) | 62aa36e | `netlify/functions/gemini.mjs` | none | Prompt now says a named variation is a new exercise; cache key bumped to v2 so the old "zercher squat -> Squats" is not reused. Needs a live AI run on the QA site after deploy (the function is not served by the local dev server). |
| F-020 | major | fixed | 5ab009f | `Workout.jsx` | none (UI flow) | Body, date +3 days, tapping the "Back" row in THIS WEEK: no sheet opens, no Add exercise button. |
| F-021 | major | **needs CTO decision** | – | – | – | Not changed. Logging yesterday's sets **is meant** to lower today's plan: `adaptToday.js` counts every set earlier in the week ("3 fewer chest sets today: you did 3 already (Fri)"). The yesterday log itself was right. The scenario's "today's summary unchanged" contradicts that feature. **Recommend:** keep the behaviour, change TC-BODY-010 to "today's plan may shrink by what the week already has", and separately clamp the "Done 8/1" display when more sets are logged than planned. |
| F-022 | cosmetic | fixed | f95b6a2 | `utils/waterMath.js` | `waterMath.test.js` | Ring reads "2.25 L to go". |
| F-023 | major | fixed | b0aa93e | `AddWaterSheet.jsx` | none (UI flow) | Two clicks on "Add 250 ml": one log of 250 ml. |
| F-024 | minor | fixed | 5ab009f | `DateChip.jsx`, `hooks/useWater.js` | none | Programmatic 2026-12-14 on the chip: ignored, chip stays "Today". Adding for a future day is also refused in the hook. |
| F-025 | cosmetic | fixed | f95b6a2 | `utils/waterMath.js` | `waterMath.test.js` | 2750 ml formats as "2.75 L" (Hydration, Home and Goals share `fmtWater`). |
| F-026 | cosmetic | fixed | 1da63aa | `Water.jsx`, `Meditate.jsx` | none | `/hydration` and `/mind` show the guest banner. |
| F-027 | major | fixed | b0aa93e | `SessionsCard.jsx` | none (UI flow) | Two clicks on "Add 10 min": one 10 min log. |
| F-028 | minor | fixed | 5ab009f | `DateChip.jsx`, `hooks/useMeditation.js` | none | Same chip guard as F-024; `add` refuses a future day. Checked on the water page; the Mind page uses the same chip. |
| F-029 | cosmetic | fixed | 1da63aa | `GuestBanner.jsx`, `Health.jsx` | none | `/health` as guest shows one banner: "Health reports are kept in your account, never on this device. Log in to use them." |
| F-030 | major | fixed | 8622f39 | `hooks/useGoals.js` | `goalFixes.test.js` | Saved 2200 kcal, custom: `/nutrition/goals` after reload shows 2200 and carbs 299, no pending Save bar. Cause: the plan's calories overwrote the saved targets as soon as the page loaded. |
| F-031 | minor | fixed | 8622f39 | `hooks/useUnsavedWarning.js`, `utils/leaveGuard.js`, `useGoals.js` | `goalFixes.test.js` | Edited weight, tapped the Nutrition tab: confirm "You have changes that aren't saved. Leave without saving them?"; Cancel stays, OK leaves. The browser's own Back button is not covered. |
| F-032 | cosmetic | fixed | 3843c00 | `utils/nutritionHistory.jsx` | `goalFixes.test.js` | Maintain profile 1996 kcal: carbs 248 in onboarding and Goals; "lose" still 1496/75/50/187/21. |
| F-033 | minor | fixed | 5df875a | `utils/fuzzy.js`, `History.jsx` | `fuzzy.test.js` | History search: "dl" 1 match, "दाल" 1, "कटोरी" 1, "2026-11" 2, "zzzz" none. |
| F-034 | minor | fixed | 1aad44c | `WaterHistory.jsx`, `MeditationHistory.jsx` | none | Edit a drink to 0, Save: confirm "Remove 250 ml logged at …?"; Cancel keeps 250 ml. The OK path was not clicked. |
| F-035 | major | fixed | c3359fb | same as F-007 | `renameFood.test.js` | Roti renamed "dal" (AI stubbed): one gemini request for "dal"; same id now has dal's per-100 g data and 120 kcal for 2 pieces. Failed lookup (400): entry unchanged, toast "Couldn't look up that food", sheet stays open. |
| F-036 | major | fixed | 8622f39 | `hooks/useGoals.js` | `goalFixes.test.js` | Maintain profile, weight 70 -> 75, Save: goal stays `maintain`, 2,065 kcal (maintenance for 75 kg); 70.5 gives 2,003 kcal, not a loss plan. |
| F-037 | major | fixed | 3843c00, ec296d7 | `GoalParts.jsx` (NumberTile), `hooks/useGoals.js`, `Profile.jsx` | `goalFixes.test.js` | Weight 500, 0, -5: message "Enter 20–300 kg", no Save bar; 70.5 allowed; age 8 "NutriCheck is for ages 13 and up"; height 17 "Enter 100–250 cm". |
| F-038 | minor | fixed | 1da63aa | `ProfileMenu.jsx` | none | Guest menu: Profile, Settings, Login with Google. |
| F-039 | minor | fixed | 17a6fe5 | `pages/NotFound.jsx`, `App.jsx` | none | `/does-not-exist`: "We can't find that page" with header, tab bar and a Home button. |

## Behaviour a user will notice (for review)

1. **Goals page** now shows the targets as saved instead of recomputing them from the plan on every load (F-006, F-030). A profile saved by an older build whose targets differ from the plan keeps the existing "Save" prompt.
2. **Weight edit while maintaining** keeps you on maintenance; the goal weight follows the weight until you set one yourself (F-036).
3. **Leaving the Goals or Profile page with unsaved changes** now asks first (F-031).
4. **Renaming a logged food** now costs one AI lookup and replaces its calories and nutrients (F-007, F-035). It needs a connection; offline it refuses and changes nothing.
5. **Body values outside 13–100 years, 100–250 cm, 20–300 kg** are refused on the Profile page with a message (F-037).
6. **Water reads 2.25 L / 2.75 L** instead of 2.3 / 2.8 (F-022, F-025).
7. **A page left open past midnight** moves to the new day, and Home rolls over when the tab returns (F-004, F-015).
8. **Photos the browser cannot read** (e.g. HEIC in Chrome) are refused at attach time (F-009).
9. **A guest now has a Profile link** in the account menu (F-038); Hydration and Mind show the guest banner (F-026).
10. **Exercise AI** treats named variations as new exercises (F-019), a server change that needs a deploy and a live check.

## Not done / follow-ups

- The 5 "needs CTO decision" rows above, each with a recommendation.
- Lint: the 7 errors present before this work (`use-toast.js` unused `actionTypes`, `tailwind.config.js` `require`, and others) were left alone.
- Not browser-verified: F-004 on Home past midnight, F-019 against the live AI, the OK path of F-034, F-028 on the Mind page itself.

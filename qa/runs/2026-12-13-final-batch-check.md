# QA run · 2026-12-13 · final batch check before the push to qa (guest)

- **Status:** complete
- **Branch / commit:** claude/qa-run2-recheck-750b1b = fae7fed + persona run + merge of claude/fix-s01-signed-in-failures (head d0a96e8), merge commit 7fc7fe0
- **App:** http://localhost:8891 (own `netlify dev`, Vite 5183), 375x812 unless stated, guest, invented data, real Gemini only through cached dishes. Never signed in or out.
- **Checker:** qa-runner (one pass). New failures from F-550.

## Verdict

**Safe to push to qa. No blockers.** Everything in the batch works in the live app except two small gaps (F-550 touch targets still under 44 px on a few controls, F-551 Terms wording slightly narrower than the code). Three things only a deploy can confirm are listed under "Check on the QA site".

## Totals

| Pass | Pass with a finding | Not confirmed / not run |
|---|---|---|
| 15 | 2 | 3 (F-427 signed in not run, F-501 over HTTP not confirmed, lint not clean from older files) |

## Results

| Item | Result | One line of evidence |
|---|---|---|
| F-427 Download my data (guest) | pass | Button gives `nutricheck-data-2026-12-13.json`, `application/json`, 14 KB, parses. Contains `app`, `exportedAt`, `signedIn: false` and `device` with the foods, water, exercises, custom exercises, onboarding flag; no api key, token, secret, password, Bearer or AIza text. Not in the file: theme, visits and videos-seen (device preferences, not logs). |
| F-427 Delete as guest | pass | Dialog "Delete your account and data? … It cannot be undone. Use "Download my data" first". Keep my data: dialog closes, 12 keys before and after, entries intact. Delete everything: lands on Home with empty tiles (skeleton for a moment), onboarding opens again, every food, water, meditation, exercise, profile and onboarding key gone. Left behind: `nutricheck-theme`, `nutricheck-videos-seen`, `visits` (device choices, not your data). |
| F-427 signed in | not run | Delete is not run signed in by rule; no sign-in. Buttons and confirm text for a signed-in person not seen. Covered only by the unit test with a fake Firestore (in the 1234 passing). |
| F-409 / F-410 install card and Settings button | pass | Settings: no button until the browser offers an install; with a (simulated) `beforeinstallprompt` the row "Install NutriCheck on this device" + Install app appears, tapping calls prompt() and hides it. Home: visits.days 1 = no card; days 3 = "Install NutriCheck on your phone for one-tap access." + Install app + Dismiss; Dismiss hides it, stays hidden after reload (`nutricheck-install-dismissed` = 1). iPhone Safari user agent (simulated): "Install NutriCheck: tap Share, then Add to Home Screen." Standalone display mode (simulated): hidden for both the prompt and the iPhone hint. Real iOS device not tested. |
| F-429 headers | pass | `curl -sI http://localhost:8891/` (netlify dev applies the toml block): `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=()`, and `Content-Security-Policy-Report-Only` (default-src 'self', script-src with apis.google.com, googletagmanager, google-analytics, connect-src with googleapis, firebaseio, firebaseapp, analytics, r2.dev, frame-ancestors 'none', object-src 'none'). Home, Nutrition, Body, Settings, Terms, add food with the AI, exercise logging all loaded and worked; the console shows no CSP lines (only the known r2.dev video CORS errors from localhost). `camera=()` blocks live camera access in the page; the photo button uses the file input, which is not affected, but this was not tested with a real camera. |
| F-428 Terms "Analytics and AI" | pass with a finding | Section renders. Spot-checks against code: (1) food_added sends only meal, via, for_today, signed_in (`nutritionTracker.js:285,303`), so "does not receive the foods you type or pick" is right; (2) the `landing_search` event sends the food from a search link (`NutritionTracker.jsx:121`), matches "the one exception"; (3) goal_set sends the goal kind and a custom_targets flag, not numbers (`Onboarding.jsx:136`, `useGoals.js:130`), matches. Gemini claims match `gemini.mjs`; lab paste "Send to our AI" is real (`PasteResults.jsx`). Gaps: `exercise_added` also sends the calories burned (`exerciseTracker.js:74`), not listed; the identifier filter removes many lines (patient, DOB, phone, address, doctor, ID: `utils/health/identifiers.js`), not only "the line with a name" (the text understates, not overstates). F-551. Still needs the CTO/legal read the commit asks for. |
| F-413 MET values | pass | `exercises.js:59` rowing [3.5, 4.8, 8.5], `:171` circuit [3.5, 4.3, 8.0], comments cite the 2011 Compendium codes 02071 and 02035; light < moderate < hard kept. Covered by the passing unit tests. |
| F-425 touch targets (44 px) | pass with a finding | Header, footer links, bottom nav, Home tiles (100x44), Add food and Add exercise buttons, steppers, meal chips are 44 px or more at 375 px; no horizontal scroll (scrollWidth 375). Still under 44: History row buttons favourite/edit/delete 32x32, Settings "Log in" 63x32, Home "Set goals" 85x32 (the goals nudge), Body chart metric chips Volume/Reps/Sets/Calories 24 px tall, inline links "Set your goal" (14 px) and "Change your daily water goal →" (16 px). Week-chart bars are 38 px wide and 110-140 px tall. F-550. |
| F-426 theme follows the device | pass | Fresh (no `nutricheck-theme`): OS light gives `dark` class off, OS dark gives it on, nothing stored. Settings toggle to dark stores `nutricheck-theme=dark` and it stays dark after a reload while the OS says light. |
| F-411 food page title and description | pass | Ran `scripts/calorie-pages.mjs` (121 pages pass its checks) and read `dist/calories/*/index.html`: all 121 have title at most 60 and description 70-160 characters (banana 59/149, aloo-paratha 59/155, besan-chilla 59/153, almonds 56/140, paneer 60/138); every page has a canonical URL and JSON-LD that parses; banana's is a `@graph` with WebPage, breadcrumb and more. Not served by `netlify dev` (404 for `/calories`), so I read the built files, not a browser render. |
| F-505 default target wording | pass | No-profile guest: Home tile "105 · No daily goal yet"; Nutrition ring "/ 2,000 kcal (default)" and "No daily goal yet. Set your goal" (link to Goals). Same words on both. |
| F-500 offline text | pass | Fetch rejecting, onLine false, Add food "ragi mudde": toast "Couldn't get nutrition: You look offline. Your entries are saved on this phone; try again when you're back online." The retry button counts down. |
| F-503 custom rep exercise | pass | "cable woodchopper": AI card now has a Core chip; Add opens sets × reps × kg (3 × 12, weight empty), logged as "Cable Woodchopper · 3 × 12", stored `kind: "reps"`, `kg: 0`. Not confirmed: tapping the Core chip did not visibly change the choice and the exercise was stored as category "other" ("other: 3 sets" in the day's sets). |
| F-507 meal chips at 320 px | pass | Breakfast, Lunch, Snack, Dinner as a 2x2 grid at 320 px (and 375 px), each 138 px wide, nothing past the right edge; the only element beyond 320 px is the "More" chip inside the horizontal chart scroller (intended). |
| F-502 / F-506 / F-501 (code and test) | pass | `npm test -- --run` 87 files, 1234 tests pass (includes `tests/unsubscribe.test.js` and the reminder tests). With fake users: morning run (10:00 IST) with food logged today and nothing yesterday sends nothing (F-502); evening "nothing logged" email without ideas no longer says "pick an idea below" (F-506). One rendered evening email (fake user, fake secret): subject "You're 30 g short on fiber today: an easy fix inside"; headers `List-Unsubscribe: <https://qa-site.example/.netlify/functions/unsubscribe?u=…&t=…>` and `List-Unsubscribe-Post: List-Unsubscribe=One-Click`; footer "Unsubscribe with one click" link; plain-text part with the same unsubscribe URL. |
| F-501 unsubscribe link end to end | pass (fake store) / not confirmed over HTTP | The real `handle()` with a fake store: GET with the signed link = 200 "You are unsubscribed", one write `{reminders:{email:false}}` merged; the mail app one-click POST = 200 and the same write; a tampered signature = 400 and no write. Over HTTP: `netlify dev` returned 404 for `/.netlify/functions/unsubscribe` (it did not load that one function, even a copy of it; the other functions load), while the Netlify bundler (`@netlify/zip-it-and-ship-it`) lists and zips `unsubscribe` as a normal v2 function, and a plain `import()` of the file works. So it is a local-dev quirk or a local registry problem I could not explain; the real link needs one click on the QA site. |
| Smoke: onboarding, food, water, meditation, exercise, reload, History, Goals | pass | After the delete: onboarding steps 1-5 (Stay healthy, 34 y, 170 cm, 72 kg, lightly active) give 1,996 kcal, 2.5 L water, 10 min mind; added 1 banana (105 kcal), 250 ml water, 10 min meditation, Chest press 3 × 10 and the custom exercise; reload: all kept (foods 1, water 250, meditation 10, exercises 2); History lists the banana with sugar 14.4 g (est.); Goals shows 72 kg, 1996 kcal, protein 100 g, fat 67 g, carbs 248 g. |
| `npm test -- --run` | pass | 87 files, 1234 tests, 0 failures. |
| `npx vite build` | pass | Builds, PWA precache 8 entries. |
| `npm run lint` | not clean (not from this batch) | 7 errors and 2 warnings, all in files this batch did not touch: `.claude/workflows/qa-sprint.js` and `qa/team/workflows/qa-sprint.js` (parse error: `return` outside a function), `WelcomeModal.jsx` unused `motion`, `DarkModeContext.jsx` and `ProfileContext.jsx` fast-refresh, `use-toast.js` unused `actionTypes`, `tailwind.config.js` `require`; warnings in `DishInput.jsx` hooks deps (DishInput.jsx changed by 2 lines in this batch, the warnings are about older code). Same errors on the earlier build. |

## Failures

### F-550 · F-425 touch targets (remaining under 44 px)
- **Severity:** minor
- **Seen:** At 375 px, `pointer: coarse` true: History row buttons (favourite, edit, delete) 32x32; Settings "Log in" 63x32 (the email-reminders row, `py-1.5`); Home "Set goals" 85x32; Body chart metric chips (Volume, Reps, Sets, Calories) 24 px tall; inline links "Set your goal" 14 px and "Change your daily water goal →" 16 px.
- **Expected:** at least 44x44 for the primary controls (F-425).
- **Repro:** open /history, /settings, / and /body at 375x812 and measure `getBoundingClientRect()`.
- **Suspected file:** `src/pages/History.jsx` (EntryRow buttons ~lines 80-90), the Settings login button, the Home goals nudge, the Body chart toggle (a separate component from `WeekChart.jsx`, which was fixed).

### F-551 · F-428 Terms wording
- **Severity:** minor
- **Seen:** The Analytics text lists the "amount in ml or minutes, the exercise and its category, the meal" but `exercise_added` also sends the calories burned (`src/utils/exerciseTracker.js:74`); and it says the pasted lab text goes to Gemini "after we remove the line with a name", while the code removes many identifier lines (patient, DOB, phone, address, doctor, ID: `src/utils/health/identifiers.js`).
- **Expected:** list calories burned; describe the filter as "lines that look like names, phone numbers, addresses or IDs".
- **Repro:** read `src/pages/Terms.jsx` line 6 against the two files.
- **Suspected file:** src/pages/Terms.jsx.

## Check on the QA site (cannot be done locally)
1. **REMINDER_SECRET** must be set on Netlify: without it `unsubscribeUrl()` is null and the email falls back to the old Settings link (no List-Unsubscribe header). Send one test reminder and confirm the header and the footer link.
2. Click that unsubscribe link once and confirm the reminder switch in Settings turns off (local `netlify dev` returned 404 for the function).
3. Open the live site with the console open and look for `[Report Only]` lines from the CSP; widen the list before switching to enforcing.
4. Signed in: Download my data and Delete my account and data (the confirm text and the recent-login rule).
5. A real iPhone for the Add to Home Screen hint.

## Observations (not failures)
- Delete removes data but keeps `nutricheck-theme`, `nutricheck-videos-seen` and `visits` (device choices); fine, but "clears all nutricheck-* keys" is not literally true.
- The unsubscribe GET link changes the setting on a plain GET (needed for the visible link); a mail scanner that opens links could unsubscribe someone without a click. The one-click POST is the standard way; consider a confirm page for the visible link if scanners are a worry.
- The Add exercise and Add food sheets stay open after a log (shows "Added") and need a Close tap; unchanged.

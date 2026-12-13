# QA run · 2026-12-13 · QA site check of the deployed batch

- **Status:** complete
- **Branch:** claude/qa-run2-recheck-750b1b
- **App:** https://qa--nutrichecks.netlify.app, 375x812, real Gemini, QA Firebase. Guest checks ran on the same deploy's permalink host https://6b1e225417f9d8174c190193--nutrichecks.netlify.app (separate storage, so the signed-in session on the `qa--` host was untouched).
- **Checker:** qa-runner. New failures from F-600.

## Build confirmed
Newest qa deploy 6b1e225417f9d8174c190193, state ready, commit a887a757, 2026-12-13 04:43 UTC (branch-deploy). Page serves `assets/index-BjjRK30I.js`, response has `content-security-policy-report-only`, Terms has "Analytics and AI". Right build.

## Part 1 results (guest)

| Item | Result | Evidence |
|---|---|---|
| F-019 exercise AI variation | pass | Three not-in-list names: "zercher squat" gave its own "Zercher squat" card (Legs); "landmine press" gave its own card (Shoulders); "pendlay row" matched the catalogue's "Bent-over row" (Back). Three different, sensible answers, no repeat of the old "Squats". Note: Pendlay row is a named variation but was folded into Bent-over row (see observations). |
| AI food: "2 dhokla pieces" | pass | 162 kcal, 5 g protein, C 23 g, F 6 g, "2 pieces · ~90 g". Added; Home and Nutrition show 162 kcal after reload. |
| AI food: "1 bowl dal" | pass | dal 150 kcal, 9 g protein, C 18 g, F 5 g (Dal Tadka 185, Dal Palak 140). |
| AI food: "250 g paneer" | pass | 725 kcal, 45 g protein, C 3 g, F 58 g, "250 g": right for paneer (about 290 kcal/100 g). |
| Security headers | pass | `curl -sI`: content-security-policy-report-only (default-src 'self' …), permissions-policy `camera=(), microphone=(), geolocation=()`, referrer-policy strict-origin-when-cross-origin, x-content-type-options nosniff, x-frame-options DENY. |
| CSP report-only violations | pass (findings only) | One console line: "Connecting to https://www.google.com/images/cleardot.gif violates connect-src …; report-only, no action" (Google sign-in frame probe). Nothing visibly broke. Other console noise, not CSP: r2.dev exercise clips blocked by CORS (no Access-Control-Allow-Origin on the bucket) on every Body page load; Firebase Analytics warns that the local measurement ID G-5R931Z9N0W does not match the one fetched from the server (undefined), and a `gtag/js?id=undefined` script is requested. See F-600 and F-601. |
| Install card (2nd visit) | pass | With visits.days=3 and a synthetic `beforeinstallprompt`: card "Install NutriCheck on your phone for one-tap access." + Install app + dismiss ×; dismiss writes `nutricheck-install-dismissed=1`, hidden after reload. (Real install prompt and iPhone not tested.) |
| Download my data (guest) | pass | `nutricheck-data-2026-12-13.json`, application/json, 2.4 KB, parses, keys app/exportedAt/signedIn:false/device; no secret-like text. |
| Delete my account and data (guest) | pass | Dialog "Delete your account and data? … It cannot be undone. Use "Download my data" first". Keep my data: closes, 1 entry and all keys intact. Delete everything: lands on Home, empty tiles, onboarding opens again, profile, goals, entries and onboarding flag gone; left `nutricheck-theme`, `nutricheck-install-dismissed`, `nutricheck-videos-seen`, `visits` (device choices). |
| Terms | pass | "Analytics and AI" section renders, no horizontal scroll (375). Wording gaps already in F-551 (calories burned, identifier filter). |
| Theme | pass | OS dark gives dark, OS light gives light, nothing stored; Settings toggle stores `nutricheck-theme=dark` and wins. |
| Cardio search | pass | "running" lists Running (distance), Running / jogging (time) with no AI; "cycling" lists Cycling (distance/time); "walking" lists Walking (steps/distance/time). Typing the word "cardio" matches nothing and only offers the AI (observation). |
| Future-day preview | pass | Body date picker allows up to 2027-01-10; 2026-12-16 shows "Rest day", "Planned for Wednesday 16 Dec; you can log it on the day.", no Add exercise button, nothing stored. Nutrition's picker stops at today. |
| Onboarding to Home | pass | Stay healthy, 34 y, 170 cm, 72 kg, lightly active: 1,996 kcal, 2.5 L water, 10 min mind; Home shows them. |
| Reload keeps data | pass | After reload Home and Nutrition still show the 2 pieces of dhokla (162 kcal, 1,834 left). |
| Invalid unsubscribe link | pass | `GET /.netlify/functions/unsubscribe?u=x&t=bad` returns 400 "This link is not valid … You can turn reminders off in Settings" (not a 502). |

AI lookups used on the QA site as guest: 6 (3 exercises, 3 foods) of 15.

## Part 2 results (signed in as saurabh.saha91@gmail.com; the pane was already signed in on the QA host)

| Item | Result | Evidence |
|---|---|---|
| TC-SCI-037 live (AI read) | pass | Pasted "CRP: <0.5 mg/L (0-5)", "Urine protein: Absent", "Haemoglobin 130 g/L (120-150)", "QA Mystery Factor 7.7 zz (1-9)". The on-device reader listed the two bad lines under Problems ("line 1: could not read a number (…)", "line 2: …"). The live AI read (`health-parse` 200) said "Here is what we read: 2 results. 2 lines could not be used and were left out." Review kept Haemoglobin 130 / g/L / 120 / 150 and QA Mystery Factor 7.7 / zz / 1 / 9 exactly as typed (no unit swap, no invented number); the <0.5 and Absent items were not kept as numbers and not silently dropped (listed and counted). A "Haemoglobin: the unit g/L is not the usual g/dL" check shown. |
| TC-HLTH-003 consent screen | not confirmed | This account has already agreed: Health opens straight to "Add results", no consent card (it cannot be reset without deleting the account's data). |
| TC-HLTH-004 paste, review, save | pass | "Hemoglobin 11.2 g/dL (12-15)  Vitamin D 18 ng/mL (30-100)": two rows with the lab's own ranges, both flagged Low; date defaults to today; after the tick and Save: toast "Report saved", "2 out of range · 0 other results", "Latest report 13 Dec 2026. Next report due in 26 weeks (13 Jun 2027).", groups Vitamins (1) and Blood count (1), "Questions for my doctor (2)". |
| TC-HLTH-006 five reads a day | pass (retry not confirmed) | Reads 1 to 5 (`health-parse` 200 each); the 6th distinct paste got 429 and the text "You can read 5 pastes a day. Try again tomorrow, or add results by hand." A retry of the same paste being free is not reachable from the UI (each click makes a new pasteId; only the automatic retry after an error reuses it): covered only by the unit test. Note: reading is done on the device first; only "Send to our AI and read" counts, and it is offered only when the device reader had problems with a line. 5 of the day's reads are now used on this account. |
| TC-HLTH-009 enter by hand | pass | "Or type the results in by hand", Add a result: value "abc" gives "The value must be a number, zero or more." and Save is blocked ("Fix the marked values"); "-5" gives the same; "13" with g/dL and range 12 to 15 flags Normal, saves, "Report saved", "1 out of range · 1 other results" (the other is the in-range one). |
| F-100 reminder switch | pass (online only) | Settings, Email reminders switch off: stays off after reload; back on: on. The offline path (write fails after 10 s, rollback, toast) cannot be forced from the pane; not confirmed live. |
| Download my data (signed in) | pass with a finding | `nutricheck-data-2026-12-13.json`, application/json, 31 KB, signedIn true, `device` and `account` sections (profile, intakeHistory 7, exercises 4, water 2, meditation 0, healthSupplements, healthMeta 2, healthPeople); no secret-like text. But the lab reports I had just saved are not in it: `healthPeople` is an empty array. F-600. |
| Delete my account and data (signed in, dialog only) | pass with a finding | Dialog: "This erases your profile and goals, every food, exercise, water, meditation and lab-report entry, your favourites and settings, and your NutriCheck login. It also clears this device. It cannot be undone. Use "Download my data" first if you want a copy." Keep my data closed it, still signed in. Delete was not run (rule). The "lab-report entry" promise is not kept by the code: F-600. |
| Guest-to-account merge | not run | Needs a sign-out. Incidental: the Health page still showed the earlier notice "Your account's goals were kept: This account already had goals, so we kept them. The goals set on this device were not used." |

Cleanup: the two QA lab reports I saved were deleted from History (the pane cannot answer a native confirm, so I answered it from the page for my own two QA reports only); guest data on the permalink host was erased by the delete test; reminder switch restored to on. Nothing else changed on the QA account.

## Waiting on config (not failures)
- `test-reminder` (needs GMAIL and FIREBASE_SERVICE_ACCOUNT on the QA site).
- Admin pages (not opened).
- Unsubscribe with a VALID signed link, and the List-Unsubscribe headers in a real email (needs REMINDER_SECRET, mail settings). Only the invalid-link 400 page was checked (pass above).

## Failures

### F-600 · F-427 · FIXED (rechecked on deploy 338f90c, see below) · Lab reports are missing from "Download my data" and are not erased by "Delete my account and data"
- **Severity:** major (health data is the most sensitive data the app holds; the dialog promises it is erased)
- **Seen:** Signed in as saurabh.saha91@gmail.com on the QA site, I saved two lab reports (visible on Health and History). "Download my data" then returned `account.healthPeople = []`, with no report in the file (31 KB, `Hemoglobin` and `Haemoglobin` appear nowhere). Delete was not run, but `eraseData` uses the same list, so it would skip them too and the user document delete would leave the `reports` subcollection behind in Firestore.
- **Expected:** every saved lab report is in the download, and is deleted with the account.
- **Cause:** `src/utils/accountData.js` lines 29-31 and 41-47 list `users/{uid}/healthPeople` and walk the documents it returns. The app never writes a `healthPeople/me` document, only `healthPeople/me/reports/{id}` (`src/utils/health/store.js:20-22`, the owner doc is only ever deleted at line 59). A Firestore collection listing does not return a parent that has no document, so the list is empty. `tests/accountData.test.js` lines 25-26 pass because the fixture invents a `users/u1/healthPeople/me` document that real data does not have.
- **Repro:** sign in, Health, add one report, Settings, Download my data, open the JSON: `account.healthPeople` is `[]`.
- **Suggested fix:** always include OWNER_ID "me" (and any ids found by the listing) when exporting and erasing, i.e. list `users/{uid}/healthPeople/me/reports` directly; change the test fixture to omit the `healthPeople/me` document. (`deleteAllHealth` in `src/utils/health/store.js` already deletes `reportsCol` directly, the same pattern.)
- **Needs:** a signed-in erase check on the QA site after the fix (delete only an account made for it, never the QA admin).

### F-601 · exercise video clips blocked by CORS on the QA site
- **Severity:** minor (config)
- **Seen:** every Body page load logs "Access to fetch at 'https://pub-f616be8e9b3147ea8fd7502e3845f43b.r2.dev/…mp4' from origin 'https://qa--nutrichecks.netlify.app' has been blocked by CORS policy: No 'Access-Control-Allow-Origin'" (chest-press, pushdown, curl, hammer, leg-raise, bench-incline). The CSP allows r2.dev, so this is the bucket's CORS list, not the headers.
- **Expected:** clips load on the QA site (and production).
- **Fix:** add the QA and production origins to the R2 bucket's CORS rules. Check whether production already has it.

### F-602 · Firebase Analytics measurement ID mismatch on the QA site
- **Severity:** cosmetic (config)
- **Seen:** console warning on every page "@firebase/analytics: The measurement ID in the local Firebase config (G-5R931Z9N0W) does not match the measurement ID fetched from the server (undefined)" and a script request to `googletagmanager.com/gtag/js?l=dataLayer&id=undefined`. The QA Firebase project has no Analytics property wired to that ID, so QA events may be going nowhere or to the production property.
- **Fix:** set the QA project's own measurement ID (or disable analytics on QA) so test traffic does not pollute production analytics.

## Observations (not failures)
- "pendlay row" was matched to the catalogue's Bent-over row instead of becoming its own card, while "zercher squat" and "landmine press" did. Acceptable (a close match), but F-019 asked that named variations be new exercises; the AI's call is a judgement.
- Typing the word "cardio" in Add exercise matches nothing locally (running, walking, cycling do); the AI offers a "Cardio" card.
- CSP report-only is quiet: one log line (Google's `cleardot.gif`); safe to move to enforcing after a signed-in pass (sign-in, Firestore, Analytics) with the console open.
- The delete test on a guest leaves theme, install-dismissed, videos-seen and visits keys (device choices), as before.

## Verdict
**S01 is close but not ready to close: reopen F-427 as F-600.** Everything else in the batch works on the real deployment (F-019 live, AI food numbers sane, headers and CSP report-only live, install card, Terms, theme, cardio, future-day preview, guest download and delete, TC-SCI-037 live, TC-HLTH-004/006/009, F-100 online, invalid unsubscribe link 400). F-600 is a small fix with a real privacy cost (deleted accounts would keep lab reports), so fix it, re-run the signed-in export check, then close. The CTO's config items (GMAIL, FIREBASE_SERVICE_ACCOUNT, REMINDER_SECRET) and F-601/F-602 do not block closing the sprint.

## Totals
- Pass: 21 (16 guest or build, 5 signed in: SCI-037, HLTH-004, HLTH-006, HLTH-009, F-100)
- Fail: 1 (F-427 signed in: F-600)
- Not confirmed or not run: 4 (HLTH-003 consent, retry-is-free, F-100 offline, guest-to-account merge)
- Waiting on config: 3 (test-reminder, admin, valid unsubscribe link)

## Recheck of F-600 (deploy 338f90c9, bundle index-DPOB1EDT, ready 2026-12-13 05:01 UTC)

**F-600: fixed.** Signed in as saurabh.saha91@gmail.com (the pane's session; I cleared only the service worker and cache to load the new bundle, not storage or login). Saved two invented reports by hand, "QA Ferritin 45 ng/mL" and "QA Zinc 70 ug/dL". Settings, Download my data (`nutricheck-data-2026-12-13.json`, 32 KB, signedIn true, no secret-like text): `account.healthPeople` = one person `me` with both reports under `reports`, each with its marker, name and value as entered. The rest of the account is in the same file: profile section (goals `recommendedIntake`, `profile`, favourites, reminders, authInfo), intakeHistory 7 (foods), exercises 4, water 2, healthMeta 2, meditation 0 and healthSupplements 0 (none in this account), new `reminderLog` and `supplementReminderLog` sections (0), and 10 device keys.
Delete dialog (opened, not run): "This erases your profile and goals, every food, exercise, water, meditation and lab-report entry, your favourites and settings, and your NutriCheck login. It also clears this device…". "Keep my data" closed it, still signed in, nothing changed.
Cleanup: both QA reports deleted with the app's own Delete in History (History shows "No saved reports yet").
Not rerun: the erase itself (never run signed in); the unit tests for the fix are the evidence there.

Updated verdict: nothing else in S01 blocks closing. Remaining: the waiting-on-config items (test-reminder, admin, valid unsubscribe link) and the minor F-601 (R2 CORS) and F-602 (analytics ID).

## Recheck of F-450 (deploy c5acbc2e, bundle index-B4Ds9I4q, guest)

Newest qa deploy with commit_ref c5acbc2 was ready (id 6b1e2859df49d38f8bd8c211). The `qa--` host holds the signed-in session, so the guest run used this deploy's permalink host (fresh storage). Never signed in or out.

**F-450: fixed. Pass on all four parts.**
1. `/nutrition?q=250 g paneer`: sheet opens with Amount "250 g" and cards (paneer 725, Pan-Seared Paneer 795, Tawa Masala 840). After tapping the paneer card: Amount "250 g", summary "250 g of paneer · P 45g · C 3g · F 58g", button "Add to breakfast · 725 kcal". Stored entry dish "250 g of paneer", calories 725. History: "250 g of paneer · 725 kcal"; Nutrition and Home total 725 (after more entries, 1,190 then 1,915, equal to the stored sum each time).
2. "200 g dal": Amount 200 g, card 120 kcal, "200 g of dal". "500 ml milk": 500 ml kept, 305 kcal, "500 ml of milk". "2 bowls dal": "2 bowls · ~500 g", 300 kcal. "1 bowl dal" in a fresh sheet: Amount "1 bowl", known dish 150 kcal, stored "1 bowl of dal" (unchanged). "2 roti and 100 g dal": offers "Split into 2 foods": Roti 2 piece 210 kcal, Dal 100 g 105 kcal; added both, stored "2 piece of Roti" and "100 g of Dal", shown "2 pieces of Roti" / "100 g of Dal". "3 eggs": 3 pieces, about 150 g, 233 kcal. Recent card "paneer · 250 g": reopens as 250 g, 725 kcal, stored "250 g of paneer" again. Edit sheet on the 250 g entry: Amount 250 in "grams"; 300 gives 870 kcal and, saved, "300 g of paneer" (870); back to 250 gives 725 and "250 g of paneer"; unit stays grams.
3. Absurd amounts: "6000 g rice": "That amount looks wrong. Use 1 to 5000 g." no cards, nothing added (4 entries before and after). "20000 kcal rice": "That amount looks wrong. Use 0.1 to 100." nothing added.
4. Smoke: Add water 250 ml, log Chest press 4 sets (12×27.5, 10×30, 8×35, 6×40), reload Home: 1,915 kcal eaten, Body 4 of 20 sets, Hydration 250 ml, all still there.

Minor, not blocking: the "20000 kcal rice" message says "Use 0.1 to 100" (that is the range for a count of servings, not kcal, so it reads oddly); the sheet's amount can carry over from the previous lookup when text is replaced programmatically (not reproduced with real typing, so not a failure). AI lookups used on this IP today: about 14 of 15 (several cached).

Nothing else in S01 blocks closing. Open items unchanged: config-dependent checks (test-reminder, admin, valid unsubscribe link) and minor F-601, F-602.

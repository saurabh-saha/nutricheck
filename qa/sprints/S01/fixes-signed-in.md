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

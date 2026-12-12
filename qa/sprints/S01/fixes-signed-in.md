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

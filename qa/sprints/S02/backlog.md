# Sprint S02 backlog (DRAFT for the CTO)

- **Status:** S01 closed 2026-12-13; draft backlog for the CTO, written 2026-12-13
- **Sources:** S01 run files in `qa/runs/`, `qa/sprints/S01/fixes*.md`, `qa/market/2026-12-market-comparison.md` (branch `claude/market-research-0d3354`), `qa/config.yml` (max 8 tasks a sprint, 2 devs)
- **Rule:** S01 must be deployed, live-checked and promoted first. S02 starts from what that shows.

## Spill-over from S01

| # | Item / source | Why it spilled | Who acts | Suggested position in S02 |
|---|---|---|---|---|
| 1 | Three QA-site settings for Branch deploys: `FIREBASE_SERVICE_ACCOUNT` (QA project key), `GMAIL_USER`, `GMAIL_PASS` | CTO decision to leave them out of S01; the real reminder email, the valid unsubscribe link end to end, the admin pages and the test-reminder button (F-101) are untested live | CTO sets, tester verifies | Before S02 starts, with 0.3 |
| 2 | First real unsubscribe and email run may happen on production | Accepted risk | CTO accepts; tester watches the first send | With S02 task 2 |
| 3 | F-601 exercise videos blocked by CORS on the QA site | Storage bucket setting, not code | CTO adds the QA origin to the R2 CORS rules; tester checks production | CTO before S02; tester at the first live check |
| 4 | Throwaway-account delete test; legal read of the Terms "Analytics and AI" section | Needs a person; deletes data | CTO | Before S02 starts, with 0.2 and 0.4 |
| 5 | Not confirmed live: TC-HLTH-003 consent, free retry of a read paste, F-100 offline write, guest-to-account merge | Needs a reset account, a real offline device, a sign-out | Tester, with the CTO | First live-check pass of S02 |
| 6 | F-550 (a few controls under 44 px), F-551 (Terms narrower than the code), custom-exercise Core chip not visibly selecting | Minor | Dev | Fold into S02 task 8 (leftovers) |
| 7 | F-504 (sugar line for guests), F-415, F-401, F-420, F-417, F-418, F-408, F-412 (reminder time zones), F-407 (copy yesterday) | Deferred or needs a data change | Dev | S02 task 8; F-504 is item 9; F-407 and F-412 are tasks 5 and 7 |
| 8 | Re-run run 2's 60 blocked and 36 skipped scenarios on the final build | Never re-run on fixed code | Tester | First tester pass of S02 |
| 9 | Second QA user (DATA-011, SEC-007), ADM-006 upload, PER-016/017 on a throttled browser | Needs a second account or a real device | CTO provides, tester runs | S02 QA plan |
| 10 | Housekeeping: outdated memory note (QA account is now saurabh.saha91@gmail.com); F-602 Analytics ID mismatch on the QA site; catalogue statuses and "Last run" date are stale | Admin | CTO / lead | Before S02 starts |

## 0. Before S02 starts (S01 loose ends, not S02 work)

| # | Item | Why |
|---|---|---|
| 0.1 | Deploy `qa`, live-check F-019 (exercise AI), the lab paste with "<0.5", delete/export, install card, headers (watch the console for CSP reports) | Nothing since the first 39 fixes has been seen on the QA site |
| 0.2 | CTO or legal reads the new Terms section (F-428) | Written from the code, not by a lawyer |
| 0.3 | Set `GMAIL_USER`, `GMAIL_PASS`, `ADMIN_EMAILS` on the QA site (F-101), send one real test reminder | Only a real send proves the email |
| 0.4 | Test account delete with a throwaway Google account, never the shared QA admin | It erases data |
| 0.5 | Persona run results are in (`qa/runs/2026-12-13-persona-run.md`: 0 Quit, 1 Hurts = reminder email had no way out, being fixed in S01); F-504 added to section 1 | Done |
| 0.6 | Rerun the 60 blocked and 36 skipped scenarios of run 2 on the fixed build | Never re-run on fixed code |

## 1. Proposed sprint scope (8 tasks, ranked)

Ranked by persona impact divided by effort. S = up to 2 days, M = 1 to 2 weeks.

| Rank | Task | Source | Effort | Impact | Dev |
|---|---|---|---|---|---|
| 1 | **Reviewed Indian food table**: import the top ~150 most-logged dishes from IFCT 2017 with the source shown, so the same dish gives the same number every time; add the matching public calorie pages (market gap 2 and 15) | Market, TC-SCI-007 | M | Quit if numbers wobble | dev-1 |
| 2 | **Reminder email: unsubscribe link and content fixes** from the tester's findings | TC-GRO-016 | S | Hurts, legal risk | dev-2 |
| 3 | **Voice entry (Hindi/Hinglish) on Android Chrome**, behind feature detection, hands the text to the existing lookup; keyboard-mic hint elsewhere | Market gap 3 | S-M | Hurts | dev-2 |
| 4 | **Gym basics**: rest timer, personal-record badge, autofill from the previous session (supersets later) | Market gap 4 | S | Hurts | dev-1 |
| 5 | **Repeat a day / saved meals**: "add yesterday's meals" and one-tap save a meal; first measure taps for a returning user | F-407, EASE-006, market gap 7 | S-M | Hurts | dev-2 |
| 6 | **Web-push reminders** (service worker, token store, schedule, ask permission on tap on iOS) | Market gap 5 | M | Hurts (return rate) | dev-1 |
| 7 | **Per-user reminder time zone** (needed by 6 and by the email) | F-412 | S | Minor in India, Hurts abroad | dev-2 |
| 8 | **Fixes from S01 leftovers**: F-401 gym block restart on one edit, F-420 reload on app update wipes a form being typed, F-417 iPhone Safari storage warning, F-418 two tabs lose a water glass | S01 | S each | Minor to Hurts (F-420) | dev-1 |

| 9 (if capacity) | **Sugar line for guests**: a daily sugar total against the WHO guide (under 10% of calories) on Nutrition, or "not tracked yet" | F-504, TC-PER-027, P8 | S | Minor to Hurts for P8 | dev-2 |

Stretch if time is left: share a day or workout (`navigator.share`), home-screen quick actions (app shortcuts), F-415 rounding drift (needs the original amounts stored on the entry), F-408 hostile link handling.

## 2. Next sprint after S02 (not now)

Barcode scanner (check Indian pack coverage first), Hindi/Hinglish input check and number words, micronutrient depth through the IFCT import, supersets.

## 3. Decided not to build

Wearable or Health Connect sync (needs a native wrapper), human coaching and community, a full Hindi interface, a guided-meditation library, iOS notification action buttons, any paywall on photo logging (cap it, do not gate it).

## 4. QA plan for S02

1. New scenarios for each task above, written first and reviewed twice (config `review_passes: 2`).
2. One tester, one pass, local backend with the Gemini key; guest first, then one signed-in run on the QA admin account.
3. A second QA user is still needed for DATA-011 and SEC-007; decide whether to create one.
4. Still unrun from S01: market scenarios are now researched; PER-016/017 offline need a real throttled browser; the persona run's Quit/Hurts items feed this backlog.
5. Live-check list after the deploy, the same as section 0.1.

## 5. Open questions for the CTO

- Is voice (3) worth doing before web push (6)? Voice helps the first minute, push helps day 7.
- Is the Terms text acceptable as drafted, or does it need legal?
- Keep the 2-dev, 8-task limit, or raise it for a larger S02?

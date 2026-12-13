# Sprint S01 report for the CTO

Drafted by the manager from the files in `qa/` only, checked and completed by the lead on 2026-12-13. Numbers were counted from the run tables, not copied from totals rows.
Sources: `qa/test-cases.md`, the run files in `qa/runs/`, `qa/sprints/S01/fixes.md`, `fixes-signed-in.md`, `qa/market/2026-12-market-comparison.md`, `qa/config.yml`. There is no `board.md`: fixes were done in batches, so the 8 tasks a sprint / 4 per dev caps could not be checked.

## 1. Outcome in 5 lines
1. **Goal:** test the whole app (481-scenario catalogue) as guest and signed in, then fix what failed.
2. **Shipped to `qa`:** about 85 fixes and new features in five batches (first-run bugs, signed-in bugs, run-2 bugs plus the CTO's decisions, persona bugs, and the F-600 / F-450 blockers found by the last live checks).
3. **Deploy state:** the QA site (`qa--nutrichecks.netlify.app`) is built by Netlify from `qa`, on the QA Firebase project. F-600 (lab reports in export and delete) and F-450 (a picked "250 g paneer" no longer becomes 250 bowls) were both re-verified live, the last on deploy c5acbc2.
4. **Live check on the QA site:** 21 pass, 1 fail (F-600, since fixed and re-verified live), 4 not confirmed, 3 waiting on settings the CTO chose not to set yet.
5. **Risks:** account delete never run on real Firebase data; Terms text not lawyer-read; reminder email and unsubscribe never sent for real.

## Numbers
| | Count |
|---|---|
| Scenarios in the catalogue | 481 (477 active, 4 retired) |
| Failures in the first two runs | 39 + 63 = 102 |
| Fixes and features shipped | about 85 |
| Moved on to S02 | see section 5 |

## 2. The runs, in order
| # | Run file | Covered | Pass | Fail | Blocked / skipped / not confirmed | Total |
|---|---|---|---|---|---|---|
| 1 | 2026-12-12.md | Whole catalogue, guest | 134 | 39 (12 major, 20 minor, 7 cosmetic) | 46 blocked, 3 skipped | 222 |
| 2 | 2026-12-12-run2.md | 255 new + 12 rewritten | 108 | 63 (22 major, 37 minor, 4 cosmetic) | 60 blocked, 36 skipped | 267 |
| 3 | 2026-12-13-local-backend.md | 7 scenarios that needed a local backend | 7 | 0 | 0 | 7 |
| 4 | 2026-12-13-signed-in.md | Signed in as QA admin | 24 | 6 (F-100..F-105: 2 major, 4 minor) | 21 blocked | 51 |
| 5 | 2026-12-13-blocked-round-2.md | Sign-in merge, heavy user, backend | 10 | 5 (F-300..F-305: 3 major) | 0 | 15 |
| 6 | 2026-12-13-recheck.md | Recheck of F-100..F-105, F-300..F-305 | 10 (1 only in logic) | 0 | 2 not run | 12 |
| 7 | 2026-12-13-run2-recheck.md | Recheck of run 2's 63 failures | 28 fixed | 34 still failing (9 major, 23 minor, 2 cosmetic) | 1 not confirmed | 63 |
| 8 | 2026-12-13-persona-run.md | Persona, ease, reminder email | 12 (+4 with a finding) | 4 | 6 not run | 26 |
| 9 | 2026-12-13-run2-fixes-check.md | Live check of the run-2 fixes | 15 | 2 (F-450, F-451) | 0 | 17 |
| 10 | 2026-12-13-final-batch-check.md | Check before the big push to qa | 15 (+2 with a finding) | 0 (F-550, F-551 noted) | 3 not confirmed | 20 items |
| 11 | 2026-12-13-qa-site-check.md | Deployed QA site, guest and signed in, plus rechecks of F-600 and F-450 | 21 (+2 rechecks pass) | 1 (F-600, fixed and re-verified live) | 4 not confirmed, 3 waiting on config | 29 |

Plain words:
- **Run 1:** bad numbers and buggy edits (Goals rewriting saved values, rename not updating calories, double taps logging twice).
- **Run 2:** more of the same plus input parsing, accessibility, data and security gaps. 28 of the 63 were already fixed by the first batch.
- **Signed-in and blocked round 2:** the lab reader lost or mangled values (F-103, F-104); sign-in dropped a guest's water and meditation (F-300..F-302); the 5-reads limit could be bypassed (F-303).
- **Run-2 fixes check:** picking "250 g paneer" gave 250 bowls and 145,000 kcal (F-450).
- **Persona run:** nobody would quit (Quit 0); one thing hurt, a reminder email with no unsubscribe (F-501).
- **QA-site check:** lab reports were missing from "Download my data" and would survive "Delete my account" (F-600).

## 3. What was built and fixed
### New features
| Id | What |
|---|---|
| F-427, F-600 | Download my data and Delete my account and data in Settings (login must be recent); lab reports included after F-600 |
| F-409, F-410 | Install app button, Home install card from the second visit day, iPhone "Add to Home Screen" hint |
| F-428 | Terms "Analytics and AI" section (needs the CTO's or legal's read) |
| F-429 | Security headers; content rules are Report-Only (block nothing) |
| F-425 | Main controls 44 px on phones |
| F-426 | First visit follows the device's light or dark setting |
| F-411 | 121 calorie-food pages with titles of at most 60 and descriptions of 70 to 160 characters |
| F-413 | Rowing and circuit calories use the published Compendium values (lower than before) |
| F-501, F-502, F-506 | Reminder email: one-click unsubscribe link and header; no "log your first meal" mail when already logged; no "pick an idea" with no ideas |
| F-403 | Walking, running, cycling, swimming and more found and logged without the AI, optional distance |
| F-503 | AI custom gym exercise logs sets x reps x kg |
| F-404 | Passing the goal weight keeps the goal and offers "Switch to maintain" |
| F-416 | A full device storage shows "not saved" instead of failing silently |

### Major bugs fixed, grouped
| Group | Ids | Summary |
|---|---|---|
| Goals and profile numbers | F-006, F-030, F-036, F-037, F-404, F-031, F-032 | Goals page overwrote saved targets; a weight edit turned maintain into a loss plan; absurd body values accepted; leaving with unsaved changes did not ask |
| Logging food | F-007, F-035, F-012, F-018, F-400, F-431, F-430, F-414, F-450 | Rename did not update numbers; double taps; "2x roti", "1.5L milk", "4 oz paneer", "2 dhokla pieces" misread; absurd amounts refused; picking a gram-based result became bowls |
| Water, mind, dates | F-023, F-027, F-015, F-004, F-020, F-024, F-028, F-432, F-433 | Double taps; midnight rollover; logging on days that have not come (future days stay viewable, read-only) |
| Workout | F-021, F-402 | Plan shrinking: behaviour kept by decision, scenario corrected |
| Sign-in merge and lab reader | F-300..F-305, F-103, F-104, F-105, F-100, F-102 | Guest water and meditation kept on sign-in; account goals win with a notice; 5-reads limit holds; one-line pastes and HbA1c read right; "<0.5" and "Absent" listed and counted; bad lab values refused; failed saves time out after 10 s |
| Data safety | F-416, F-427, F-600 | Full-storage warning; export and delete include lab reports |
| Smaller | F-001..F-003, F-005, F-008..F-011, F-013, F-014, F-016, F-017, F-019, F-022, F-025, F-026, F-029, F-033, F-034, F-038, F-039, F-405, F-406, F-419, F-421..F-424, F-451, F-500, F-505, F-507 | Wording, labels, banners, accessibility, 404 page, offline message, 320 px chips |

## 4. QA-site live status
- **Deployed:** Netlify builds `qa` automatically (Activate builds was switched on by the CTO). Firebase project: nutricheck-qa. Checked signed in as the QA admin the QA admin account.
- **Verified live (pass):** F-019 exercise AI, AI food numbers, security headers and the Report-Only rules, install card, guest download and delete, Terms section, theme, cardio search, future-day preview, onboarding, reload, invalid unsubscribe link answers a polite 400 page. Signed in: lab "<0.5" / "Absent", paste and save, 5 reads then refusal, manual entry, reminder switch (online), download including lab reports (F-600 re-verified on deploy 338f90c).
- **F-450:** verified live on deploy c5acbc2 (250 g paneer keeps grams and about 725 kcal; other gram, ml and bowl amounts unchanged; absurd amounts refused).
- **Not verified live:** TC-HLTH-003 consent (this account has already agreed), the free retry of a read paste (unit test only), F-100 offline write, guest-to-account merge on the live site. Waiting on settings: real test reminder, admin pages, valid unsubscribe link end to end.
- **Other findings:** F-601 exercise videos blocked by CORS on the QA site (bucket setting); F-602 Analytics ID mismatch on the QA site.

## 5. Spill-over to S02 (same list at the top of the S02 backlog)
| # | Item | Why | Who |
|---|---|---|---|
| 1 | Three QA-site settings for Branch deploys: FIREBASE_SERVICE_ACCOUNT (QA project), GMAIL_USER, GMAIL_PASS | CTO decision to skip for now; real reminder email, valid unsubscribe link, admin pages, test reminder (F-101) untested live | CTO sets, tester verifies |
| 2 | First real unsubscribe and email run may happen on production | Accepted risk | CTO accepts; tester watches |
| 3 | F-601 exercise videos CORS | Bucket setting | CTO adds the QA origin to the R2 CORS rules; tester checks production |
| 4 | Throwaway-account delete test; Terms legal read | Needs a person; deletes data | CTO |
| 5 | Not confirmed live: TC-HLTH-003, free retry of a read paste, F-100 offline write, guest-to-account merge | Needs a reset account, a real offline device, a sign-out | Tester, with the CTO |
| 6 | F-550 (a few controls under 44 px), F-551 (Terms narrower than the code), custom-exercise Core chip not visibly selecting | Minor | Dev |
| 7 | F-504, F-415, F-401, F-420, F-417, F-418, F-408, F-412, F-407 | Deferred or needs a data change | Dev |
| 8 | Re-run run 2's 60 blocked and 36 skipped scenarios on the final build | Never re-run on fixed code | Tester |
| 9 | Second QA user (DATA-011, SEC-007), ADM-006 upload, PER-016/017 on a throttled browser | Needs a second account or a real device | CTO provides, tester runs |
| 10 | Housekeeping: outdated memory note (QA account is now the QA admin account); F-602 Analytics ID mismatch | Admin | CTO / lead |

## 6. Known risks to accept before promoting qa to main
1. Account delete has never been run on real Firebase data; security rules could refuse some deletes; the two reminder-log collections are best effort and may stay behind.
2. The Terms text was written from the code, not read by a lawyer, and is slightly narrower than the code (F-551).
3. The reminder email and unsubscribe have never been sent for real, and the email was only checked with fake users, not in Gmail or Outlook. The unsubscribe link acts on a plain click, so a mail scanner could unsubscribe someone. Without `REMINDER_SECRET` there is no unsubscribe link.
4. The content rules are Report-Only; switching them to enforcing needs a signed-in pass with the console open.
5. F-425 changed many control heights; F-550 shows a few still under 44 px. Look on a phone once.
6. 60 blocked and 36 skipped run-2 scenarios were never re-run on the final build.
7. Lint is 9 problems, the same as before the sprint.

## 7. Recommended go / no-go
**Go to main after the CTO has (a) read the Terms "Analytics and AI" section, (b) tested account delete with a throwaway Google account (never the QA admin account) and checked in the Firebase console that the data is gone, and (c) approved.**

## 8. Inconsistencies found in the files
- The catalogue's per-scenario statuses and "Last run" date are stale (they show run 1); run 2 and the rechecks were never written back. Carry into S02 as housekeeping.
- The QA-site run file totals (29) exceed its table rows (25) because some "pass with a finding" and "not confirmed" items sit inside pass rows.
- The recheck file lists TC-SET-003 as "Delete my data"; SET-003 is the reminder switch.
- Failure ids F-100..F-102 appear in run 2 and F-100..F-105 in the signed-in run; resolved by writing run 2's as "run-2 F-100" and so on.
- No `board.md` exists, so the sprint caps could not be checked.

## Post-close changes (13 Dec 2026, CTO review of the local build)

After sprint 1 was closed, the CTO reviewed the app screen by screen and asked for 33 changes (F-700 to F-732, all in `fixes-signed-in.md`). They were built on `claude/fix-s01-signed-in-failures`, tested (1,571 tests, lint at the baseline of 9, build ok), pushed to `qa` and checked live, then pushed to `main` on the CTO's explicit approval.

Main groups: Nutrition (hide suggestions, collapsible meals closed by default, food names read-only in the edit sheet); Body (past days look like Today, exercise + logs on the chosen day, read-only week rows, video badge); History (one shared layout on all six tabs, opens on the chosen day, filters kept in the address, new Weight tab); goals (three states On track / Almost / Slipping with one rule table, judged from the first logged day, averages, shorter cards, slipping goals always shown on Home, groups collapsed on the Goals page, tappable week dots, streak sheets in every area); weight (weekly check-in with a 7-day lock, graph, history, link); profile (explicit Save changes with an impact dialog); app-wide (one back control per page, Back restores scroll).

Not covered by a live signed-in check: the weight log sync to the production database (the production Firestore rules are not in the repo and were not read), the Home carousel dots, and the streak sheet on Body, Hydration and Mind in dark mode. The account-delete test with a throwaway Google account is still the CTO's to run on production.

Incident: the first push to `main` failed to build. Netlify's secrets scan found the value of the secret `GMAIL_USER` (an email address) written in the QA notes. Production kept serving the previous deploy. The address was replaced by role names in the notes, a rule was added to the sprint skill (no emails or secrets under `qa/`), and the production build then passed. The address remains in git history.

## Second release (14 Dec 2026, goal tracker redesign)

The CTO reviewed the goal tracker and the first-run screens and asked for 25 more changes (F-733 to F-757, all in `fixes-signed-in.md`). They were built on the same branch, tested (1,649 tests, lint at the baseline of 9, build ok), pushed to `qa` and checked live, then pushed to `main` on the CTO's explicit approval. Both sites serve commit `ba9bf72`.

Main groups: Home shows one summary card (a goal score out of 10 with a ring, one sentence naming the areas that need attention, an info icon explaining the score) instead of the goal carousel; the Goals page opens with the same card and groups the goals as cards; every goal uses one card (icon and name, state, the goal in a few words, seven circles filled by the amount done, weekly circles for weight and supplements, one blue colour); the nine core goals are tracked for everyone and show Not started until there is data (they are left out of the score until then); a daily goal-score history with a Goals tab in History; the score breakdown lists each goal with what it reached and what On track needs; onboarding creates a starting workout plan and waits for a pause in typing before showing age errors; the header tagline shows on every page; the footer link to the calorie pages was removed (the pages, sitemap and redirects stay); Download my data is a one to two page PDF with the full file one link away.

Not covered by a live signed-in check: the goal-score sync to the production database (the production Firestore rules are still not in the repo), the PDF on a heavy account, and the new first-run screens on a phone in the light theme.

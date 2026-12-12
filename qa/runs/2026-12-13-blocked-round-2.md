# QA run · 2026-12-13 · S01 · blocked round 2 (initial)

- **Status:** complete
- **Branch / commit:** claude/qa-blocked-round-2-f55969 @ 537bd90 (sprint/S01 content)
- **App:** http://localhost:5180 and http://localhost:5181 (own dev servers from this worktree, Firebase project nutricheck-qa; functions proxied to the QA site, not used here); backend scenarios on http://localhost:8888 (CTO's netlify dev, restarted against nutricheck-qa; real Gemini)
- **Scope:** 15 scenarios blocked in 2026-12-13-signed-in.md: guest-to-account merge (10), backend (3), heavy user (2) · passes: 1
- **Checker:** qa-runner (one tester, one pass). Failures numbered F-300 onward.
- **Account:** saurabh.saha91@gmail.com (QA admin). The CTO clicked Google sign-in 3 times and the app's Logout once; the runner never clicked either. Method: fresh guest = clean localStorage on a localhost origin of this worktree's build (5180, 5181); guest state seeded with the app's own guest-write functions; account state read with the Firestore SDK from the page (read-only checks).

## Totals

| Pass | Fail | Blocked | Skipped | Total |
|---|---|---|---|---|
| 10 | 5 | 0 | 0 | 15 |

## Results

| ID | Title | Priority | Result | Severity | Evidence |
|---|---|---|---|---|---|
| TC-BODY-020 | Signed-in exercises go to the account; guest ones merge on sign-in | P1 | pass | | Guest had 3 exercises, account 4. After sign-in (5180): account 7, every guest id present once; `nutricheck-guest-exercises` = `[]`; Body History lists all 7; same 7 after a reload. Firestore request bodies are not readable (channel traffic): checked the stored result instead. |
| TC-HYD-012 | Signing in keeps guest water logged on a day the account already has | P1 | fail | major | F-300. Guest 750 ml today vs account day today (first 0 ml, then 500 ml): the guest drinks are dropped, Home/Hydration show the account's value only. |
| TC-MIND-008 | Signed-in meditation syncs and merges | P1 | fail | major | F-301. Guest 7 min today vs account 10 min today: account's 10 min stays, the guest's session is gone. Days the account did not have (2 days, 10 and 5 min) were merged up correctly. |
| TC-AUTH-002 | Signing in moves guest food into the account once | P0 | pass | | Guest 28 foods over 14 days (2 per day), account had 7 older ones. After sign-in: 35, all 28 guest ids present once, 0 duplicate ids, per-day kcal of all 14 days identical to before (6,846 kcal total), `nutricheck-guest-entries` = `[]`. After a reload: same. After Logout and a second sign-in (round 2, with 60 more foods): the first 28 still exactly once (total 96 = 36 + 60). Not seen: the "Saved to your account" toast and the welcome modal (the CTO was driving the sign-in; the page was on Home afterwards). |
| TC-AUTH-003 | Favourites and exercises also move on sign-in | P1 | pass | | 2 favourites and 3 exercises: exercises moved at sign-in (see BODY-020). Favourites stayed in `nutricheck-guest-favorites` until the Add food sheet was opened; then both appeared under Favourites, the user doc had both, the guest key was `{}`. Observation: favourites move lazily (only when something reads them), unlike food and exercises. |
| TC-AUTH-004 | An account with goals skips onboarding on a new device | P2 | pass | | Fresh guest, Skip on the welcome (flag "skipped", no profile), then sign-in: no onboarding shown, `userProfile` = the account's (age 35, goal weight 65.5), `recommendedIntake` calories 1665; Home tiles used the account's targets (1,665 kcal, 2.5 L). The sign-in welcome was not seen (the offline hook of DATA-010 was cutting the network). |
| TC-AUTH-005 | Logging out waits for unsaved data and warns | P1 | pass | | Offline (SDK `disableNetwork`) with one food added: Logout -> toast "Saving your data…" -> after ~6 s dialog "Log out and delete this data?" ("your latest changes could not be confirmed as saved (are you offline?)…") with Log out anyway / Stay logged in. Stay kept the user, all keys and the pending entry; back online the entry reached the account (36 entries). Then the CTO clicked Logout online: no dialog, page reloaded on a signed-out Home; localStorage keys left: `nutricheck-theme`, `nutricheck-videos-seen`, `visits` only; sessionStorage empty; Firestore IndexedDB dropped. |
| TC-PER-014 | P6 guest to account: guest data is merged once, not doubled or lost | P0 | fail | major | Food 28, exercises 3, favourites 2 exactly once, totals identical (see above). But guest water for today is lost (F-300) and the guest's goals were replaced with the account's without any message (F-302). Precondition "QA account is empty" was not met (account had a profile and data), so the loss is in the "account already has it" path. No supplement was seeded (supplements are account-only). |
| TC-PER-015 | P6 guest to account: a second device that already has data merges | P1 | pass | | Device B = origin 5181: 300 foods (QA-heavy), 60 exercises, 77 water days, 23 meditation days, a different profile (age 29, 82 kg, goal gain, 2,400 kcal). After sign-in: account 396 foods (96 + 300), 0 duplicate ids, 67 exercises, account profile adopted (age 35, 1,665 kcal), no onboarding, no existing account entry changed. F-302 applies (B's goals dropped silently). Not checked: device A reloaded (same account data, would show the same totals). |
| TC-DATA-010 | Sign-in interrupted halfway: guest data stays and is not duplicated | P0 | pass | | 60 guest foods; the SDK network was cut 1.5 s after sign-in and restored 12 s later. During the cut the guest key still held 60 entries; after reconnect it was `[]`. Account: exactly 60 of them, 0 duplicate ids, kcal 7,770 = 7,770; same after a reload. Simulated with the Firestore SDK's `disableNetwork`, not DevTools offline. "Log out and in once more" was covered by the round before it (Logout, then this sign-in): no doubling. |
| TC-HLTH-006 | Five reads a day; a retry of the same paste is free | P2 | fail | major | F-303. Six invented short lab texts (pasteIds qa-paste-0001..0006) posted to /.netlify/functions/health-parse on 8888 with the QA admin's token: 0001, a repeat of 0001 (free: the next four were still allowed), 0002..0005 all 200. A new distinct paste then got 429 `{"error":"You can read 5 pastes a day. Try again tomorrow, or add results by hand.","code":"limit"}` as expected, and so did every further new id. But re-sending a paste that had just been refused (same pasteId) returned 200 with a full AI read (shown with qa-paste-0008 and qa-sci-0001; the 6th paste 0006 in the first batch was accepted this way: a retry racing with its own refusal). So the five-a-day limit can be exceeded by sending each paste twice. No paste content is stored (counters only, code review). |
| TC-HLTH-015 | Supplement options: pick a country once and add a suggested product | P2 | pass | | Account with a saved report (invented: Vitamin D 18 ng/mL low). /nutrition/food#supplements > Worth asking your doctor about > See options: one POST /.netlify/functions/supplement-options with Authorization Bearer and body exactly `{"nutrient":"vitaminD","country":"GB","form":"any"}` (no name, age or results); 200 with 3 options, each with a label tip and a Search link, no dose advice. The country defaulted to United Kingdom (guessed from the browser, `nutricheck-country` still unset) and showed a Change country picker instead of asking first; picking India saved `nutricheck-country` = IN and re-requested with `"country":"IN"`. Add to my supplements on "Vitamin D softgels": the form opened prefilled with the product name and nutrient Vitamin D; saved as "QA-Vitamin D softgels" 1,000 IU daily: listed under My supplements, "1 supplement due today". After deleting it and opening See options again: no country question, the options loaded for IN; with the function forced to answer 500: "No AI suggestions right now. The tips and links below still work.", the label tips, Search link and Add button stayed usable. Note: each opening sent the request twice (dev double effect, two AI calls per opening). |
| TC-SCI-037 | Lab parsing keeps the lab's own range and units and never invents a value | P0 | fail | major | F-304, F-305. Posted `CRP: <0.5 mg/L (0-5)` / `Urine protein: Absent` / `Haemoglobin: 130 g/L (120-150)` / `Glucose fasting: 5.1 mmol/L (3.9-5.5)` / `QA Mystery Factor: 7.7 zz (1-9)`. Kept as written: Haemoglobin 130 g/L with its range 120-150 (not converted to g/dL), glucose 5.1 mmol/L with 3.9-5.5, the unknown marker as `other:qa-mystery-factor` 7.7 zz. Not as expected: "<0.5" came back as CRP value 0.5, flag normal (the "<" is gone, so it would be trended as a number); "Absent" was dropped without a trace (`dropped:0`). |
| TC-PER-007 | P3 power user: History and Goals with 300+ entries stay fast and agree | P1 | pass | | Account of 396 foods over 90 days (5181). History: first view renders in ~130 ms (SPA nav), shows 50 rows with "Show more (346 left)"; 7 "Show more" taps to all 396 rows took at most 83 ms each (10,893 DOM nodes). All 90 day headings (and their kcal) equal the sum of Firestore entries for that day. Nutrition today 2,203 = History today 2,203; the 7-day average on Nutrition (2,234) = the average from Firestore. Goal tracker (`/goals`) and Nutrition goals (`/nutrition/goals`) rendered in ~100 ms (one 57 ms long task). One layout shift of 0.215 at 169 ms came from the unstyled body of the dev server (style injected late), not from the page: not counted. The scenario's "day, week, month views" do not exist (History is one list with search and Show more), so those steps were done with search and Show more: scenario text is stale. |
| TC-PER-008 | P3 power user: editing and deleting old entries re-derives and touches only that day | P1 | pass | | Edit "2 bowl of QA-heavy-43" (31 Oct) to 3 via More: kcal 161 -> 242, protein 11 -> 16.5, carbs 15 -> 22.5, fat 15 -> 22.5, fiber 2 -> 3 (all 1.5x); that day 553 -> 634 (+81 exactly). Delete "3 bowl of QA-heavy-50" (24 Oct, 210 kcal): the browser pane auto-cancelled the native confirm and the entry stayed (Cancel works); with confirm accepted the dialog text was "Delete "3 bowl of QA-heavy-50" from Sat, 24 Oct 2026? This can't be undone."; day 700 -> 490 (-210 exactly); entry count 396 -> 395. A third day (26 Nov, 1,096) and today (2,203) unchanged. Goal 1,665 -> 1,800 saved ("Goals saved", `recommendedIntake` 1800, carbs 241); no entry changed; restored to 1,665 afterwards with the Recommended button. Past days keep no goal of their own (History shows kcal only), so "keep the goal they were logged against" cannot be observed. |

Results: `pass`, `fail`, `blocked` (can't run: say why), `skipped` (out of scope).

## Failures

### F-300 · TC-HYD-012 (also TC-PER-014)
- **Severity:** major (data loss on first sign-in)
- **Seen:** guest drank 750 ml today (log id qa-g-w1 in round 2, qa-w1 in round 1). The account already had a water document for today: 0 ml in round 1, 500 ml (one log) in round 2. After sign-in Hydration and Home show the account's value only (0 ml, then 500 ml); the guest drinks are not in `users/{uid}/water/2026-12-13` and `nutricheck-water` on the device was overwritten with the merged map, so the 750 ml is gone from both places. A guest day with a date the account does not have is uploaded correctly (qa-w2/3/4 were).
- **Expected:** see TC-HYD-012: today = 1,250 ml with all logs (merged, not dropped).
- **Repro:** 1) Signed in, log 500 ml today. 2) Fresh device (clear site data), as a guest log 750 ml today. 3) Log in with the same account. 4) Open Hydration: 500 ml; the 750 ml drink is not listed; check `users/{uid}/water/<today>`.
- **Evidence:** Firestore reads in the page before/after; `nutricheck-water` after sign-in = `{"2026-12-13":{"ml":0,"logs":[]},…}` (round 1).
- **Suspected cause:** `src/utils/water.js` getWaterDaysRaw: `merged = { ...local, ...remote }` (the account's whole day wins, the device's logs for the same date are discarded, then written over the device copy). Should merge logs by id.

### F-301 · TC-MIND-008
- **Severity:** major
- **Seen:** guest meditated 7 min today (log qa-g-m1); the account already had 10 min today (qa-m1). After sign-in Mind shows 10 min / 15 min goal; the account day still has one log of 10 min; the 7 min is gone.
- **Expected:** see TC-MIND-008 (both sessions kept, assumed).
- **Repro:** as F-300 with Mind: account has a session today, a fresh guest adds one today, then signs in; open `/mind`.
- **Evidence:** Firestore `users/{uid}/meditation/2026-12-13` = `{minutes:10, logs:[qa-m1]}` after sign-in.
- **Suspected cause:** `src/utils/meditation.js:27` mergeDays `{ ...local, ...remote }`, same pattern as F-300.

### F-302 · TC-PER-014, TC-PER-015
- **Severity:** minor (by design in docs/onboarding.md, but no message)
- **Seen:** a guest who had set goals (profile age 34, 70 kg, goal lose, 1,750 kcal, water goal 2.25 L, meditation goal 15; and, on device B, age 29, 82 kg, 2,400 kcal) signs in to an account that already has a profile. The account's profile and intake replace the device's with no toast, dialog or choice; the guest's goals are lost (the device copy is overwritten, nothing is saved to the account).
- **Expected:** PER-014/015 "what the user is told before data moves"; pass rule "goals and settings kept" (PER-014) / "account profile is adopted" (PER-015). The adopt part is as designed; what is missing is any notice.
- **Repro:** 1) Account with a saved profile. 2) Fresh guest: set goals in onboarding. 3) Log in with that account. 4) Home/Goals show the account's goals; nothing said.
- **Evidence:** `userProfile` age 34 -> 35 and `recommendedIntake` calories 1,750 -> 1,665 in localStorage right after sign-in; no toast seen in the page text.
- **Suspected cause:** `src/components/FirstRunGate.jsx` (`d.adopt` is applied silently).

### F-303 · TC-HLTH-006
- **Severity:** major (the daily cost limit of the AI read can be exceeded at will)
- **Seen:** after 5 distinct pastes, a 6th new pasteId gets 429 "You can read 5 pastes a day…". Sending the same refused pasteId again returns 200 and a full AI read (qa-paste-0008: 429, then 200 with the same body; qa-sci-0001 the same). The refusal itself marks the paste as seen.
- **Expected:** TC-HLTH-006: the 6th distinct paste is refused (429) and stays refused; only a retry of a paste that was read is free.
- **Repro:** 1) Signed in, POST 5 different pasteIds (8+ chars) with a short text to `/.netlify/functions/health-parse`. 2) POST a 6th new id: 429. 3) POST the same 6th id again: 200 with markers. Repeat with any new id: first call 429, second call 200.
- **Evidence:** responses above; code `netlify/functions/health-parse.mjs:29-33`.
- **Suspected cause:** `firstSeen()` writes the key before `consumeDaily()` is checked; when the daily check fails the key stays set, so the retry skips the limit.

### F-304 · TC-SCI-037
- **Severity:** major (P0: a value that is not in the text)
- **Seen:** the lab text `CRP: <0.5 mg/L (0-5)` returned `{"key":"crp","value":0.5,"unit":"mg/L","low":0,"high":5,"flag":"normal"}`: the "less than" is dropped and 0.5 is shown as the measured value (and would be trended).
- **Expected:** "<0.5" kept as text, not trended; no value that is not in the input.
- **Repro:** POST the text above to `/.netlify/functions/health-parse` (new pasteId, signed in) and read `result.markers`.
- **Evidence:** response body of qa-sci-0001 above.
- **Suspected cause:** `netlify/lib/healthParse.mjs` reduces a value to a number (see `src/utils/health/markers.js:117-130`).

### F-305 · TC-SCI-037
- **Severity:** minor
- **Seen:** `Urine protein: Absent` is missing from the result and the result says `dropped:0`: a marker disappears and the person is not told.
- **Expected:** an unparsable marker is kept as `other:<slug>` (not dropped, not guessed), or the drop is counted/shown.
- **Repro:** as F-304; compare input lines with `markers` and `dropped`.
- **Evidence:** 4 markers back for 5 input lines, `dropped:0`.
- **Suspected cause:** `netlify/lib/healthParse.mjs` filters non-numeric values without counting them.

## Observations (not failures)

- Favourites move to the account only when something reads them (opening the Add food sheet), not at sign-in; until then `nutricheck-guest-favorites` is non-empty and the logout warning counts them as unsynced.
- Goals "Save" (1,665 -> 1,800 -> Recommended -> 1,665) leaves `profile.nutrientTargets = {}` on the account profile (new empty key).
- History shows "15 Sept 2026" (en-GB locale in this browser pane); other pages use "Sep".
- The pane auto-cancels native `confirm()`: delete confirmation was exercised by overriding `window.confirm` in the page (the dialog text was captured).
- Until the CTO restarted it, the 8888 dev server (`netlify dev`) pointed the web app at the PRODUCTION Firebase project (`nutricheck-f7e71`) and its functions only accepted that project's tokens; after the restart the page reads `nutricheck-qa`. Cross-origin calls from other ports are blocked (the functions answer OPTIONS with 405), so the checks ran on the 8888 origin itself.
- AI reads vary: "Hemoglobin" (US spelling) came back as `other:haemoglobin-g-dl` (not the known marker, so no trend), "Haemoglobin" as `hemoglobin`; "TSH 2.1 mIU/L" came back once as `other:tsh-iu-ml` named "TSH (µIU/mL)" with unit mIU/L.

## Backend scenarios (TC-HLTH-006, TC-HLTH-015, TC-SCI-037)

Run on http://localhost:8888 after the CTO signed in as the QA admin (project nutricheck-qa confirmed in the page). AI use: 6 short invented lab texts for HLTH-006 (plus 2 retries), 1 for SCI-037, 3 supplement-options calls (UI, plus one direct) and the two doubled ones: about 14 Gemini calls. No real health data.

## Seeded data and clean-up (QA project nutricheck-qa, account saurabh.saha91@gmail.com)

Deleted at the end of the run through the app's own functions (`deleteEntry`, `deleteExercise`, `removeFavorite`) and, for whole day documents the app has no delete for, the Firestore SDK from the page: 388 foods (QA-merge, QA-p2, QA-heavy, QA-offline-food), 63 exercises, 2 favourites, 80 water days (today's day reset to the account's original 0 ml), 25 meditation days. Account now has the same 7 foods, 4 exercises, water 2026-12-02 (500 ml) and 2026-12-13 (0 ml) as before the run.

Backend part (8888): the test lab report saved for HLTH-015 was deleted through History (confirm text: "Delete the report from Sun, 13 Dec 2026 (2 results)? This can't be undone."), the QA-Vitamin D softgels supplement through My supplements, and the 7 guest foods that 8888's old guest storage copied into the account on sign-in (South Indian Thali, dal x2, biryani, rajma, chole, a long "extra extra…" entry: not created by this run) through the app's `deleteEntry`. Account back to its 7 original foods; health consent was already given before this run and is untouched. The `healthPeople` document is gone (no people listed), as the report delete leaves it.

Left: `profile.nutrientTargets = {}` (new empty key from the goals save) and `updatedAt`; `users/{uid}.favorites = {}`. Local storage of origins 5180 and 5181 still holds the seeded and merged copies (QA- names), nothing outside this machine.

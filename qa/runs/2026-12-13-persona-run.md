# QA run · 2026-12-13 · persona, ease and reminder-email scenarios (guest)

- **Status:** complete
- **Branch / commit:** claude/qa-run2-recheck-750b1b, on the merged fix build (fae7fed, contains 3881d34)
- **App:** http://localhost:8891 (own `netlify dev`, Vite 5183), fresh guest, 375x812 phone viewport (320x640 for PER-021), dark theme, real Gemini through the local function (14 of the 15 guest AI calls per IP used; the limit was not changed)
- **Scope:** PER and EASE scenarios that were blocked or skipped in run 2, except signed-in ones (PER-014, 015, 019, EASE-017) and camera/file picker (EASE-005); plus the four reminder-email scenarios (TC-GRO-016, 017, 028, 029) checked by code and with fake users, no real send
- **Checker:** qa-runner (one pass). New failures from F-500.
- **Adoption rating:** Quit (person would stop using the app) / Hurts (person keeps using it but is annoyed or misled) / Minor / OK.

## Totals

| Pass | Pass with a finding | Fail | Not run | Total |
|---|---|---|---|---|
| 12 | 4 | 4 | 6 | 26 |

Adoption: Quit 0, Hurts 1, Minor 7, OK 12 (the other 6 not run). The 4 fails are TC-PER-027, TC-GRO-016 (way out), TC-GRO-017 and TC-GRO-029. Not run: PER-014, PER-015, PER-019, EASE-017 (signed in), EASE-005 (camera), PER-018 (needs the health functions, not deployed locally); also 3 of the 6 regional dishes in PER-025 (see the row).

## Results

| ID | Persona | Result | Adoption | Evidence and what the person would do |
|---|---|---|---|---|
| TC-PER-002 | P1 first-timer who skips onboarding | pass | OK | Skip, then Nutrition > Add food > "1 banana": spinner "Weighing the ingredients…" at once, results in about 3.3 s (banana 105 kcal first), 5-6 taps. Home after reload: "105 kcal eaten · No daily goal yet", no blocking dialog, onboarding does not return. Would carry on. Minor wart: see F-505. |
| TC-PER-012 | P5 thali eater ("2 roti, dal, sabzi") | pass | OK | Typing shows "✨ Split into 3 foods"; result about 3.5 s: Roti 210 (2 pieces), Dal 150, Sabzi 120 = 480 kcal, added as 3 entries; editing Dal to 2 bowls gives exactly 300 (2x). Would love it. Split rows cannot be edited before adding (minor, not a failure). |
| TC-EASE-003 | P1 first-timer, new dish "1 bowl vegetable upma" | pass | OK | 5 taps from Nutrition (6 from Home), 21 typed characters, spinner 53 ms after the tap, lookup about 4 s, never more than 5 s with no feedback. Upma 210 kcal for 1 bowl (range 180-250). |
| TC-PER-017 | P3 on a bad connection, water and a set offline | pass | OK | `window.fetch` stubbed to reject, `onLine` false, `offline` event sent. Add 250 ml: logged at once (only Google Analytics tried the network). Chest press 4 pre-filled sets: 2 taps, logged. After a reload and "reconnect": 1 water log, 1 exercise log, food unchanged, no duplicates. **What this proves:** guest writes never wait for the network. **What it does not:** a real radio drop mid-request, service-worker caching, or a signed-in sync queue (needs an account). The app shows no "offline" sign at all. |
| TC-PER-016 | P3 slow or offline food lookup ("ragi mudde") | pass with a finding | Minor | Offline: tries 1-2-3 ("Still working… (try 2 of 3)"), then red toast and a "Try again in 4s" button; the typed text stays. Reconnect + retry: 3 cards (ragi mudde 240 kcal per bowl). Nothing lost. But the toast says "The AI is busy right now" when the phone is offline. F-500. Would retry later. |
| TC-PER-013 | P2 repeat eater ("2 idli sambar" twice) | pass | OK | First lookup 1 gemini call (usage counter 8 to 9); after a reload the same lookup gave the same 128 kcal in 0.2 s and the counter stayed 9 (server cache hit). The page still calls the gemini function, but it is answered from the shared cache and costs no quota. |
| TC-PER-010 | P4 gym-goer, exercise not in the list ("cable woodchopper") | pass with a finding | Minor | Typing 3+ letters and no match: after 0.7 s the AI card "Not in the list, so here is a new one" (name, body-part chips, Add). One gemini call (9 to 10). Saved in `nutricheck-custom-exercises`, found again by "woodchop" with no second call. But it is saved as time-based "Cardio & other", 30 min default, 123 kcal, so the person cannot log 3 sets or a weight. F-503. Would log minutes and live with it. |
| TC-PER-025 | P5/P6 regional dishes | pass (3 of 6) | OK | "ragi mudde" 240 kcal per bowl; "4 pieces khaman dhokla" 158 kcal (first card, 4 pieces kept); "1 bowl macher jhol with rice" recognised as one dish, 319 kcal, 18 g protein (a little low for fish curry plus rice, still in a believable range). Thepla, curd rice and besan chilla not run to stay under the 15-call limit. |
| TC-PER-027 | P8 person watching sugar | fail | Minor | "2 gulab jamun" 301 kcal, "1 glass sweet lassi" saved as "1 cup", 211 kcal. The entry detail shows "Sugar est. 31.9 g" (lassi) and History shows "sugar 41.3 g … (est.)", labelled as estimates, no medical wording. But there is no daily sugar total or target for a guest anywhere (Nutrition tile, Goals page), and Health reports need an account. F-504. Would keep logging; would not learn the day's sugar. |
| TC-PER-020 | P7 fumbler (double taps, bad numbers) | pass | OK | Water dialog closes on the first Add, a second click cannot add again (2 logs, 500 ml after one intended add plus the earlier one). Water amount is bounded: ¼ glass (63 ml) to 1.5 L, so 0 and 10000 ml cannot be entered. Reps and kg inputs clamp (99999 kg became 500, -5 and 0 reps became empty); all empty: Log button disabled, nothing saved. Back button, past and future dates were not repeated here (see TC-INP-010/012 in the fixes check). |
| TC-PER-007 | P9 long-time user, 368 entries (60 days x 6 added) | pass | OK | History opens in 236 ms (DOMContentLoaded 235 ms), 368 entries counted, list is paged (page text 7 KB), search "QA old" finds one entry in a blink. Nutrition page 259 ms; today's total 1,585 kcal on Nutrition, History and Home. |
| TC-PER-008 | P9 edit and delete old entries | pass | OK | Edit of a 29 Oct entry: amount 1 to 2 changed kcal 128 to 256 and the day total; saved on its own date. Delete asks "Delete "…" from Thu, 29 Oct 2026? This can't be undone." and removed only that entry (368 to 367). No undo, but the warning is plain. (The dish name became "2 × …" because my seeded copy had no quantity in its name; not counted.) |
| TC-PER-021 | P10 low-vision or small phone, dark mode at 320 px | pass with a finding | Minor | 320x640, dark: no horizontal scroll (scrollWidth 320), cards and chart readable, sheet usable. Meal chips in Add food are tight (Breakfast icon touches the edge) and one chip button reaches past the right edge. F-507. 200% browser zoom cannot be set in this pane, not tested. |
| TC-EASE-002 | P2 repeat meal from Recent | pass | OK | Home to Nutrition tile (1), Add food (2), tap the box (3), tap "idli sambar · 2 pieces" in Recent (4), Add to breakfast (5): 5 taps, 0 characters typed, 0 AI calls, under 15 s. |
| TC-EASE-013 | P2 returning user: is the fastest path discoverable | pass with a finding | Minor | Found within 60 s by following the add button: 5 taps. Shortcuts that exist: Recent list (only after tapping the add box), the favourites star on each Recent row and in History, "Search again". Not on Home or Nutrition: no quick-add, no "same as yesterday". Not a failure (path under 1.5x the best), but a returning user has to know to tap the box to see Recent. |
| TC-EASE-014 | P1 manual entry effort | pass | OK | One required field (the dish name); quantity and unit default sensibly (roti, idli, gulab jamun = pieces, dal, upma = bowl, lassi = cup). |
| TC-GRO-016 | Reminder recipient: content and a way out | pass (content) / fail (way out) | Hurts | Code and five rendered emails (vite-node, fake users). Content is concrete and varied: evening with logs shows kcal so far and left, protein and fiber bars, the biggest gap, a tip and "Log the rest of today"; subject e.g. "You're 42 g short on protein today: an easy fix inside"; missed-morning says "logged 2 of the last 7 days"; lapse "It's been 9 days: pick up with one meal"; first-ever "Log your first meal in 10 seconds". Way out: only a footer link "Turn off reminders in Settings" to `/settings`, which needs the app and a logged-in account; no `List-Unsubscribe` header, no one-click link, no plain-text part. A person who wants out has to log in. F-501. |
| TC-GRO-017 | Reminder schedule and noise | fail (one rule) | Minor | Verified with a fake Firestore and five fake users at 04:30, 14:30 and 06:30 UTC: morning (10:00 IST) goes only to people with nothing logged yesterday; evening (20:00 IST) only to people under 60% of goal or with nothing logged (a user at 1500 of 2000 got none); reminders off or no email: nothing; 12:00 IST run: nothing; a second run the same evening: nothing (claim marker); max one per bucket so at most 2 a day. **Fails** "not when already logged today": a user who had logged breakfast today but nothing yesterday got "Fresh start today: log your first meal" at 10:00. F-502. |
| TC-GRO-028 | Reminder email is safe to send | pass | OK | Names escaped: `Ramesh & Sons "QA"` greets "Hi Ramesh,"; `<img src=x onerror=alert(1)>` renders as "Hi &lt;img," (safe, ugly); empty name "Hi there,". No raw `<img`, no unescaped `onerror`. All links go to `APP_URL` (`process.env.URL` or https://nutrichecks.netlify.app) with utm params, and `/settings`; no localhost in the output when `URL` is the site. Div open and close counts balance in all 5 renders. Subtle: under `netlify dev` `URL` is localhost, so a test send from a dev box would carry localhost links. |
| TC-GRO-029 | Reminder times outside India | fail (unchanged) | Minor | `TIME_ZONE = 'Asia/Kolkata'` for everyone; no per-person zone. Someone in London gets "morning" at 04:30 and "evening" at 14:30 local. Same as run 2, no new id. |
| TC-PER-014, 015, 019, TC-EASE-017 | signed in | not run | n/a | Signed-in scenarios, out of scope for this run. |
| TC-EASE-005 | camera | not run | n/a | Camera/file picker cannot be driven. |
| TC-PER-018 | health reports | not run | n/a | Needs the health functions, which are not deployed locally. |

## What needs a real send (CTO's later check on the QA site)

Verified by code and by rendering: subject and body text, escaping, links, markup balance, the 60% and yesterday rules, one-per-bucket-per-day, opt-out flag. Not verifiable without a real send: how the email looks in Gmail, Outlook and on a phone (dark mode, image blocking), whether Gmail files it under Promotions or Spam (no `List-Unsubscribe`, no text part, one Gmail sender), that the links open the right deploy (`URL` on Netlify), that the Settings link works for a signed-in person, and the actual 10:00 and 20:00 IST timing of the cron `30 4,14 * * *` UTC.

## Failures

### F-500 · TC-PER-016
- **Severity:** minor (Hurts for a person on a train)
- **Seen:** With the network down (fetch rejects, `navigator.onLine` false), a dish lookup ends with the toast "Couldn't get nutrition / The AI is busy right now. Please try again in a moment." and a "Try again in 4s" button. Nothing says the phone is offline.
- **Expected:** a connection-specific message ("You look offline. Your entries are saved on this phone; try again when you're back online").
- **Repro:** open Add food, type "ragi mudde", stub `window.fetch = () => Promise.reject(new TypeError('Failed to fetch'))`, tap Show calories.
- **Suspected file:** src/utils/gemini.jsx lines ~93, 110, 125, 179: any `isTransient(err)` becomes "The AI is busy right now"; a network `TypeError` / `navigator.onLine === false` should get its own text.

### F-501 · TC-GRO-016
- **Severity:** major (adoption: Hurts; P3 in the scenario)
- **Seen:** Reminder emails have only a footer text link "Turn off reminders in Settings" (`${APP_URL}/settings`). The mail has no `List-Unsubscribe` / `List-Unsubscribe-Post` header, no one-click link and no plain-text alternative, so mail apps cannot show their own Unsubscribe button and the person must open the app and sign in.
- **Expected:** a one-click way out (a signed link that turns `reminders.email` off) and the `List-Unsubscribe` headers.
- **Repro:** read `netlify/lib/services.mjs` line 26 (`transporter.sendMail({ from, to, subject, html })`, no `headers`, no `text`) and the footer at `netlify/lib/reminders.mjs` line ~202.
- **Suspected file:** `netlify/lib/services.mjs` `makeSender` (add `headers: { 'List-Unsubscribe': '<…signed url…>', 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' }` and a `text` part) and `netlify/lib/reminders.mjs` footer (link to the signed one-click URL). Not fixed (QA only).

### F-502 · TC-GRO-017
- **Severity:** minor
- **Seen:** The 10:00 IST morning email is sent to anyone with nothing logged yesterday, even if they already logged breakfast today; subject "Fresh start today: log your first meal" is then wrong.
- **Expected:** skip the morning email when something is already logged today.
- **Repro:** `runReminders` with a fake user who has no entries yesterday and one entry today, run at 04:30 UTC.
- **Suspected file:** netlify/lib/reminders.mjs (`BUCKETS.morning` condition and line ~140 subject).

### F-503 · TC-PER-010
- **Severity:** minor
- **Seen:** An AI-made custom exercise ("Cable Woodchopper") becomes time-based "Cardio & other" with a 30 min default and 123 kcal; there is no way to log sets, reps or weight, and the body-part chips have no Core.
- **Expected:** a gym move that looks like a rep exercise offers sets × reps × kg (the scenario logs 3 sets), and Core as a group.
- **Repro:** Body > Add exercise > search "cable woodchopper" > wait for the AI card > Add.
- **Suspected file:** src/utils/customExercise.js `makeCustomExercise` (`timed` decides `kind: "time"` vs `"reps"`) and the matchExerciseWithAI response in src/components/AddExerciseDialog.jsx lines ~140-160.

### F-504 · TC-PER-027
- **Severity:** minor
- **Seen:** A guest sees sugar only inside one entry's detail ("Sugar est. 31.9 g") and in the History line. There is no daily sugar total, no target, no "go easy" note on Nutrition or Goals, and Health is account-only, so the person watching sugar cannot see the day's number.
- **Expected:** a sugar tile or line against the WHO under-10%-of-calories guide, or "Not tracked yet", on Nutrition for guests.
- **Repro:** log "2 gulab jamun" and "1 glass sweet lassi", open Nutrition and /nutrition/goals.
- **Suspected file:** src/pages/Nutrition (day tiles) and src/utils/nutrientExtras.js; no sugar tile is rendered for guests.

### F-505 · TC-PER-002
- **Severity:** minor
- **Seen:** A guest who skipped onboarding sees "No daily goal yet" on Home but "2,000 kcal left" on Nutrition.
- **Expected:** the same wording on both (or "default 2,000 kcal").
- **Repro:** fresh guest, Skip onboarding, log "1 banana", compare Home Nutrition tile and the Nutrition page.
- **Suspected file:** the Home nutrition tile vs the Nutrition ring (default target not labelled as default on Nutrition).

### F-506 · TC-GRO-016
- **Severity:** minor
- **Seen:** The evening "nothing logged" email says "or pick an idea below" but when the AI ideas are not available there is no idea list below.
- **Expected:** drop "or pick an idea below" when `ideas` is empty.
- **Repro:** `buildEmail` evening bucket with no logs and no ideas.
- **Suspected file:** netlify/lib/reminders.mjs line ~130.

### F-507 · TC-PER-021
- **Severity:** minor
- **Seen:** At 320 px the Add food meal chips (Breakfast, Lunch, Snack, Dinner) are cramped (Breakfast icon at the edge) and one `button.flex.shrink-0.items-center.gap-0.5` extends past the right edge of the viewport on Nutrition.
- **Expected:** chips wrap or shrink inside 320 px.
- **Repro:** emulate 320x640, open /nutrition, tap Add food.
- **Suspected file:** the meal radiogroup in src/components/DishInput.jsx (or the sheet that holds it).

## Observations (not failures)
- A cached lookup still POSTs to the gemini function; the server answers from the shared cache and does not count it against the 15 per day, so this is fine for quota but still a network call (matters offline: it would fail even for a dish the person has logged before; Recent rows cover that case).
- Offline, the app gives no sign at all that it is offline. Guest logging works; a signed-in person's sync behaviour was not tested.
- The console shows CORS errors for exercise videos from `pub-….r2.dev` on localhost (preload of `.mp4`); expected on localhost, not checked on the QA site.
- Delete uses the browser `confirm()` and names the entry and the date; no undo.

# QA run · 2026-12-13 · S01 · initial (local backend, blocked scenarios from 2026-12-12)

- **Status:** complete
- **Branch / commit:** sprint/S01 @ 508f3e8
- **App:** http://localhost:8888 (`netlify dev`, all functions local, real Gemini via `.env`); TC-NUT-045 on a second instance http://localhost:8889 with `GEMINI_DAILY_LIMIT_ANON=2` (stopped afterwards)
- **Scope:** the seven scenarios blocked on 2026-12-12 (backend functions missing, 15-a-day guest limit, needs a low limit): TC-NUT-008, 009, 017, 045, 050, TC-HLTH-007, 008 · passes: 1
- **Checker:** qa-runner (one tester, guest mode, fresh localStorage, 375×812 viewport for the browser scenarios)

## Totals

| Pass | Fail | Blocked | Skipped | Total |
|---|---|---|---|---|
| 7 | 0 | 0 | 0 | 7 |

## Results

| ID | Title | Priority | Result | Severity | Evidence |
|---|---|---|---|---|---|
| TC-NUT-008 | Analyse a photo of the plate | P1 | pass | | POST gemini kind "suggestions", dish "", images[1]; 200 in 4.6 s; 4 results listed; entry saved with `imageUrl` data:image/jpeg thumbnail (4,391 chars, 160×160); meal row shows the thumbnail |
| TC-NUT-009 | A very large photo is shrunk before upload | P2 | pass | | 9.9 MB 6000×4000 JPEG -> request body 465,246 chars, image/jpeg 1024×683, 200 in 4.6 s, results listed, nothing saved before Add |
| TC-NUT-017 | Very long food text is handled | P2 | pass | | 299-char dish sent whole, saved name 100 chars + "1 piece of ", rows truncated with ellipsis, no overflow at 375 px; 282-char "…rice and dal" line -> kind "items", 200, "2 foods · Rice, Dal · 280 kcal" |
| TC-NUT-045 | Guests get 15 AI lookups a day; cached answers are free | P1 | pass | | with limit 2: dal 200, dal 200, aloo paratha 200, masala dosa 429 "Daily limit of 2 AI lookups reached. Log in for more."; repeating dal at the limit 200 { cached: true } |
| TC-NUT-050 | "Estimate now" on the week chart fills a guest's missing nutrient estimates | P2 | pass | | one POST kind "estimate" with 3 dishes, 200; 3 entries gained values, existing values unchanged; filled after reload; with gemini forced to 502 the bars stay empty, button returns, entries unchanged |
| TC-HLTH-007 | health-parse refuses signed-out callers | P2 | pass | | POST no token -> 401 {"error":"Sign in to read your results.","code":"auth"}; GET -> 405 |
| TC-HLTH-008 | supplement-options refuses signed-out callers | P3 | pass | | POST no token -> 401 {"error":"Sign in to see options.","code":"auth"} |

No failures, so no Failures entries (first failure id would have been F-200).

## Evidence per scenario

### TC-NUT-008 · pass
- Setup: fresh guest, onboarding skipped, Add food sheet. The file chooser cannot be driven from the built-in browser, so the 1600×1200 JPEG (73 KB, drawn plate) was fetched from a local file server and set on the sheet's `input[type=file]` (accept "image/*", multiple) with a `change` event; the same path as choosing a file.
- Steps: chip appeared ("photo 1", "1/3 photos") -> "📸 Analyse my plate" -> button "Weighing the ingredients…" -> results "Tap the closest match to add it": South Indian Thali 648 kcal / 18 g protein, Mini Meal Plate 518, Rice and Curry Meal 579, … -> picked first -> "Add to dinner · 648 kcal".
- Network (page fetch log): POST `/.netlify/functions/gemini` body `{kind:"suggestions", dish:"", quantity:1, unit:"bowl", images:[{data,mimeType}]}`, body length 34,842 chars, 200 in 4,606 ms. Response `{result:[{name:"South Indian Thali", …}]}`. The mimeType and pixel width of this particular request were not logged; the identical code path in TC-NUT-009 logged mimeType image/jpeg, 1024 px wide.
- Saved: `nutricheck-guest-entries[0]`: dish "1 plate of South Indian Thali", meal dinner, nutrition.calories 648, `imageUrl` "data:image/jpeg;base64,/9j/4AA…", 4,391 chars.
- UI: meal row shows the photo (img natural size 160×160, shown at 40 px) beside "1 plate of South Indian Thali · P 18g · C 95g · F 20g · 648". Console: no errors.
- Note: an earlier tap at the wrong coordinate hit the sheet backdrop and closed the sheet (runner error, not an app issue); no request was sent, the scenario was repeated from the sheet.

### TC-NUT-009 · pass
- Generated in the scratchpad with Pillow: 6000×4000 JPEG, 9,891,683 bytes (9.9 MB; the scenario text says 12 MB and "above 8 MB"; ImageMagick is not installed here, and 9.9 MB is above the 8 MB the scenario requires).
- Attached the same way as above; chip "photo 1"; tapped "📸 Analyse my plate".
- Network: POST gemini `{kind:"suggestions", dish:"", quantity:1, unit:"bowl", images:[{data, mimeType:"image/jpeg"}]}`, body 465,246 chars (about 0.47 MB, under 2 MB), image decoded from the request is 1024×683, 200 in 4,610 ms (no 413).
- UI: results listed (Masala dosa 320 kcal, Plain dosa 210, Mysore masala dosa …); page responsive. Saved: entries still 1 (the thali) until Add.

### TC-NUT-017 · pass
- Text 1: "extra " × 48 + "masala dosa" = 299 chars (no "and"/"with"/commas). Request: kind "suggestions", dish length 299 (the full text is sent), 200 in 3.4 s; first card "extra extra extra ext…" with ellipsis; chosen and added.
- Saved: dish "1 piece of extra extra … " is 111 chars = "1 piece of " (11) + the dish cut to 100. UI at 375 px: `documentElement.scrollWidth` 375 = viewport; meal-row `li` scrollWidth equals clientWidth (no overflow); row text "1 piece of extra extra extra e…" with ellipsis; the "Added" toast wraps to three lines and is cut with "extr"; the "Recent" list and card title are truncated too.
- Text 2: "extra " × 45 + "rice and dal" = 282 chars (the scenario says 300; the "and" case is the point). Request kind "items" `{text, foods}`, 200 in 2.7 s; sheet shows "2 foods · tap to see the split / Rice, Dal / 280 kcal · 12 g protein" and "Add 2 foods to dinner · 280 kcal". Not silent.

### TC-NUT-045 · pass
- Second instance `GEMINI_DAILY_LIMIT_ANON=2 netlify dev --port 8889 --target-port 5178` from the main checkout. Calls with curl, POST `/.netlify/functions/gemini` `{"kind":"suggestions","dish":"…"}`:
  1. dal -> 200 `{result:[{name:"dal",…}]}`
  2. dal -> 200
  3. aloo paratha -> 200
  4. masala dosa -> 429 `{"error":"Daily limit of 2 AI lookups reached. Log in for more."}`
  5. masala dosa again -> 429
  6. dal again at the limit -> 200 with `"cached":true`
- Count: dal (1) + aloo paratha (2) = 2, so the first dal counted and the cached repeat did not; the 429 starts at the third new lookup. I did not see the `cached` flag on request 2 itself (output was cut at 260 chars); request 6 shows it.
- Saved: `.netlify/blobs-serve/entries/unlinked/site:gemini-usage/2026-12-12/ip/::1` = 2 (and `…/global` = 2). The date key is the UTC day (it was 2026-12-13 local, 18:40 UTC on 12-12).
- Instance 8889 stopped afterwards (only its two processes). Ports 5174/5175/5176/8888 untouched.

### TC-NUT-050 · pass
- Preconditions: no seed existed for the earlier days, so three guest entries (dates 12-10/11/12: "1 bowl of dal", "1 plate of biryani", "1 bowl of dal"; calories/protein/fat/carbs/vitamins/minerals/fiber only) were written to `nutricheck-guest-entries` next to the two real entries from the earlier scenarios (dated today, with estimates). More -> Sugar: header "avg 6.2 g · limit 50", text "3 days have foods without estimates (empty bars)." + "Estimate now"; sessionStorage `nutricheck-week-metric` "sugar".
- Tapped "Estimate now": button read "Estimating…" and was disabled. Exactly one POST `/.netlify/functions/gemini` `{kind:"estimate", dishes:["1 bowl of dal","1 plate of biryani","1 bowl of dal"]}` -> 200 `{result:[{sugar:3, saturatedFat:1.5, omega3:0.2, …}, …]}`.
- Saved: the three seeded entries gained sugar, saturatedFat, omega3, vitaminD, epaDha, iron, calcium, vitaminB12, vitaminC, potassium, sodium, magnesium, zinc (e.g. dal 3 / 1.5 / 0.2; biryani 2.5 / 4.5 / 0.3); calories 180/650/180, protein, fat, carbs, vitamins, minerals, fiber unchanged; today's two entries untouched. Also added to each of them: `extrasTried: true`.
- UI: "3 days have foods without estimates" line gone, header "avg 3.7 g · limit 50", bars 12-10 "3 g", 12-11 "2.5 g", 12-12 "3 g", 12-13 "6.2 g"; 12-07..12-09 still "no estimate" (no entries those days). After a reload the bars are still filled and the line is gone.
- 502 variant: two more entries (rajma, chole) written without estimates; the `fetch` for kind "estimate" was forced to answer 502. The button went "Estimating…" (disabled), the page retried (3 requests per tap, same body `dishes:["1 bowl of rajma","1 bowl of chole"]`), then the button came back as "Estimate now", enabled; `nutricheck-guest-entries` byte-identical to before; bars stayed empty. No toast or message was shown (the scenario does not expect one).

### TC-HLTH-007 · pass
- `curl -i -X POST localhost:8888/.netlify/functions/health-parse -d '{"pasteId":"abcdefgh","text":"Hb 12"}'` -> `HTTP/1.1 401 Unauthorized`, `{"error":"Sign in to read your results.","code":"auth"}`.
- `curl -i localhost:8888/.netlify/functions/health-parse` (GET) -> `HTTP/1.1 405 Method Not Allowed`, `{"error":"Method not allowed","code":"bad_request"}`.
- Function exists on the site under test (precondition met). Nothing saved.

### TC-HLTH-008 · pass
- `curl -i -X POST localhost:8888/.netlify/functions/supplement-options -d '{"nutrient":"vitaminD","country":"IN"}'` -> `HTTP/1.1 401 Unauthorized`, `{"error":"Sign in to see options.","code":"auth"}`.

## Notes for the lead (no scenario fails)
- The AI limit counter for local `netlify dev` is stored in `.netlify/blobs-serve` (per IP "::1", UTC day), shared by the 8888 and 8889 instances. The 2 lookups from 8889 count against the 8888 guest's 15 for that UTC day; 8888 itself served 5 lookups in this run (008, 009, 017 ×2, 050), so about 7 of 15 are used between both instances.
- Nutrition values from the AI sometimes carry `vitamins: null, minerals: null` in suggestions (seen in the dosa and rice results); the entries I saved had numbers (vitamins 5, minerals 4). Not in scope; mention only.
- Photo attach was done by setting the file input's files from a local file server (no native file chooser in the built-in browser); the app's `change` handler is the same one a chooser triggers.

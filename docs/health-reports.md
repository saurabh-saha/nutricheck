# Health reports (plan and data model)

General wellness information only. Not medical advice, not a diagnosis, never a treatment or a supplement dose.

## What it does

1. A **Health** section (Profile > Health, `/profile/health`; saved reports are listed under History > Health) where a signed-in person pastes their lab results (see below) or types them in, reviews and corrects every value, and saves them.
2. A list of saved reports and a **trend per marker** (sparkline plus the change since the last report).
3. A **rule table** that turns markers into food focus ("Because your ferritin is low: iron-rich foods"). It is deterministic, readable, and every rule has a test.
4. Small health tiles and a Health pill on Nutrition (Track), and foods flagged "helps" / "go easy" against the same rules (the Indian foods in `src/data/calorieFoods.js` carry food tags).
5. **Macros and micros** on Nutrition against targets that the report can personalise.
6. Consent first, owner-only storage, one-tap delete of everything.

## Person model

One NutriCheck account is one person. There is **no person picker** in the app: someone else simply creates their own account. The data keeps room for more people without a migration: reports live under `users/{uid}/healthPeople/me/reports/{id}` (the owner is the fixed person `me`; earlier saves are already there, so nothing is moved or becomes unreadable), and there is no stored profile document (sex for the reference food targets is read from the NutriCheck profile). To add people later, add another `healthPeople/{id}` and a picker; the rules already cover every `healthPeople/{id}` path for the owner. `deleteAllHealthData` also removes any extra person documents left by an earlier version.

## Firestore data model

```
users/{uid}/healthMeta/consent                       { version, at }
users/{uid}/healthPeople/me/reports/{id}     { date: "YYYY-MM-DD", lab?: string, markers: Marker[], createdAt }
Marker = { key, name, value: number, unit, low: number|null, high: number|null, flag: "low"|"normal"|"high"|"unknown" }
```

- `key` is a stable id from the marker catalogue (`ferritin`, `ldl`, `hba1c`…). A marker the catalogue does not know gets `key: "other:<slug>"`: it is stored and shown but no rule uses it.
- `flag` is **recomputed from value and range** when the user edits (the lab's own H/L flag is read as a hint, never trusted over the numbers).
- Patient name, ID, DOB, barcode and lab address are **never stored** (only the fields above are kept; the prompt tells the person to remove them first). No file is ever uploaded or stored: the person pastes text.
- No device storage (localStorage) of health data, no cache, no analytics events with values, nothing in URLs.

Rules (`firebase/qa-firestore.rules`): the existing `users/{uid}/**` owner-only match already covers these; we add an explicit, narrower block for `healthMeta` and `healthPeople` so the intent is visible and a future loosening of the general block does not open them. Production rules live outside this repo: **check they allow `users/{uid}/healthPeople/**` and `users/{uid}/healthMeta/**` for the owner only.**

## Adding results: paste, read on the device first, our AI only if needed

History: we first built PDF upload with chunked server-side extraction and removed it (a real 17-page report timed out, it was slow and fragile, and it cost quota). What stays is a small **text-only** AI step for messy pastes.

A guided three-step screen with big buttons (stepper: 1 Open ChatGPT, 2 Paste, 3 Review). Nothing is sent automatically; the person confirms each step.

1. **Open ChatGPT** (`launch.js`, `PasteResults.jsx`). One button copies the **full prompt** (with our canonical marker names) to the clipboard and opens `https://chatgpt.com/?q=<short prompt>` in a new tab (`noopener`; on a phone the universal link opens the ChatGPT app). The link carries a **compact prompt** (schema and the key rules) so it stays under 1,800 characters; if a link would be longer, or the assistant has no prefill (Gemini), it opens the plain site and says "Prompt copied, paste it in the chat". Secondary buttons: Open Claude (`claude.ai/new?q=`), Open Gemini (clipboard only), Copy prompt only. If the clipboard is blocked there is a select-and-copy fallback. The prompt is a fixed text: **nothing about the person is ever in a URL**. One line tells the person: "In ChatGPT, attach your lab PDF and send. Then copy its answer." and to remove name, phone, address and patient ID first.
2. **Come back and paste.** When the tab becomes visible again a banner offers "Paste from clipboard" (the clipboard is only read when that button is pressed, never silently), next to the normal text box with a character and token counter. **"Read my results" runs on the device first** (`parsePaste`): standard JSON (code fences and chatter fine, arrays fine), then pipe tables, then `name: value unit (range)` lines. Names go through the alias table, flags are recomputed from the numbers, duplicates and odd units are warned, unreadable lines are listed ("line 7: could not read a number"). **If it reads everything, no AI call is made.**
3. **Read my results** (the one big OK button). **Only if the on-device reader could not read everything** (raw report text, a messy paste) the sheet offers "Let our AI read it", never automatically:
   - `stripIdentifiers` removes name/DOB/ID/phone/email-looking lines on the device and shows what it removed; the person can edit the text that will be sent.
   - **Input cap**: 6,000 tokens (`limits.js`, estimated as characters / 3.5, so 21,000 characters). A counter sits under the box. Over the cap the browser does not send, and says how many characters to trim or to paste in parts. The server checks the same cap again (413, no model call, no read spent).
   - `netlify/functions/health-parse.mjs`: sign-in required, text only (no files), one paste = one daily read (`HEALTH_DAILY_LIMIT_USER`, default 5; a retry with the same `pasteId` is not counted again) plus the app-wide AI cap. Gemini via `generate()` with its own timeouts (15 s first try, 22 s budget; function timeout 26 s) and a model for structured extraction (`HEALTH_GEMINI_MODEL`, default `gemini-flash-latest`). Nothing is stored or logged.
   - Status in the sheet: reading, retrying once, then done or failed with the real reason (too long, nothing found, limit, sign-in, timeout, no connection). Cancel is available while it runs.
   - The model's answer goes through the same sanitiser and the same validation as a pasted one, then is shown as **"Here is what we read"** with warnings and "N lines could not be used".
4. **Review and save.** The review sheet is always shown before anything is saved. Save writes to the person's account.

Not verifiable from the repo: that `?q=` prefill works on each assistant, and that the ChatGPT app opens from the link on a phone (both depend on the assistants' own behaviour and may change).

Privacy statement (also on the consent screen): what goes to ChatGPT (or Claude or Gemini) is under that service's own settings and terms. What the person pastes back goes to our AI only if they press "Send to our AI". Pasted text is sent to our AI model (Google Gemini) only then, pasted text is sent to our AI model (Google Gemini) the function does not store it; remove personal details first. What they paste into ChatGPT is under that service's own terms. No file is ever uploaded.

## Sugar, saturated fat and omega-3 tracking

- **Were they already available?** No. The food lookup returned calories, protein, fat, carbs, fibre and a lumped vitamins and minerals number, nothing for sugar. The lookup (`gemini.mjs`) now also asks for `sugar`, `saturatedFat` and `omega3` in grams with one decimal, and says to use `null` when it cannot estimate one. The cache key is bumped (v4) so old answers without them are not reused. Answers are cleaned (`nutrientExtras.js#cleanExtras`): a number stays, anything else (null, text, negative, absurd) becomes **absent = unknown, never 0**. Old entries stay valid and count as unknown.
- **Daily sums** (`dayExtra`): none of the day's foods have it: "Not tracked yet" (no bar); some: the sum of the known ones with "partly tracked"; all: the sum. A multi-food meal only gets an extra when every food in it has it. Scaling keeps one decimal for these (a pinch of omega-3 never rounds to 0).
- **Nutrition page**: Sugar (limit), Saturated fat (limit) and Omega-3 (goal) as small tiles under the ring and bars (not inside them): "x / under L g" with a thin bar, amber from 80% and red over for limits, "Not tracked yet" muted when no food has data, "partly" when only some do. The reasons ("Lowered because…") are on the Goals page and in the tile sheet only.
- **Targets** (`extraTargets`): sugar under 10% of calories (WHO); saturated fat under 10% of calories, **lowered to about 7%** when LDL, non-HDL or total cholesterol is high, with "Lowered because your LDL cholesterol is high"; omega-3 goal is the ALA adequate intake (US National Academies 2005: 1.6 g/day men, 1.1 g/day women; unknown sex uses the men's figure). Fish-derived EPA and DHA are a separate thing and are not part of this goal. The Goals page shows the saturated fat and omega-3 rows under the sliders and a one-line sugar hint under the calorie target.
- **Focus rows**: opening a focus about saturated fat or omega-3 shows today's amounts against the limit and goal, and suggested foods can be sorted by lowest saturated fat or most omega-3 (foods with no figure go last). Helps / Go easy tags on logged foods use the entry's own numbers when present (saturated fat of 5 g or more, sugar 10 g or more, omega-3 0.5 g or more), otherwise the name. The entry sheet and History show the extras when known.
- **Our own table** (`src/data/extraNutrients.js`): typical USDA FoodData Central values per 100 g for a few foods only (everything else is unknown): sugar for 31 foods, saturated fat for 10, omega-3 for 2 (walnuts, salmon). Used for suggestions (what you add from a suggestion carries them). The lookup does not use it: the project had no local-first lookup to extend. **These figures are from memory of typical values and should be checked against the source before release.**
- **Estimated vs from the table**: anything on a logged food from the AI lookup is an estimate. Anything on a suggested food comes from the table above.

## Estimate now, tile foods and supplements

- **Tile states** (`tiles.js#tileText`): nothing logged yet is a real zero ("0 / under 50 g"); foods logged without estimates say "N not estimated yet"; some estimated shows the sum and "N not estimated". Vitamin D from food is estimated too (`vitaminD`, µg, the fourth extra next to sugar, saturated fat and omega-3). Iron and B12 have no intake data and say "Not tracked yet".
- **Estimate now** (`estimateNow.js`, `kind: "estimate"` in `gemini.mjs`): in the tile sheet, one AI lookup for the shown day's foods (at most 20) that fills only what is missing, never overwriting a known value (a real 0 included), cleaned like any lookup, counted against the same daily AI limit, labelled as estimates. New foods are estimated when logged because the lookup already asks for the extras.
- **Foods on a tile's sheet**: "Lower choices" for the limits and "Foods that help" for the goals, from our food table and tag table (sorted by the nutrient where our table has it; unknown last), each with portion, amount, a "Why this" line and Add (the Nutrition page's `addFix` flow).
- **Supplements** (`supplements.js`, `supplementStore.js`, `SupplementSheet.jsx`, `MySupplements.jsx`): a record, not advice. Each has a name, the nutrient it gives (vitamin D, omega-3 EPA+DHA, B12, iron, calcium, magnesium, zinc, vitamin C), the dose per tablet with a unit (vitamin D in IU or µg with the conversion 1 µg = 40 IU; omega-3 in mg of EPA+DHA from the label), and a schedule (daily, weekly on a weekday, or chosen days; whatever the person sets). A scheduled day gets a gentle "Taken?" tick in the tile sheet and a small "due" mark on the tile; no push notifications. Supplements are shown **separately** from food ("Supplement: vitamin D 60,000 IU weekly on Mon, taken Mon ✓") and the weekly average is muted secondary text; a prescribed dose is never compared with the food target or called an error. The note "Follow the dose your doctor or the label gives you." is on the sheet and the list. "My supplements" is at the bottom of the Food focus tab.
- **Storage**: `users/{uid}/healthSupplements/{id}` (the taken days are a small map in the same document), owner only (rules and the emulator test updated, 11 checks), deleted with `deleteAllHealthData`, no analytics, nothing on the device. Home does not show the due prompt.

## Omega-3: plants (ALA) and fish (EPA + DHA)

The omega-3 tile counts plant omega-3 (ALA, grams) against its goal; its sheet has two tabs, "Plants (ALA)" and "Fish (EPA + DHA)". Fish omega-3 is a separate extra (`epaDha`, whole milligrams) from the lookup and from capsules (EPA+DHA mg from the label, logged as supplements, shown apart from food). The tile adds a small second line for fish omega-3 when there is data. The fish tab shows a general reference (about 250 to 500 mg a day for healthy adults, labelled as general guidance, not a prescription). Plant foods (flaxseed, chia, mustard oil, walnuts) come from `plantOmega3.js` and the food table; fish foods from our table where it has them (salmon, tuna; rohu, catla, mackerel and sardines are not in our table yet). Entries the AI could not estimate are marked tried, so "Estimate now" does not ask again for the same foods. All the reason and explainer text is in `copy.js` (plain language, with a reading-level test).

## Vitamins & minerals rings and the weekly chart's More menu

- **Rings** (`micros.js`, `HealthTiles.jsx`): under the four tiles, a collapsible "Vitamins & minerals" card (collapsed by default; the choice is remembered on this device) with one small ring per goal: iron, calcium, vitamin D, B12, vitamin C, potassium, magnesium, zinc, and sodium as a limit (green, amber near, red over). Report-raised goals come first with a robot mark. The summary line reads "Log food to start" when nothing is logged, "Not estimated yet" when foods have no estimates, else "N of 9 reached or within limit so far". An unestimated ring is empty with "—", never 0. Tapping a ring opens the same sheet as the tiles (today's foods, Estimate now, foods with the most of it with Add, supplements kept apart, why this target). The targets are the same `microTargets` as on Goals.
- **Data**: the lookup now also asks for iron, calcium, vitamin B12, vitamin C, potassium, sodium, magnesium and zinc per food (optional, AI estimates, null when unsure; old entries unknown; Estimate now fills them, and marks entries it already tried). Reference values for 20 of our foods are in `extraNutrients.js` (typical USDA values, only for the foods listed; every other food is AI-only). None of the Indian foods in `calorieFoods.js` carries these figures itself.
- **Weekly chart**: the five chips stay; a "More" menu (Fats and sugar, Vitamins, Minerals) switches the chart to sugar, saturated fat, omega-3 (ALA), EPA + DHA, vitamin D, B12, vitamin C, iron, calcium, potassium, sodium, magnesium or zinc. The goal or limit line is the same target as Goals and the tiles (limits get an amber and red bar when near or over). Days without estimates are empty dashed bars, not zero, with an "N days have foods without estimates" note and an Estimate now button; supplements taken that day are a lighter segment on top, in the chart's unit (IU to µg), apart from food. The last choice is kept for the session.

## Marker explanations

`markerInfo.js` is a curated static table, written by hand and reviewed for neutral wording, not generated by an AI at runtime. Each marker in the catalogue has an icon, an impact word, one sentence on what it measures, what high and low can mean ("often linked to…", "can be related to…"), why it matters, and a food line (a pointer to its food focus where a rule exists, otherwise "no food advice"). The explainer sheet (`MarkerSheet.jsx`) shows the value and range bar, the date, a mini trend with more than one report, the severe notice if there is one, what the relevant side (high or low) can mean, the food line with a link to the matching food focus, and the "not medical advice" line. An unknown marker gets a generic entry that still shows the range bar. Tests check every catalogue marker is covered and that no text has dosing, treatment or diagnosis words (a denylist). **A clinician should review the texts before release.**

## Where things are (information architecture)

- **Health** is its own area (sixth item in the bottom bar, `/health`): the numbers only. A header like the other areas with a **streak pill**, a **History** pill (`/history?type=health`, the saved reports) and a **Goal** pill (`/health/goals`), a prominent "Add report" button (open ChatGPT, paste, review), the out-of-range count and the next report date, a severe notice on top when needed, the Results list (out of range first by default, grouped, icons, tap for the explainer), and "Questions for my doctor" (copy or share). Health is not on the Home dashboard. The old `/profile/health` redirects: food links to the Food tab, everything else here.
- **Streak** (`reportCycle.js`): consecutive periods of the chosen interval (3, 6 or 12 months, default 6, saved with the goals document) with at least one saved report, counted back from the latest report (month-end dates clamp: 31 Aug + 6 months = 28 Feb). The next report is due 6 months after the last. The pill shows a flame and the number; it turns amber from 4 weeks before the date ("due in N weeks", "due now" from a week before) and rose when overdue. The streak resets once the report is more than 30 days overdue. Tapping the pill opens a sheet (`StreakSheet.jsx`): "3 report cycles in a row", what counts, the last report and the next due date, the recent cycles (done, missed, the current one), the interval choice, Add report, and the line "6 months is our default reminder. Many people repeat blood tests every 6 to 12 months, but your doctor decides how often you need them." It never presents the schedule as a clinical recommendation. No notifications yet (future work).
- **Goal** (`healthGoals.js`, `/health/goals`): goals per marker ("reduce how much"), defaulting to the out-of-range ones: first value, latest value, a goal (default: the edge of the usual range, editable) and progress ("LDL cholesterol 166.6 -> 150.2 mg/dL, goal under 100: 25% of the way"), a small chart across reports and an arrow for better, worse or no change. Reports are the only data. Edited goals and added or removed markers are one owner-only document, `users/{uid}/healthMeta/goals`.
- **Food** is its own page under "Your goals" (`/nutrition/food`, row between Goals and Health, subtitle "3 food tips from your lab report" or "Foods for your goals"): Food focus rows with foods to add, My supplements with "Worth asking your doctor about", "Questions for my doctor", and a "See your lab results" link. The Nutrition page's pill row has a **Food** pill (only with a saved report) that opens it. The old `/profile/nutrition?tab=food` and `/profile/health?tab=food` redirect there. The **Goals** page holds only goals and targets: calories, protein, fat, carbs, fibre, the limits and goals block (sugar, saturated fat, omega-3), then a collapsible "Vitamins and minerals" section with the nine targets and their reasons, each shown once. Profile keeps a Health row ("Last report 7 Nov, 3 out of range").
- **History > Health**: just the saved reports (date, lab, results, out of range); tap to open, delete with a confirm.
- **Nutrition**: the ring and bars are unchanged; the four health tiles sit below them.
- Links come from `routes.js` (one place to change when routes are renamed; PR #118's renames can be applied there).

**Worth asking your doctor about** (`supplementIdeas.js`): questions from the results, never advice. Low vitamin D, low B12, low ferritin or iron or haemoglobin (iron only after a doctor has checked), high LDL or triglycerides (omega-3 and fibre are often discussed), low calcium (with vitamin D). Each says the plain reason, "Doctors often look at food, sunlight and sometimes a supplement", a caution that some supplements interact with medicines, and an "Add to my supplements" button that opens the form with the nutrient picked and the dose empty. No doses, brands, durations or "take"/"should" wording, nothing at all for a severe value (only "Please talk to your doctor soon"), and an idea disappears once you log that supplement. **Questions for my doctor** (`doctorQuestions.js`): a short checklist from the out-of-range results plus a plain-text summary (no name or personal detail) to copy or share, deterministic, no AI.

## Food guidance (rule table)

`src/utils/health/rules.js`: each rule is `{ id, marker, dir: "low"|"high", title, why(marker), focus: [tag…], easeOff: [tag…], note }`. `guidanceFor(markers)` returns the rules that fire (`items`, used to flag foods) and **cards**: rules with the same title and the same food focus are merged into ONE card with the shared advice once and a list of reasons ("Because your LDL cholesterol is high (x; usual up to y)", "…total cholesterol…", "…non-HDL…"). A test checks that rules sharing a title also share their tags, so merging never mixes different advice. Copy never names a dose, a drug or a diagnosis.

**Where the detail lives** (`FoodFocus.jsx`, `ResultsBlock.jsx`, `results.js`, `summary.js`, `routes.js`): all of it on Profile > Health. The Nutrition page only has the Health pill and the tiles; Back from Health returns to the same scroll position (`useScrollRestore`). All health links come from `routes.js`.

On the Health page, the Food focus section has: red lines for severe results; a collapsible "Worth mentioning to your doctor (N)" block with the doctor line said once, results grouped by area (Cholesterol and lipids, Iron, Blood sugar, Vitamins…), one row per marker (name, value and unit, a small bar showing where it sits against the usual range, a Low / High chip, the usual range as muted text), worst first, long groups collapsed; "Check these values"; one card per food focus (title, chips, one line of advice, a "Why" toggle with chips like "LDL 166.6 · high"); and a separate collapsed block "Other results to mention to your doctor" for markers with no food angle (platelets, MPV, PDW, P-LCR…). Those never appear in the food guidance on Nutrition, except that a severe result is never hidden.

**Doctor notices** (`severity.js`, `consistency.js`, `noticeFor`): every notice names the marker and its numbers, and has an "Edit this value" action (on the Health page it opens that report; from Nutrition it links to `/health?edit=<report id>`). They are also shown next to the marker on the Health page.
- **Red, "talk to a doctor soon"**: only from **explicit per-marker critical limits** (`CRITICAL`: for example LDL 190 mg/dL, HbA1c 9 %, fasting glucose 250 mg/dL, triglycerides 500 mg/dL, haemoglobin under 8 g/dL, vitamin D under 10 ng/mL, TSH under 0.1 or over 10, ALT/AST 200 U/L, creatinine 3 mg/dL, ferritin under 5 ng/mL), applied only when the result is in the expected unit. A marker with no entry (every derived ratio, for example) can never be red, whatever its printed range says: ranges differ between labs and a misread range must not alarm anyone.
- **Amber, "worth mentioning to your doctor at your next visit"**: outside the range by 10% or more of the nearest limit, but not severe.
- **Amber, "check this value"**: the result does not add up, so it is not used for any warning until it looks right: a ratio that disagrees with the markers it is calculated from (LDL/HDL against LDL and HDL, Cholesterol/HDL against total cholesterol and HDL, within 15%), a printed range that cannot belong to a ratio's direction, a range the wrong way round, or a value 50x past its range. The review sheet shows the same "Check this value" line under the row.
- **Derived ratios**: LDL/HDL, HDL/LDL and Cholesterol/HDL are known markers. When both LDL/HDL and HDL/LDL are present and about inverse of each other (within 15%) they are one measurement: a paste keeps the standard LDL/HDL one and warns "look like the same ratio twice, inverted"; on the review sheet both rows are marked.
- Nothing for a slight miss (under 10%). Each side of every line is tested.
- These limits are illustrative and general, **not a clinical triage tool: a clinician should review them before release.**

Food tags (`src/utils/health/foodTags.js`) are qualitative, e.g. `iron`, `fibre`, `lowGI`, `highGI`, `satFat`, `sugar`, `purine`, `omega3`, `b12`, `vitD`, `calcium`, `protein`. They come from the group and slug of the Indian foods in `calorieFoods.js` plus name keywords, so a food the user logs ("rajma curry") is matched by name. Tags are **a food-class judgement, not measured amounts**.

## Macros and micros

What exists today: entries carry `nutrition: { calories, protein, fat, carbs, fiber, vitamins, minerals }` (grams, integers; `vitamins` and `minerals` are one lump number with no meaning per nutrient). No sugar, no iron, calcium, vitamin D/B12/C, potassium, sodium, magnesium, zinc.

Therefore:

- **Nutrition (tracking page)** keeps the calorie ring with macro bars (unchanged), the health tiles and the food log. Its fibre goal is the person's own goal with the report's raise applied (`effectiveIntake`).
- **Goals page** (below Daily targets) has the "From your lab report" card (`TargetsCard.jsx`): the fibre target actually used (own goal plus 5 g when cholesterol is high, with the reason), the sugar limit, and the vitamin and mineral targets (collapsed). The Fibre slider says "Nutrition uses 35 g: +5 g. Raised because …", so there is one number and one reason. Without a report the card is a link to add one.
- Vitamin and mineral **intake is not shown**: the food lookup returns none, and nothing is estimated or made up. The card says so.
- Targets: general adult reference intakes (WHO / US NIH, rounded) in `src/utils/health/targets.js`. A low iron, ferritin or haemoglobin raises the iron food target by a quarter; low vitamin D or B12 raises theirs; high LDL, total or non-HDL cholesterol raises fibre by 5 g. Targets are for food, not dosing advice.
- Only the Nutrition tracking page uses the raised fibre; Home and other widgets still use the saved goal.

**Proposal to fill the gap** (not built here): (1) extend the AI lookup schema in `gemini.mjs` with an optional `micros` object (iron, calcium, vitaminD, b12, vitaminC, potassium, sodium, magnesium, zinc, sugar), validated like `cleanPortionData`; (2) a reviewed reference table `src/data/microReference.json` for the ~120 common foods (IFCT 2017 / USDA), checked in the build like `referenceFoods.json`, preferred over AI numbers when the food matches. Until then the UI stays honest.

## Privacy and security checklist

- Consent screen (what is read, where it goes, who sees it, how to delete) before the first use; stored with a version.
- Sign-in required for Health (storage and the AI step); guests see a sign-in prompt, nothing is kept on the device.
- Owner-only Firestore rules; no health values in `track()` events, URLs, logs or error messages.
- **Deleting**: each saved report can be deleted from History (with a confirm). There is **no "delete all my health data" control any more** (removed by decision) and the app has **no account deletion yet**. Open item: when account deletion is built it must call `deleteAllHealthData()` (kept in `store.js`: it removes every report under `users/{uid}/healthPeople/**` and the consent record) so nothing sensitive is orphaned.
- Disclaimer on every screen that shows guidance; clearly abnormal results send the user to a doctor.
- Nothing leaves the device before Save, except text the person explicitly sends to our AI (identifiers stripped client-side, editable, capped, not stored or logged by the function). If they use ChatGPT or another assistant, that is under its own terms; the consent screen says so.

## Not covered here / open questions

- Firestore rules were run against the emulator (`tests/rules/health.rules.mjs`, 7 checks pass: owner reads and writes, other users and signed-out are refused). Not in `npm test` because it needs Java and a package not in the lockfile; see the file header.
- How well real assistants follow the prompt and schema, and how well Gemini reads raw report text, are untested (different assistants format differently); the parser is forgiving, but needs real examples.
- More people per account (a parent, a partner): not built; the paths allow it. Would they need their own food log and targets, or a link to another login?
- Whether Health should become a fifth tab or stay under Profile (the tab bar has four areas plus Home).
- Minors and other people's data: consent wording needs a lawyer before selling the app.
- Production Firestore rules (see above).

## Health goals page

- Goals are created automatically for every out-of-range marker that is meaningful to move. Blood-count platelet indices, urine, hormone and inflammation markers, derived ratios and unknown tests are skipped; they appear only if the user adds them.
- Default goal is the nearest edge of the usual range. Baseline is the first report's value. Nothing needs pressing.
- Cards are grouped by area, show "now / goal" in one line, a progress bar from baseline to goal, a state chip (Improving, Same, Worse, Reached, Waiting for next report) and a sparkline with 2+ reports. Furthest from goal comes first.
- Tapping a card opens the editor: stepper or number input, "Reset to usual range", "Remove this goal". "Add a goal" is a collapsed searchable list.
- The Goals page reads `goalRows` in `healthGoals.js` (there is no Home widget). The saved data (`{goals, tracked, removed, intervalMonths}`) is unchanged.

## Supplement ideas and "See options"

- Each idea card on the Health page is a nutrient, one short line ("Your vitamin D is low."), a "See options" button and "Add to my supplements". One disclaimer block sits under the list, with a line that brand names are AI suggestions that may be wrong.
- "See options" opens a sheet with generic label tips and a plain web search link (always shown), and up to 3 AI product ideas for the person's country (region from the saved choice or the browser language; a country picker if unknown; never precise location).
- Function `netlify/functions/supplement-options.mjs` (logic in `netlify/lib/supplementOptions.mjs`): sign-in required, per-user daily limit (`SUPPLEMENT_OPTIONS_DAILY_LIMIT_USER`, default 10). The body is exactly `{nutrient, country, form}`; no lab values or personal data reach the model. Nothing is stored or logged. Answers pass a strict schema and a denylist (doses, claims, rankings, prices, links); on any failure the sheet shows only the generic tips and search links.
- Not tested: the real model's output quality and brand accuracy. Brand names can be wrong or not sold nearby.
- Health is no longer a Home tile (removed at the user's request).

- **Range scale** (`rangeScale` in `results.js`, `RangeScale.jsx`): Results rows and Goals cards share one scale: colour zones on a clamped axis (green usual, amber a little out, red far out; only the sides that exist), a pin at the current value, a tick at the goal, and with 2+ reports a faint dot and dashed line from the first report. A value past the axis sits at the end with a ▸ cue. The scale has a text label for screen readers. Goal cards show no "waiting" chip; the page summary says it once.
- The streak sheet no longer lists recent cycles. Questions for my doctor live only on the Health page.

## Editable nutrient targets (Goals)

- Saturated fat, sugar, omega-3 and the nine vitamin and mineral targets are editable on the Goals page (slider inside per-nutrient limits in `targetOverrides.js`; a limit can never be zero). Edits save with the Save bar, as the person's `nutrientTargets` on the profile and `nutrients` on the saved intake. "Reset to suggested" appears once a value differs from the report-adjusted one.
- One source of truth: `extraTargets` and `microTargets` read the saved edits (set from `ProfileContext`), so the Nutrition tiles, vitamin rings, weekly chart and Goals all show the edited number. Old data without edits behaves as before.
- Each row shows only the name, value and a one-line hint. The explanation, the "AI estimates" note and "not medical advice" are behind the (i) icon; one shared note sits under the heading. The tile sheet keeps its explanation inside a collapsed "About this target".
- The report reminder interval now lives on the Goals page ("Report reminder"); the streak sheet is read-only with a link there.
- **One row on Goals**: `GoalRow` (in `GoalParts.jsx`) is the row for Daily targets, Limits and goals, Vitamins and minerals, Hydration and Mind: label left, value right, slider, one hint line, optional (i) and "Reset to suggested". "Limits and goals · 3 items" and "Vitamins and minerals · 9 items" are `CollapsibleCard`s that always start collapsed (nothing remembered) with a dot when a value was edited. Mind's stepper became the same slider (it still saves as you change it).

## Supplements tracker (Nutrition)

- A "Supplements" card sits right under "Vitamins & minerals" on Nutrition (collapsed, one-line summary). Today's scheduled doses have a large "Mark taken" button that records the time of day; weekly and custom doses show "due Monday" later in the week and a gentle "missed Monday. Follow what your doctor told you." note. Seven dots per supplement (taken, not ticked, not scheduled). Add supplement reuses the same form; Manage opens the Food page.
- Logic is in `supplementTracker.js` (pure). Ticks are stored in the same owner-only `healthSupplements` document (`taken[date]` is `true` or `"HH:MM"`; older `true` ticks still work). A tick is first written to `nutricheck-supplement-ticks` on the device and removed once saved, so today's tick works offline; logout clears it (docs/device-data.md).
- Ticked supplements add a lighter segment to the matching vitamin/mineral ring (units converted, goals only) and the card summary says "+ supplements". Nothing here suggests a dose or how to catch up.

## Supplements count toward Nutrition progress; Vitamins & minerals redesign

- A ticked supplement is part of the nutrient's progress: food + supplement. A dose covers its schedule window: a daily dose, that day; a weekly dose, 7 days from the day it is taken (each day counts one seventh); a custom dose, until the next scheduled day. Unticking removes it. Units convert through `convertDose` (IU to µg for vitamin D, mg or g for minerals, EPA + DHA mg for fish oil); a unit that cannot convert is listed and not counted. No upper limit is computed for supplements.
- Where it shows: the Vitamin D tile and the vitamin/mineral tiles (food segment plus a lighter supplement segment), the weekly chart's More menu (lighter segment), and the nutrient sheet's "Breakdown today": Food, each supplement ("Taken Monday 9:10, covers this week, counts 214.29 µg a day" or "Due, not taken"), the total against the Goals target and "% covered". When the supplement share alone reaches the goal the tile says "Covered by supplement" (capped, calm, never red).
- The Vitamins & minerals card uses the same tile look as the four tiles above (two columns, full names, a value line, a thin bar), a badge after the name only for report-raised nutrients, one line and a "Log food" button when nothing is logged, tiles only for nutrients with data or raised by the report (furthest from target first) and the rest behind "Show all N". Vitamin D is not repeated when its tile is in the row above. Summary: "3 on track · 2 low" (+ "· + supplements"). Focus outline only for the keyboard; the open state is still remembered on the device.

# Health reports (plan and data model)

General wellness information only. Not medical advice, not a diagnosis, never a treatment or a supplement dose.

## What it does

1. A **Health** page (`/health`, linked from Profile) where a signed-in person uploads a lab report (PDF or photo), reviews and corrects every extracted value, and saves it.
2. A list of saved reports and a **trend per marker** (sparkline plus the change since the last report).
3. A **rule table** that turns markers into food focus ("Because your ferritin is low: iron-rich foods"). It is deterministic, readable, and every rule has a test.
4. A **For you** card on Nutrition (Track), and foods flagged "helps" / "go easy" against the same rules (the Indian foods in `src/data/calorieFoods.js` carry food tags).
5. **Macros and micros** on Nutrition against targets that the report can personalise.
6. Consent first, owner-only storage, one-tap delete of everything.

## Person model

The app has no people concept: one Firebase login = one person (profile at `users/{uid}`, food log at `users/{uid}/intakeHistory`). Smallest extension:

- `users/{uid}/healthPeople/{personId}`: `{ name, sex?: "male"|"female", createdAt }`. A default person `me` ("Me") is created the first time Health is opened. Extra people (a parent, a partner) are added by name. A person here is a **label on the account**, not another login: all of it is readable only by the account owner.
- The chosen person is remembered on the device (`nutricheck-health-person`, the id only, never a name or value).
- Nutrition's "For you" always uses the selected person. Food logging stays per account (open question below).

## Firestore data model

```
users/{uid}/healthMeta/consent                       { version, at }
users/{uid}/healthPeople/{personId}                  { name, sex?, createdAt }
users/{uid}/healthPeople/{personId}/reports/{id}     { date: "YYYY-MM-DD", lab?: string, markers: Marker[], createdAt }
Marker = { key, name, value: number, unit, low: number|null, high: number|null, flag: "low"|"normal"|"high"|"unknown", page?: number }
```

- `key` is a stable id from the marker catalogue (`ferritin`, `ldl`, `hba1c`…). A marker the catalogue does not know gets `key: "other:<slug>"`: it is stored and shown but no rule uses it.
- `flag` is **recomputed from value and range** when the user edits (the lab's own H/L flag is read as a hint, never trusted over the numbers).
- Patient name, ID, DOB, barcode and lab address are **never extracted or stored** (the prompt says to ignore them and the sanitiser keeps only the fields above). The uploaded file is **never stored and a PDF is never uploaded**: it is read on the device and only text (or page pictures for scans) is sent.
- No device storage (localStorage) of health data, no cache, no analytics events with values, nothing in URLs.

Rules (`firebase/qa-firestore.rules`): the existing `users/{uid}/**` owner-only match already covers these; we add an explicit, narrower block for `healthMeta` and `healthPeople` so the intent is visible and a future loosening of the general block does not open them. Production rules live outside this repo: **check they allow `users/{uid}/healthPeople/**` and `users/{uid}/healthMeta/**` for the owner only.**

## Extraction (text first, in small pieces)

A whole report sent to a small model in one call timed out (17 pages, ~35k characters of text). It now works like this:

1. **On the device** (`src/utils/health/pdfText.js`, pdf.js loaded only when a report is added): the PDF is opened in the browser and **never uploaded**. Each page's text is read, **patient and visit lines are removed** (`stripIdentity`: name, DOB, IDs, barcode, doctor, centre, dates of printing…), and pages with a real text layer become text. A page with no text (a scan or photo) is rendered at modest size (about 1600 px, JPEG) and sent as a picture; photos are sent the same way.
2. **Chunks** (`chunks.js`): about 4000 characters each, whole pages kept together, a long page cut only at a row start (a text line after a value line), never between a test, its method line and its value. Every page is labelled `=== Page N ===` so each result keeps its page.
3. **Job** (`job.js`, `useExtractionJobs.js`): chunks go to the function **2 at a time**, a failed chunk is **retried once**, a sign-in or limit error stops everything (no retry can help), **cancel** aborts the calls in flight. A partial result goes to review with "pages X to Y could not be read" and a button to retry just those pages. Finished chunks are kept in memory, never re-sent.
4. **Function** (`netlify/functions/health-extract.mjs`): `begin` (spends **one daily read per report** plus the app-wide AI cap, once per job id) then one call per chunk (capped at 120 per user per day). It uses its own long-document model (`HEALTH_GEMINI_MODEL`, default `gemini-flash-latest`, backup `gemini-flash-lite-latest`), a 14 s first-try cap and a 20 s budget per chunk, not the 6 s chat cap. Errors carry a code: `timeout`, `unreadable`, `auth`, `limit`, `too_large`, `setup`, so the UI says what happened.
5. **Merge**: markers from all chunks in page order; the same marker (or same unknown name and value) is kept once, first copy wins; the report date is the one most chunks agree on. Each marker keeps its `page` (shown as `p.3` in the review sheet).
6. **Progress panel** (`ExtractionJobs.jsx`): one card per report being read with "Reading pages 5 to 7 of 17", a progress bar, per-chunk states (queued, running, retrying, done, failed), elapsed time, Cancel, and a line on what happens to the file. Several reports can be read at once.

What leaves the device: text of the pages (identity lines removed) or small page pictures, to the function, then to Gemini (Groq as backup, which reads text but not PDF files). The function logs nothing about content. Nothing is saved until the person presses Save.

## Food guidance (rule table)

`src/utils/health/rules.js`: each rule is `{ id, marker, dir: "low"|"high", title, why(marker), focus: [tag…], easeOff: [tag…], note }`. `guidanceFor(markers)` returns the rules that fire, each with a "Because your … is low/high" line, plus a `seeDoctor` notice when a marker is far outside its range (more than 25% beyond the limit, or a lab "critical" flag). Copy never names a dose, a drug or a diagnosis.

Food tags (`src/utils/health/foodTags.js`) are qualitative, e.g. `iron`, `fibre`, `lowGI`, `highGI`, `satFat`, `sugar`, `purine`, `omega3`, `b12`, `vitD`, `calcium`, `protein`. They come from the group and slug of the Indian foods in `calorieFoods.js` plus name keywords, so a food the user logs ("rajma curry") is matched by name. Tags are **a food-class judgement, not measured amounts**.

## Macros and micros

What exists today: entries carry `nutrition: { calories, protein, fat, carbs, fiber, vitamins, minerals }` (grams, integers; `vitamins` and `minerals` are one lump number with no meaning per nutrient). No sugar, no iron, calcium, vitamin D/B12/C, potassium, sodium, magnesium, zinc.

Therefore:

- Macros shown: protein, carbs, fat, fibre (real data) and **sugar: "not tracked yet"**.
- Micros shown: each with its **target** (personalised) and "not tracked yet" for intake. If a logged entry ever has a numeric micro (`nutrition.iron`…), the card sums it and says "from N of M foods". Nothing is estimated or made up.
- Instead of numbers, the card lists which of today's foods are **good sources** of the micros (food-class tags), clearly labelled as such.
- Targets: general adult reference intakes (WHO / US NIH, rounded) in `src/utils/health/targets.js`. Personalisation: low iron/ferritin/haemoglobin raises the iron food target; low vitamin D or B12 raises theirs; high LDL / total cholesterol raises the fibre target. Each shows "raised because …". Targets are for food, they are not dosing advice.

**Proposal to fill the gap** (not built here): (1) extend the AI lookup schema in `gemini.mjs` with an optional `micros` object (iron, calcium, vitaminD, b12, vitaminC, potassium, sodium, magnesium, zinc, sugar), validated like `cleanPortionData`; (2) a reviewed reference table `src/data/microReference.json` for the ~120 common foods (IFCT 2017 / USDA), checked in the build like `referenceFoods.json`, preferred over AI numbers when the food matches. Until then the UI stays honest.

## Privacy and security checklist

- Consent screen (what is read, where it goes, who sees it, how to delete) before the first upload; stored with a version.
- Sign-in required for Health (extraction and storage); guests see a sign-in prompt, nothing is kept on the device.
- Owner-only Firestore rules; no health values in `track()` events, URLs, logs or error messages.
- **Delete all my health data**: removes every report, person and the consent record (with `window.confirm`).
- Disclaimer on every screen that shows guidance; clearly abnormal results send the user to a doctor.
- The AI provider (Google Gemini, Groq as backup) receives the report content during extraction: the consent screen says so.

## Not covered here / open questions

- Firestore rules were run against the emulator (`tests/rules/health.rules.mjs`, 7 checks pass: owner reads and writes, other users and signed-out are refused). Not in `npm test` because it needs Java and a package not in the lockfile; see the file header.
- Real-report extraction accuracy is untested (only fake data was used); lab layouts differ a lot.
- Person model: do extra people need their own food log and targets (today only the report side is per person)? Should a person be linkable to another login? Age/sex per person for the reference ranges (only sex is stored)?
- Whether Health should become a fifth tab or stay under Profile (the tab bar has four areas plus Home).
- Minors and other people's data: consent for a person who is not the account owner is the owner's responsibility; wording needs a lawyer before selling the app.
- Production Firestore rules (see above).

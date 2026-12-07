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
Marker = { key, name, value: number, unit, low: number|null, high: number|null, flag: "low"|"normal"|"high"|"unknown" }
```

- `key` is a stable id from the marker catalogue (`ferritin`, `ldl`, `hba1c`…). A marker the catalogue does not know gets `key: "other:<slug>"`: it is stored and shown but no rule uses it.
- `flag` is **recomputed from value and range** when the user edits (the lab's own H/L flag is read as a hint, never trusted over the numbers).
- Patient name, ID, DOB, barcode and lab address are **never extracted or stored** (the prompt says to ignore them and the sanitiser keeps only the fields above). The uploaded file itself is **never stored**: it is sent to the function, read, and dropped.
- No device storage (localStorage) of health data, no cache, no analytics events with values, nothing in URLs.

Rules (`firebase/qa-firestore.rules`): the existing `users/{uid}/**` owner-only match already covers these; we add an explicit, narrower block for `healthMeta` and `healthPeople` so the intent is visible and a future loosening of the general block does not open them. Production rules live outside this repo: **check they allow `users/{uid}/healthPeople/**` and `users/{uid}/healthMeta/**` for the owner only.**

## Extraction

`netlify/functions/health-extract.mjs`, same shape as `gemini.mjs`:

- POST `{ file: { data: base64, mimeType } }`. Origin check, **Firebase sign-in required** (401 otherwise), file types PDF / JPEG / PNG / WebP, size limit (base64 ≤ 4.5 MB; the body limit is 6 MB), per-user daily limit (`HEALTH_DAILY_LIMIT_USER`, default 5) plus the global AI cap.
- Uses `generate()` from `netlify/lib/ai.mjs` (Gemini first, Groq backup for images only; PDFs need Gemini).
- The prompt asks for JSON only, ignores patient identifiers, and gives `{ reportDate, lab, markers: [{ name, value, unit, low, high, flag }] }`. `src/utils/health/markers.js#sanitizeExtraction` parses and bounds whatever came back (max 150 markers, numbers only, names trimmed) and is shared with the tests.
- **The function logs nothing about content**: no markers, no model text, no file bytes. Errors log only a fixed label (the shared `generate()` logs provider error messages, not input).
- The model is injected (`extractReport(file, { generate })`) so tests use a scripted fake.
- Nothing is saved by the function. The browser shows the result in a review sheet; **Save** is the only thing that writes to Firestore.
- Netlify function timeout is raised to 26 s for this function (a 15-page PDF is slower than a food lookup).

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

---
name: add-tracked-feature
description: Use when adding a new tracked feature or habit to NutriCheck (water, meditation, sleep, steps…): a per-day log with a card shown as a Home widget, a view in History, an optional goal and an optional page. Gives the file-by-file checklist, UI rules and shipping steps, based on the water tracker.
---

# Add a tracked feature to NutriCheck

The water tracker is the model. Copy its shape; do not invent a new one. Read these first and mirror them:
`src/utils/waterMath.js`, `src/utils/water.js`, `src/hooks/useWater.js`, `src/components/WaterCard.jsx`, `src/components/WaterHistory.jsx`, `tests/waterMath.test.js`.
Below, `<feature>` is lower case (`meditation`) and `<Feature>` is Pascal case (`Meditation`).

## 0. Ask the user first (one short message, then go)
- What is tracked, and in which unit (minutes, ml, count)?
- A daily goal? Fixed (e.g. 10 min) or suggested from the profile? Can the user change it?
- One entry a day, or many entries with times (like water drinks)? Default to **many logs with times**: adding times later meant migrating old data.
- Guests too? Default yes (device storage), synced when signed in.
- A page of its own, or only a card + History? (Water had no page; its goal lives on `/profile/nutrition`.)
- Colour and a lucide icon (water is sky + `Droplet`).

## 1. Data layer
- [ ] `src/utils/<feature>Math.js`: **pure, no storage or Firebase imports.** Constants (`MIN`, `MAX`, `STEP`, `DEFAULT_GOAL`), `<feature>GoalOf(profile)`, `fmt<Feature>(n)`, `<feature>Pct(n, goal)` (0–100, never divides by zero), `emptyDay`, `normalizeDay`, `addLog`, `removeLog`, `editLog`, `fmtTime`. Template: `templates/featureMath.js`.
- [ ] Day shape: `{ total, logs: [{ id, <amount>, at }] }`; `at` is ms since 1970 (`null` = untimed). `total` is always the sum of logs. `normalizeDay` must accept old shapes (a bare number, missing `at`, junk) and never throw.
- [ ] `tests/<feature>Math.test.js` (Vitest, import from `../src/utils/...js`): goal fallback and clamping, formatting, percent cap, add/edit/remove (edit to 0 removes), `normalizeDay` on old and bad shapes. Template: `templates/featureMath.test.js.txt` (copy it to `tests/<feature>Math.test.js`; it is stored as .txt so the test runner skips it).
- [ ] `src/utils/<feature>.js`: local-first storage. Template: `templates/feature.js`.
  - localStorage key `nutricheck-<feature>`, a map of `YYYY-MM-DD` to day; wrap every read and write in try/catch (private mode).
  - Firestore mirror at `users/{uid}/<feature>/{date}` (`setDoc` of the normalised day). Signed out: device only.
  - `get<Feature>Days()` merges device and account (account wins), uploads device-only days, caches the merge locally, **never throws** (falls back to device data).
  - `save<Feature>Day(date, day)` writes the device first, then the account best effort (catch, `console.error`), returns the saved day.

## 2. Hook
- [ ] `src/hooks/use<Feature>.js` returning `{ total, goal, add, loaded }` for one `date`. Template: `templates/useFeature.js`.
  - Reload on `onAuthStateChanged` (from `../utils/firebaseConfig`), load days and `loadProfile()` for the goal, then set `loaded`.
  - `add` updates state first (screen reacts at once), calls `track("<feature>_added", { amount })` (snake_case, from `src/utils/track.js`), then saves.
  - Expose `loaded`; every card uses it to show its skeleton.

## 3. UI (mirror the water files)
- [ ] **Card** `src/components/<Feature>Card.jsx` (`date` prop): icon tile (turns emerald when the goal is met), name, `<b>amount</b> / goal`, thin progress bar with `role="progressbar"`, one round `+` button (`aria-label="Add <feature>"`). Returns `<Feature>CardSkeleton />` until `loaded`. Shell classes: `rounded-3xl bg-gray-50 p-4 dark:bg-gray-800/70`.
- [ ] **Add sheet** inside the card file: `Dialog` from `src/components/ui/dialog.jsx` with the `mobile-sheet` class (copy the `DialogContent` className from `AddWaterSheet`: bottom sheet on phones, centred from `sm`). Stepper or presets, a unit if needed, one full-width primary button that says what it will do ("Add 10 min"), closes on add.
- [ ] **Skeleton** `<Feature>CardSkeleton` in `src/components/skeletons.jsx`, next to `WaterCardSkeleton`, built from `Skeleton` and `SkeletonRegion` (`src/components/ui/skeleton.jsx`) with the **same shell, paddings and row heights** as the card so nothing jumps. If you add a goal card to the targets page, also add a `CardSkeleton` for it in `NutritionSkeleton`. Change card and skeleton together.
- [ ] **History view** `src/components/<Feature>History.jsx`, copied from `WaterHistory.jsx`: day cards newest first with total vs goal, each log with its time, edit (inline) and remove (**`window.confirm` first**), "Show more" paging (30), `HistorySkeleton` while loading, empty text pointing at where it is logged (Home for a feature with only a widget). Key rows by `${log.id}-${amount}` so edit state resets after a save. Takes a `switcher` prop and renders it beside the `History` heading.
- [ ] **Join the dropdown** in `src/pages/History.jsx`: import the view, accept `raw === "<feature>"` in `type`, add `{ value: "<feature>", label: "<Feature>" }` to the `SelectPill` options, and return it before the Food fallback. Opens with `/history?type=<feature>`.
- [ ] **Placement:** Track is for food only: do not put the card there. A feature lives on its own page, or, if it has none (like water), only as a Home widget. Home is a dashboard and does not hold cards by hand: see the next item. Also add a row for the feature to `GoalsWidget` and to `ReviewWidget` (its review function in `src/utils/homeSummary.js`, with a test). Every goal lives on the Goals page, not on the feature's own page; the page shows a ring on top, the card, a week bar chart (`DayBars`) below.
- [ ] **Home widget** (one entry per feature): create `src/widgets/<Feature>Widget.jsx`. Reuse the card if it already has the shell (`<Feature>Card`, like `WaterWidget`/`MeditationWidget`), otherwise build the summary with `HomeWidget` + `WidgetStat` from `src/components/HomeWidget.jsx` (icon tile, title, chevron to the page, skeleton while `loading`). Then add `{ id, title, icon, route, Widget, wide?, order }` to `HOME_WIDGETS` in `src/widgets/registry.js` (`wide` for cards with their own controls; compact tiles pair up from `sm`). It must show a sensible empty state for guests and new users, never a blank tile. Put any number logic in a pure helper in `src/utils/homeSummary.js` and test it.
- [ ] **Goal** (if there is one): store as `profile.<feature>Goal` (number, `null` = default). Add state, load, `set<Feature>`/`reset<Feature>` and the saved field in `src/hooks/useGoals.js` (it spreads the existing profile, so nothing else is lost; `waterGoal` is the example). Add a `Card` (with an `id`, so Home's goal row can link to `/profile/nutrition#<id>`) with a `TargetSlider` in `src/pages/ProfileNutrition.jsx` (the Goals page) using the `Card` and `TargetSlider` from `src/components/GoalParts.jsx`, and include it in the `SaveBar` label. The hook above reads the goal with `loadProfile()` + `<feature>GoalOf`.
- [ ] **Own page** (only if the user wants one): `src/pages/<Feature>.jsx` wrapped in `Layout` (sticky header comes from it), a `<Route path="/<feature>" …>` in `src/App.jsx`, and a `navItems` entry in `src/components/Sidebar.jsx` (lucide icon). Show the page's own skeleton while `loaded` is false.

## 4. UI rules the user keeps asking for
- Design at **375 px wide first**; check wider after. Light **and** dark (`dark:` classes on every surface and text colour).
- Short, friendly copy. No dense info blocks: put details behind a tap-to-open sheet or info icon.
- One clear primary action per card and per sheet.
- Confirm before deleting anything (`window.confirm` with what will go).
- A dimmed (disabled) button must say why when tapped (toast or hint text); never a silent dead button.
- Expandable sections keep their header in place (content grows below it, nothing above moves).
- Every card and page shows a skeleton while loading; nothing renders empty then pops in.
- Touch targets at least 40 px; icon buttons need `aria-label`.

## 5. Firestore rules
- QA project allows `users/{uid}/**`, so it works there. **Production rules for the new `users/{uid}/<feature>` subcollection are unverified.** Say so in the PR description and your final message ("check production rules allow `users/{uid}/<feature>`").
- The feature must still work if Firestore refuses: the device write always happens and the account write is caught. Test by blocking the network/Firestore call or reasoning through the `catch`.

## 6. Verify
- [ ] `npx vitest run` (all green, including the new test file).
- [ ] `npm run build`.
- [ ] `npx eslint src`: 7 problems already exist in untouched files; add **none** (compare the count).
- [ ] Browser check at phone width (375×812) in the built-in browser: start the dev server on **its own port** (`npx vite --port 5191`, pick a free one; another checkout may hold 5173). Check: card on Home, add via sheet, total and bar update, reload keeps it, History view (edit, remove with confirm, empty state), dropdown deep link, goal change on `/profile/nutrition` reflected in the card, skeleton appears (throttle or reload), dark mode, guest (signed out) works.
- State plainly what you did not run (e.g. signed-in Firestore sync, production rules).

## 7. Ship (project workflow)
- Branch from `origin/qa` (`git fetch origin`, then `git checkout -b feat/<feature> origin/qa`). Never work on `qa` or `main` directly.
- Commit only when asked. Message: short imperative title, bullet body, then the attribution line the harness gives (`Co-Authored-By: …`).
- Push and open a PR into **`qa`** only when the user asks. Description: `## What`, `## Check` (tests count, build, lint, what was not verified, the Firestore rules note), then the harness PR footer.
- `qa` into `main` **only** when the user says "push to main" (they say "push to qa and main"): PR `qa` → `main`. Use merge commits, no squash or rebase. Never push or merge unprompted.
- Other sessions may share the repo: use your own worktree and touch only the feature's files plus the shared edits listed above.

## Lessons from water
- Shape the day as logs with ids and times from the start; the first version stored a bare number and needed a migration (`normalizeDay`).
- `loaded` and skeletons were retrofitted later: build them in from the start.
- Keep the goal on the profile and in the shared `useGoals` hook, so Profile and targets pages never overwrite each other's values.
- First version had "+1 glass" and "Add…" buttons; the user preferred one `+` and tap-to-open picker. Prefer a single clear action.

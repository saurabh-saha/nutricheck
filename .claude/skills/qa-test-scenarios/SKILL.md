---
name: qa-test-scenarios
description: Use when writing, extending or reviewing NutriCheck's test-scenario catalogue (qa/test-cases.md) - the scenario format, ID scheme, type and priority definitions, and the per-area coverage checklist that makes the catalogue exhaustive. Used by the qa-author and qa-reviewer agents.
---

# NutriCheck test scenarios

The catalogue lives in `qa/test-cases.md` (template: `qa/templates/test-cases.md`). One scenario checks one behaviour that a user would notice.

## Format

```
### TC-<AREA>-<nnn> · <what the user does and what should happen>
- **Type:** e2e | integration | unit
- **Priority:** P0 | P1 | P2 | P3
- **Preconditions:** guest or signed-in; page; data that must exist first
- **Steps:** numbered, one action each, with the exact text to type
- **Expected:**
  - Network: the request that should (or should not) go out: method, path, key fields
  - Saved: what changes in localStorage (key) or Firestore (path)
  - UI: what the screen shows, including totals elsewhere that depend on it
- **Source:** the files that implement it (`path:line` if known)
- **Status:** untested | pass | fail | blocked | retired
- **Last result:** run file name, or —
```

Area codes: HOME, NUT (nutrition), FOOD, BODY, HYD (hydration), MIND, HLTH (health), GOAL, HIST (history), PROF (profile), SET (settings), AUTH, PWA, ADM (admin), PER (persona journeys), EASE (effort limits), GRO (growth), SCI (science), PERF (performance), MKT (market review). The new areas add an `- **Account:** guest | signed in` line, `review` as a fourth Type, and journey scenarios add `Persona`, `Look for` and `Pass rule` lines. Numbers start at 001 per area and are never reused.

Write Expected as **what the user needs**, not what the code happens to do. If you're unsure what is right, write the most reasonable expectation and add `(assumed)`.

## Type

- **e2e**: needs the browser; goes through the UI and checks network, saved data and screen. The default.
- **integration**: one Netlify function or one storage module checked with real inputs, no UI (e.g. `gemini.mjs` rejects a request over the daily limit).
- **unit**: pure logic with no browser or network (maths, parsing, merging, formatting). The fixing dev adds a Vitest test in `tests/`.

## Priority

- **P0**: data loss, a crash or blank screen, or a core flow impossible (can't add food, water or a workout; can't sign in; can't see today's totals).
- **P1**: wrong data saved or shown (calories, macros, totals, goals), or a main flow broken with no workaround.
- **P2**: secondary flow broken, or a main flow broken with a workaround; bad error handling.
- **P3**: cosmetic, copy, small layout issues.

## Coverage checklist (every area)

For each page and each action on it, the catalogue needs scenarios for:
- [ ] **Happy path**: add, view, edit, delete, each one checked in network + saved + UI.
- [ ] **Edit re-derives**: editing an input that other values depend on recalculates them (food name → lookup again → calories; portion → macros; goal → targets and rings).
- [ ] **Totals elsewhere**: the change shows on Home tiles, the area page, History and Goals.
- [ ] **Validation**: empty, whitespace, very long text, zero, negative, decimals, non-numeric, emoji, Hindi or other non-English food names.
- [ ] **AI paths**: success, slow (spinner and "try 2 of 3"), failure (clear error, nothing half-saved), JSON the parser can't read, photo upload (large image, wrong type).
- [ ] **Repeat and race**: double tap on Add, two edits quickly, navigating away mid-request.
- [ ] **Persistence**: reload keeps the data; another day's data is untouched; date change at midnight.
- [ ] **Guest vs signed-in**: guest saves to the device only; signing in merges device data into the account without duplicates; signing out.
- [ ] **Offline**: action while offline, then back online.
- [ ] **Delete safety**: confirm before delete; undo if offered.
- [ ] **Navigation**: deep links to each route, old URLs redirect (`LEGACY_REDIRECTS`), back button, bottom nav state.
- [ ] **Layout**: 375 px phone and desktop widths for every page; nothing cut off or overlapping.
- [ ] **First run**: onboarding steps, Skip, defaults shown before goals are set.

Pages and routes: `src/routes.js`. Data: `src/utils/` and `src/hooks/`. Server: `netlify/functions/`, `netlify/lib/`.

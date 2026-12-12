# NutriCheck test scenarios

Catalogue kept across sprints. Format and rules: `.claude/skills/qa-test-scenarios/SKILL.md`.
IDs never change or get reused; a scenario that no longer applies gets `Status: retired`.

## Summary

| Area | Scenarios | P0 | P1 | P2 | P3 | Last run |
|---|---|---|---|---|---|---|
| nutrition | 0 | 0 | 0 | 0 | 0 | never |

## nutrition

### TC-NUT-001 · Editing a food's name looks up the new food
- **Type:** e2e
- **Priority:** P1
- **Preconditions:** guest; Nutrition page; one food already added today (e.g. "2 roti")
- **Steps:**
  1. Open the food's edit control.
  2. Change the name to "1 bowl dal" and press Update.
- **Expected:**
  - Network: a POST to `/.netlify/functions/gemini` with the new name.
  - Saved: the entry has the new name *and* new calories/macros (localStorage `nutricheck-*`).
  - UI: the row and the day totals show the new values; no error toast.
- **Source:** `src/pages/NutritionTracker.jsx` (edit handler)
- **Status:** untested
- **Last result:** —

## Review log

| Pass | Date | Reviewer | Added | Changed | Retired | Notes |
|---|---|---|---|---|---|---|

# QA run · <YYYY-MM-DD> · <sprint id> · <initial | reverify>

- **Branch / commit:** sprint/<id> @ <short sha>
- **App:** <app_url> (dev server), AI proxied to the QA site
- **Scope:** <run_scope or reverify_scope> · passes: <run_passes>
- **Checker:** qa-runner

## Totals

| Pass | Fail | Blocked | Skipped | Total |
|---|---|---|---|---|
| 0 | 0 | 0 | 0 | 0 |

## Results

| ID | Title | Priority | Result | Severity | Evidence |
|---|---|---|---|---|---|
| TC-NUT-001 | Editing a food's name looks up the new food | P1 | fail | major | F-001 |

Results: `pass`, `fail`, `blocked` (can't run: say why), `skipped` (out of scope).
Severity, for failures only: `critical` (data loss, crash, can't log food), `major` (wrong data or a broken flow), `minor` (works with a workaround), `cosmetic`.
With more than one pass, a scenario that passes in some passes and fails in others is `fail` and gets the note `flaky (k of n)`.

## Failures

### F-001 · TC-NUT-001
- **Seen:** after Update only the name changed; calories stayed at the old value. No request to `/.netlify/functions/gemini` in the network log.
- **Expected:** see TC-NUT-001.
- **Repro:** 1) … 2) … 3) …
- **Evidence:** network log excerpt, console errors, screenshot path or description
- **Suspected cause (optional):** `src/…:line`

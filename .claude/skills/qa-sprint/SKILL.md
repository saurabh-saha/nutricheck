---
name: qa-sprint
description: Use when running or continuing a NutriCheck QA + dev sprint, by hand step by step (/qa-sprint) or as the qa-sprint workflow - the sprint loop, who does each step, file names, status values and the rules for branches, worktrees and the PR. Read by every sprint agent.
---

# NutriCheck QA + dev sprint

Settings: `qa/config.yml`. Overview for people: `qa/README.md`. A sprint has an id (`S01`, `S02`, …) and fits one 5-hour Claude usage window; `max_tasks_per_sprint` is the lever for that.

## Steps

| # | Step | Agent (`.claude/agents/`) | Output |
|---|---|---|---|
| 1 | Setup | you (the session running the sprint) | checkout on `sprint/<id>` from `origin/<base_branch>`, `npm ci`, dev server on `app_url` |
| 2 | Catalogue | `qa-author` | `qa/test-cases.md` |
| 3 | Review × `review_passes` | `qa-reviewer`, a fresh one each pass | edits + Review log rows |
| 4 | Run × `run_passes` | `qa-runner` (initial) | `qa/runs/<date>.md` |
| 5 | Plan | `lead` | `qa/sprints/<id>/board.md` |
| 6 | Fix | `dev` × `dev_count` in parallel, then `lead` merges | fix branches merged into `sprint/<id>` |
| 7 | Re-verify | `qa-runner` (reverify), then `lead` updates the board | `qa/runs/<date>-reverify.md` |
| 8 | PR | `lead` | one PR `sprint/<id>` → `base_branch` |
| 9 | Report | `manager` | `qa/sprints/<id>/report.md` |
| 10 | Decision | the CTO | merges the PR; promotes `base_branch` → `production_branch` |

**Running it by hand (`/qa-sprint`):** ask which sprint and step (default: the next step whose output is missing). Send that step's agent with the Agent tool, passing the sprint id, the date (YYYY-MM-DD), and for reviewers the pass number, for devs their name. When it returns, check its output file exists and say what the next step is.
**Running it as a workflow:** `.claude/workflows/qa-sprint.js`, args `{ sprint, date, skip_catalogue?, from? }`.

## Status values

- Scenario (`test-cases.md`): `untested`, `pass`, `fail`, `blocked`, `retired`.
- Run result (`runs/*.md`): `pass`, `fail`, `blocked`, `skipped`; severity `critical`, `major`, `minor`, `cosmetic`.
- Task (`board.md`): `todo` → `in-progress` → `done` → `merged` → `verified` | `reopened`; `blocked` at any point.

## Ownership of files

| File | Written by | Read by |
|---|---|---|
| `qa/test-cases.md` | qa-author, qa-reviewer (content); qa-runner (Status and Last result only) | everyone |
| `qa/runs/*.md` | qa-runner | lead, dev, manager |
| `qa/sprints/<id>/board.md` | lead only | dev, qa-runner, manager |
| `qa/sprints/<id>/report.md` | manager | CTO |

## Branch and worktree rules

- Sprint branch: `<sprint_branch_prefix><id>` from `origin/<base_branch>`. All qa/ files are committed there.
- Fix branch per task: `<fix_branch_prefix><id>-T<nn>-<slug>` from the sprint branch; worktree `<worktree_root>/<branch with / replaced by ->` when `use_worktrees` is true.
- Devs commit on their fix branch only. The lead merges into the sprint branch, pushes it, and opens the PR. Nobody pushes to or merges into `base_branch` or `production_branch`.

## Safety

- Guest mode only unless `test_account` is set; never type real credentials or personal data.
- AI requests go to the QA site through the Vite proxy and count against its daily limits: no loops.
- Opening the PR is the only outward action; merging and deploying are the CTO's.
- Never write email addresses, passwords, tokens or API keys in any file under `qa/` (run files, reports, backlogs, board). Name accounts by role ("the QA admin account", "the throwaway Google account"). Netlify fails the production build when a secret env var value (for example the Gmail sender address) appears in the repo, and anything committed stays in git history.

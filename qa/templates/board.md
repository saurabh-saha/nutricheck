# Sprint <id> board

- **Sprint branch:** sprint/<id> (from origin/<base_branch> @ <short sha>)
- **Started:** <YYYY-MM-DD> · **Run file:** qa/runs/<date>.md
- **Cap:** <max_tasks_per_sprint> tasks, <max_tasks_per_dev> per dev · **Devs:** dev-1, dev-2
- **Lead:** lead

## Tasks

| Task | Scenarios | Priority | Title | Owner | Status | Branch | Worktree | Commit | Re-verify |
|---|---|---|---|---|---|---|---|---|---|
| T01 | TC-NUT-001 | P1 | Food edit doesn't look up the new food | dev-1 | todo | fix/<id>-T01-food-edit-lookup | ../nutricheck-worktrees/fix-<id>-T01 | — | — |

Status: `todo` → `in-progress` → `done` (dev: fixed and tested on its branch) → `merged` (lead: in sprint/<id>) → `verified` or `reopened` (checker, after the re-run). `blocked` at any point, with the reason in Notes.
Only the lead edits this table; devs report back and the lead records it.

## Backlog (over the cap or below min_priority_to_fix)

| Scenarios | Priority | Title | Why not this sprint |
|---|---|---|---|

## Notes

- <date> <who>: <what happened, decisions, blockers>

## PR

- <link to PR sprint/<id> -> <base_branch>, or "not opened: <reason>">

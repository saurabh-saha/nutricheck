# QA + dev sprints

A small agent team that finds bugs in NutriCheck, fixes them and hands the CTO a report. One sprint fits one 5-hour Claude usage window. Settings live in [config.yml](config.yml).

## Install (once)

The agent, skill and workflow files are kept in `qa/team/`, laid out like `.claude/`. Claude Code only loads them from `.claude/`, so copy them there and commit both:

```bash
cp -R qa/team/agents qa/team/skills qa/team/workflows .claude/
```

`qa/team/` is the source; after changing a file there, copy it again. The QA checker also needs `.claude/launch.json`, which defines the `nutricheck-dev` server.

## The team

| Role | Agent file | Writes |
|---|---|---|
| QA author | `.claude/agents/qa-author.md` | `qa/test-cases.md` (the scenario catalogue) |
| QA reviewer | `.claude/agents/qa-reviewer.md` | fixes in `qa/test-cases.md` + its review log, `review_passes` times |
| QA checker | `.claude/agents/qa-runner.md` | `qa/runs/<date>.md` (run file), then `qa/runs/<date>-reverify.md` |
| Lead | `.claude/agents/lead.md` | `qa/sprints/<id>/board.md`, merges fix branches, opens the PR |
| Dev (dev-1, dev-2) | `.claude/agents/dev.md` | code fixes on `fix/<id>-T<n>-<slug>` in their own worktree |
| Manager | `.claude/agents/manager.md` | `qa/sprints/<id>/report.md`, from the files only |

Procedures shared by several roles are skills: `.claude/skills/qa-test-scenarios` (how to write and review scenarios) and `.claude/skills/qa-sprint` (the sprint loop, file formats, status values).

**What kind of tests are these?** Mostly **end-to-end (E2E) scenarios**: a user action in the browser, the network call it should make, what gets saved, and what the screen shows afterwards. Example: on Nutrition, edit a food's name and press Update. The app should call the lookup again and recalculate the calories, not only change the name. Logic that can be checked without a browser (maths, parsing, merging) is tagged `unit`; the dev who fixes it adds a Vitest test in `tests/`.

## One sprint

```
1. Setup      git switch -c sprint/S01 origin/qa ; npm ci ; dev server on app_url
2. Catalogue  QA author writes / extends qa/test-cases.md
3. Review     QA reviewer x review_passes (default 2), each pass independent
4. Run        QA checker runs the scenarios x run_passes (default 1) -> qa/runs/<date>.md
5. Plan       Lead turns failures into tasks, priority first, max max_tasks_per_sprint,
              assigns dev-1 / dev-2, records branch + worktree in the board
6. Fix        Devs fix in parallel, each in its own worktree; the lead merges done tasks into sprint/S01
7. Re-verify  QA checker re-runs fixed scenarios + P0 smoke -> qa/runs/<date>-reverify.md
8. PR         Lead opens one PR sprint/S01 -> qa
9. Report     Manager writes qa/sprints/S01/report.md from the files; no re-running
10. CTO       reviews the report and the PR, merges to qa, then promotes qa -> main.
              Next sprint starts from the updated catalogue and backlog.
```

Steps 2 and 3 only extend the catalogue after sprint 1; the catalogue is kept between sprints.

## Starting a sprint

**As a workflow (the whole loop in one go).** In Claude Code, from a checkout of this repo:

> Run the qa-sprint workflow with args `{ "sprint": "S01", "date": "2026-12-12" }`

The workflow (`.claude/workflows/qa-sprint.js`) reads `qa/config.yml`, runs steps 1 to 9 and stops before step 10.
Pass `"skip_catalogue": true` to reuse the catalogue as it is, or `"from": "plan"` to start at a later step after an interrupted run.

**By hand, one role at a time.** Type `/qa-sprint` and say which step to run; it sends that role's agent and tells you what's next.

## Files

```
qa/
  config.yml                 settings
  test-cases.md              scenario catalogue (kept across sprints)
  runs/<date>.md             one file per run, with results and evidence
  sprints/<id>/board.md      task board for the sprint
  sprints/<id>/report.md     manager's report for the CTO
  templates/                 empty versions of the files above
  team/                      agents, skills and workflow to copy into .claude/ (see Install)
```

## Rules every agent follows

- Never commit to `main` or `qa` directly, never merge the PR, never deploy. The CTO does that.
- Never type real passwords or personal data. Guest mode only unless `test_account` is set.
- AI calls go to the QA site through the Vite proxy: don't run them in loops (daily limits).
- A status in a file is a claim; the next role checks it, and the manager only reports what the files say.

## Personas

`qa/product-review.md` covers growth, ease of use, market gaps and scientific validity (food and exercise).

`qa/personas.md` lists the user personas for the adoption pass (new user, returner, power user, gym-goer, thali eater, guest who signs in, patchy network, and more). A persona run follows one path, records friction rated Quit / Hurts / Minor, and puts the findings on the sprint board labelled `adoption`.

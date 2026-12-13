# NutriCheck: notes for agents

- Releasing (QA and production) is manual from the command line: read `docs/releasing.md` first, including "On a new machine".
  Pushing to git does not deploy. Never release to production without the CTO's explicit approval.
- Sprint rules live in `.claude/skills/qa-sprint/SKILL.md` and `qa/config.yml`. Nothing goes to `main` without the CTO's approval.
- Never write emails, passwords, tokens or API keys in any file under `qa/` or elsewhere in the repository.
- Tests: `npm test -- --run`. Lint baseline is 9 problems. Build: `npm run build`.
- Other docs: `docs/` (routes, onboarding, device data, health reports, calorie pages, gym planner).

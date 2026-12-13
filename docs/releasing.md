# Releasing (Netlify, manual)

Pushing to git builds nothing: the Netlify site `nutrichecks` has **Build status: Stopped builds**
(Netlify > Project configuration > Build & deploy > Build settings). A release is one command run on a laptop.

| Command | Publishes to | Firebase project in the bundle |
| --- | --- | --- |
| `npm run release:qa` | https://qa--nutrichecks.netlify.app (alias `qa`) | `nutricheck-qa` |
| `npm run release:prod` | https://nutrichecks.netlify.app (production) | `nutricheck-f7e71` |

Both run `netlify deploy --build`, so the app is built on this machine, with the environment variables Netlify holds for that
context (`--context branch:qa` or `--context production`), then the build and the functions are uploaded.

## On a new machine (once)

1. Install Node 22 and git, then `git clone` the repository and run `npm install`
   (the Netlify tool is a dev dependency: nothing is installed globally).
2. `npx netlify login`: opens the browser; this is the only manual step (it needs the person's Netlify account).
3. Check: `npx netlify status` shows the account, and `npx netlify env:list --context production` lists the variables.

No secrets are copied between machines: the build reads them from Netlify. The site id is in the scripts.

## Releasing

1. Be on the branch to release with a clean tree, pushed to git (git is the record; it does not deploy).
2. `npm test -- --run`, `npm run lint` (baseline 9 problems), `npm run build`.
3. `npm run release:qa`, then check the QA site (new build present, only the QA Firebase project in the bundle).
4. After the CTO says so: `npm run release:prod`, then check production (only the production Firebase project in the bundle).

## Rules for agents

- **Never run `release:prod` without the CTO's explicit approval in this conversation.** `release:qa` is for checking.
- Never use a bare `netlify deploy` or `--prod` without `--context`: a build made without the context bakes in the wrong
  Firebase settings (a production bundle on the QA site, or the reverse).
- Do not turn builds back to Active in Netlify to release: builds cost credits; the CLI is the release path.
- The secrets scan does not run for CLI builds, but still never write emails, passwords, tokens or API keys under `qa/`
  or anywhere in the repository.
- If `netlify deploy` says it is not logged in, ask the CTO to run `npx netlify login`; do not try to sign in.

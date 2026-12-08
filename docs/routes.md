# Routes

Every page lives at `/<area>` or `/<area>/<subpage>`. The areas are `nutrition`, `body`, `hydration`, `mind`;
`health` is a sixth area with its own tab; everything else (`profile`, `settings`, `history`, `admin`, `terms`) is a top-level page. Health's own links are in `src/utils/health/routes.js`, built from this table.
The single source of truth is `src/routes.js`; `tests/routes.test.js` checks the router, the redirect map and
`public/_redirects` against it.

## New route table

| Route | Page |
| --- | --- |
| `/` | Home |
| `/nutrition` | Food tracker |
| `/nutrition/goals` | Daily calorie, macro, water and meditation goals (cards `#targets`, `#water`, `#mind`) |
| `/body` | Workouts |
| `/body/goals` | Workout plan (the weekly plan is the Body goal) |
| `/hydration` | Water |
| `/mind` | Meditation |
| `/history?filter=nutrition\|body\|hydration\|mind\|health\|supplements` | History, one area at a time (no filter = nutrition) |
| `/health` | Health: lab results, report streak (the sixth item in the bottom bar) |
| `/health/goals` | Health goals per lab marker, plus the report reminder |
| `/goals` | Goal tracker: every goal card in one list, grouped by status, with snooze notes (Home shows them one at a time) |
| `/nutrition/food` | Food ideas from lab results, supplements (`#supplements` opens and scrolls to the Supplements row) |
| `/profile` | Profile |
| `/settings` | Settings |
| `/terms` | Terms |
| `/admin`, `/admin/videos` | Admin (unchanged) |
| `/calories`, `/calories/<slug>` | Public calorie pages: static HTML, unchanged |

There is no separate hydration or mind goals page: those goals are cards on `/nutrition/goals`
(`#water`, `#mind`), so the Hydration and Mind pages link there. If they ever get their own page it will be
`/hydration/goals` and `/mind/goals`.

## Old -> new (all kept working)

Each is a client-side `<Navigate replace>` (query string and `#hash` kept) and a Netlify 301 in `public/_redirects`.

| Old | New |
| --- | --- |
| `/track` | `/nutrition` |
| `/profile/nutrition` | `/nutrition/goals` |
| `/workout` | `/body` |
| `/planner` | `/body/goals` |
| `/water` | `/hydration` |
| `/meditate` | `/mind` |
| `/history?type=food` (or no type) | `/history?filter=nutrition` |
| `/history?type=exercise` | `/history?filter=body` |
| `/history?type=water` | `/history?filter=hydration` |
| `/history?type=meditation` | `/history?filter=mind` |
| `/history?type=health` | `/history?filter=health` |
| `/profile/health` | `/health` (`?tab=food` and `#food-focus` go to `/nutrition/food`) |

`/history?type=...` is only redirected client-side (Netlify cannot rewrite a query value without one rule per
value; `/history` itself still exists, so there is nothing to 404).

## Not changed on purpose

- `/` stays the PWA `start_url`.
- `/calories/**`, `/sitemap.xml`, `/robots.txt` are excluded from the service worker navigation fallback and keep their URLs.
  Their "Open the app" links now point at `/nutrition`.
- Reminder e-mails link to `/` and `/settings`, both unchanged.

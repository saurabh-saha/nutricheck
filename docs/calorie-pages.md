# Public calorie pages (/calories)

Static HTML pages that Google can index, one per food, plus a hub at `/calories`. Built by `scripts/calorie-pages.mjs`
after `vite build` (part of `npm run build`). Nothing runs at request time.

- **Data:** `src/data/calorieFoods.js`. One `food(...)` line per food (see the header comment there).
- **Checks:** `src/utils/calorieCheck.js` reuses `ruleCheck` and the reference band from `src/utils/nutritionCheck.js`
  and adds a plausible range per food group. A food that fails is skipped and the build prints why.
  `node scripts/calorie-pages.mjs --check` runs only the checks.
- **HTML, JSON-LD, sitemap:** `src/utils/caloriePages.js` (tested in `tests/caloriePages.test.js`).
- **Sitemap:** `dist/sitemap.xml` is generated; `lastmod` is `DATA_UPDATED` in the data file. Bump it when any number changes.
- **Routing:** the script writes exact `/calories/<slug>` rewrites into `dist/_redirects` before the SPA catch-all.
  The service worker ignores `/calories` (`navigateFallbackDenylist` in `vite.config.js`).
- **Indexing:** only `CONTEXT=production` builds are indexable (page meta robots here, `X-Robots-Tag` in `seo-postbuild.mjs`).
- **Adding a food:** add a line, keep the numbers per 100 g as eaten, set `base` + `method` if a reviewed row in
  `referenceFoods.json` exists, run the tests and the build.

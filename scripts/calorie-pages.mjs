// Writes the public /calories pages and sitemap.xml into dist/ after `vite build`.
//
// Why a build-time script: the app is a client-rendered React SPA, so Google would see an empty shell. These
// pages are plain HTML files generated from src/data/calorieFoods.js, so they are real server-delivered HTML with
// no JavaScript, no new runtime and nothing to go wrong at request time. Netlify serves a real file before the
// SPA catch-all in public/_redirects, and the exact-path rules written below make /calories/<slug> (no trailing
// slash) work too.
//
//   node scripts/calorie-pages.mjs            write into dist/ (run by `npm run build`)
//   node scripts/calorie-pages.mjs --check    only report which foods pass or fail the checks
import { mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs'
import { FOODS, GROUPS, DATA_UPDATED } from '../src/data/calorieFoods.js'
import { selectPublishable } from '../src/utils/calorieCheck.js'
import { renderFoodPage, renderHubPage, buildSitemap, foodPath, HUB_PATH } from '../src/utils/caloriePages.js'

const DIST = new URL('../dist/', import.meta.url)
const checkOnly = process.argv.includes('--check')
// Only the real production deploy is indexable (the same rule as scripts/seo-postbuild.mjs).
const context = process.env.CONTEXT
const indexable = !context || context === 'production'

const { published, excluded } = selectPublishable(FOODS)
for (const { food, problems } of excluded) console.warn(`[calories] SKIPPED ${food.slug}: ${problems.join(' ')}`)
console.log(`[calories] ${published.length} pages pass the checks, ${excluded.length} skipped`)
if (checkOnly) process.exit(excluded.length ? 1 : 0)
if (!published.length) throw new Error('[calories] no food passed the checks; refusing to publish an empty section')
if (!existsSync(DIST)) throw new Error('[calories] dist/ not found: run vite build first')

const foods = published.map((p) => p.food)
const write = (rel, text) => {
  const file = new URL(rel, DIST)
  mkdirSync(new URL('./', file), { recursive: true })
  writeFileSync(file, text)
}
const opts = { updated: DATA_UPDATED, indexable }

write('calories/index.html', renderHubPage(foods, GROUPS, opts))
for (const food of foods) write(`calories/${food.slug}/index.html`, renderFoodPage(food, foods, opts))
write('sitemap.xml', buildSitemap(foods, DATA_UPDATED))

// Exact-path rewrites (no trailing slash), placed before the SPA catch-all.
const redirectsFile = new URL('_redirects', DIST)
const rules = [HUB_PATH, ...foods.map((f) => foodPath(f.slug))].map((p) => `${p} ${p}/index.html 200!`)
const existing = existsSync(redirectsFile) ? readFileSync(redirectsFile, 'utf8') : ''
const lines = existing.split('\n').filter((l) => !/^\/calories(\/|\s)/.test(l))
const at = lines.findIndex((l) => /^\/\*\s/.test(l))
lines.splice(at === -1 ? lines.length : at, 0, ...rules)
writeFileSync(redirectsFile, lines.join('\n').replace(/\n*$/, '\n'))
console.log(`[calories] wrote ${foods.length + 1} pages, sitemap.xml and ${rules.length} redirect rules (${indexable ? 'indexable' : 'noindex'})`)

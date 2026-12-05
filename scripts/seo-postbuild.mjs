// Keeps the QA / preview sites out of Google. Netlify sets CONTEXT ("production", "branch-deploy",
// "deploy-preview"). Only the real production site stays indexable; everything else gets a
// "don't index" robots.txt and header. Local builds (no CONTEXT) are left alone.
import { writeFileSync, appendFileSync, existsSync } from 'node:fs'

const context = process.env.CONTEXT
if (context && context !== 'production') {
  writeFileSync('dist/robots.txt', 'User-agent: *\nDisallow: /\n')
  const headers = '/*\n  X-Robots-Tag: noindex, nofollow\n'
  if (existsSync('dist/_headers')) appendFileSync('dist/_headers', '\n' + headers)
  else writeFileSync('dist/_headers', headers)
  console.log(`[seo] ${context}: blocked from search engines`)
}

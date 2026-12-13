// Manual release from this machine: node scripts/release.mjs qa|prod   (see docs/releasing.md)
// 1. builds with Netlify's variables for that context; production also ignores the local .env (it points at QA, see vite.config.js envDir);
//    the QA build uses the local .env, which holds the QA Firebase project,
// 2. checks the built files point at the right Firebase project and abort BEFORE uploading anything if not,
// 3. uploads that exact build (no second build).
import { spawnSync } from 'node:child_process'
import { readdirSync, readFileSync } from 'node:fs'

const SITE = 'f898f062-789b-4b79-ba01-585445dac5ab'
const target = process.argv[2]
const T = {
  qa: { context: 'branch:qa', noEnvFile: false, deploy: ['--alias', 'qa'], want: 'nutricheck-qa', forbid: 'nutricheck-f7e71' },
  prod: { context: 'production', noEnvFile: true, deploy: ['--prod'], want: 'nutricheck-f7e71', forbid: 'nutricheck-qa' },
}[target]
if (!T) { console.error('Usage: node scripts/release.mjs qa|prod'); process.exit(2) }

const run = (args, env = {}) => {
  const r = spawnSync('npx', ['netlify', ...args], { stdio: 'inherit', env: { ...process.env, ...env } })
  if (r.status !== 0) { console.error(`\nStopped: "netlify ${args[0]}" failed. Nothing was published.`); process.exit(r.status || 1) }
}

console.log(`\n== Building for ${target} (${T.context}) ==`)
run(['build', '--context', T.context], { ...(T.noEnvFile ? { RELEASE_BUILD: '1' } : {}), NETLIFY_SITE_ID: SITE })

const dir = 'dist/assets'
const js = readdirSync(dir).filter((f) => f.endsWith('.js')).map((f) => readFileSync(`${dir}/${f}`, 'utf8'))
const has = (s) => js.some((c) => c.includes(s))
if (!has(T.want) || has(T.forbid)) {
  console.error(`\nSTOPPED: the build does not point at the ${target} Firebase project (expected ${T.want}${has(T.forbid) ? `, found ${T.forbid}` : ' missing'}). Nothing was published.`)
  process.exit(1)
}
console.log(`\nChecked: the build uses ${T.want} only.\n== Publishing ${target} ==`)
run(['deploy', '--no-build', '--dir', 'dist', '--site', SITE, '--message', `release ${target}`, ...T.deploy], { NETLIFY_SITE_ID: SITE })

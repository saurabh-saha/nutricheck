export const meta = {
  name: 'qa-sprint',
  description: 'One NutriCheck QA + dev sprint: catalogue, reviews, run, plan, parallel fixes, re-verify, PR into qa, CTO report',
  whenToUse: 'When the CTO asks to run a QA sprint. Args: { sprint: "S01", date: "YYYY-MM-DD", skip_catalogue?: true, from?: step }',
  phases: [
    { title: 'Setup', detail: 'read qa/config.yml, sprint branch, dev server' },
    { title: 'Catalogue', detail: 'qa-author writes or extends qa/test-cases.md' },
    { title: 'Review', detail: 'qa-reviewer x review_passes' },
    { title: 'Run', detail: 'qa-runner initial run x run_passes' },
    { title: 'Plan', detail: 'lead builds the board within the cap' },
    { title: 'Fix', detail: 'dev-1..dev-N in parallel worktrees, lead merges' },
    { title: 'Re-verify', detail: 'qa-runner re-runs fixed scenarios + P0' },
    { title: 'PR', detail: 'lead opens sprint PR into qa' },
    { title: 'Report', detail: 'manager writes the CTO report from files' },
  ],
}

const STEPS = ['setup', 'catalogue', 'review', 'run', 'plan', 'fix', 'reverify', 'pr', 'report']
const a = args || {}
if (!/^S\d+$/.test(a.sprint || '') || !/^\d{4}-\d{2}-\d{2}$/.test(a.date || '')) {
  throw new Error('args must be { sprint: "S01", date: "YYYY-MM-DD" } (dates cannot be read inside a workflow)')
}
const from = STEPS.indexOf(a.from || 'setup')
if (from < 0) throw new Error(`from must be one of ${STEPS.join(', ')}`)
const runs = (step) => STEPS.indexOf(step) >= from
const S = a.sprint, D = a.date
const ctx = `Sprint ${S}, date ${D}. Read qa/config.yml and .claude/skills/qa-sprint/SKILL.md first.`

// ---- Setup: config is read every time (script control flow needs it), branch/server only from 'setup'
phase('Setup')
const CONFIG = {
  type: 'object',
  properties: {
    base_branch: { type: 'string' }, sprint_branch_prefix: { type: 'string' },
    review_passes: { type: 'integer' }, run_passes: { type: 'integer' },
    dev_count: { type: 'integer' }, max_tasks_per_sprint: { type: 'integer' },
    open_pr: { type: 'boolean' }, app_url: { type: 'string' },
  },
  required: ['base_branch', 'sprint_branch_prefix', 'review_passes', 'run_passes', 'dev_count', 'max_tasks_per_sprint', 'open_pr', 'app_url'],
}
const cfg = await agent('Read qa/config.yml and return its values. Change nothing.', { label: 'read config', schema: CONFIG, effort: 'low' })
const sprintBranch = `${cfg.sprint_branch_prefix}${S}`
log(`${sprintBranch}: ${cfg.review_passes} review passes, ${cfg.run_passes} run pass(es), ${cfg.dev_count} devs, cap ${cfg.max_tasks_per_sprint} tasks`)

if (runs('setup')) {
  await agent(
    `${ctx}\nPrepare the sprint checkout. If there are uncommitted changes, stop and report them instead. ` +
    `git fetch origin; if branch ${sprintBranch} exists switch to it, else git switch -c ${sprintBranch} origin/${cfg.base_branch}. ` +
    `npm ci. Make sure qa/runs and qa/sprints/${S} exist. Start the dev server with preview_start name "nutricheck-dev" and confirm ${cfg.app_url} loads. ` +
    `Return the branch and short commit.`,
    { label: 'setup' })
}

// ---- Catalogue and reviews (sequential: every pass edits the same file)
if (runs('catalogue') && !a.skip_catalogue) {
  phase('Catalogue')
  await agent(`${ctx}\nWrite or extend qa/test-cases.md.`, { agentType: 'qa-author', label: 'qa-author' })
}
if (runs('review') && !a.skip_catalogue) {
  phase('Review')
  for (let pass = 1; pass <= cfg.review_passes; pass++) {
    await agent(`${ctx}\nYou are review pass ${pass} of ${cfg.review_passes}. Review qa/test-cases.md.`,
      { agentType: 'qa-reviewer', label: `qa-reviewer pass ${pass}` })
  }
}

// ---- Initial run
const RUN = {
  type: 'object',
  properties: { run_file: { type: 'string' }, pass: { type: 'integer' }, fail: { type: 'integer' }, blocked: { type: 'integer' }, skipped: { type: 'integer' } },
  required: ['run_file', 'pass', 'fail', 'blocked', 'skipped'],
}
let failures = null
if (runs('run')) {
  phase('Run')
  const r = await agent(`${ctx}\nDo the initial run (run_passes: ${cfg.run_passes}).`, { agentType: 'qa-runner', label: 'qa-runner initial', schema: RUN })
  failures = r.fail
  log(`Initial run ${r.run_file}: ${r.pass} pass, ${r.fail} fail, ${r.blocked} blocked, ${r.skipped} skipped`)
}

// ---- Plan
let taskCount = null
if (runs('plan') && failures !== 0) {
  phase('Plan')
  const p = await agent(`${ctx}\nPlan the sprint from the latest initial run file in qa/runs/ and write qa/sprints/${S}/board.md.`,
    { agentType: 'lead', label: 'lead plan', schema: { type: 'object', properties: { planned: { type: 'integer' }, backlog: { type: 'integer' } }, required: ['planned', 'backlog'] } })
  taskCount = p.planned
  log(`Board: ${p.planned} tasks planned, ${p.backlog} in backlog`)
}
if (failures === 0 || taskCount === 0) log('No failures to fix: skipping Fix and Re-verify')

// ---- Fix: devs in parallel, each in its own worktrees; then the lead records and merges
const nothingToFix = failures === 0 || taskCount === 0
if (runs('fix') && !nothingToFix) {
  phase('Fix')
  const devs = Array.from({ length: cfg.dev_count }, (_, i) => `dev-${i + 1}`)
  const reports = await parallel(devs.map((name) => () =>
    agent(`${ctx}\nYou are ${name}. Fix your tasks on qa/sprints/${S}/board.md and report each one.`,
      { agentType: 'dev', label: name, phase: 'Fix' })))
  const text = devs.map((n, i) => `## ${n}\n${reports[i] || '(no report: the agent failed or was skipped; treat its tasks as blocked)'}`).join('\n\n')
  await agent(`${ctx}\nDevs reported:\n\n${text}\n\nRecord these on the board, then merge every done task into ${sprintBranch} (Merge section of your instructions).`,
    { agentType: 'lead', label: 'lead merge', phase: 'Fix' })
}

// ---- Re-verify
if (runs('reverify') && !nothingToFix) {
  phase('Re-verify')
  const v = await agent(`${ctx}\nDo the reverify run on ${sprintBranch} and give a verified/reopened verdict per merged task.`,
    { agentType: 'qa-runner', label: 'qa-runner reverify' })
  await agent(`${ctx}\nThe checker's re-verify verdicts:\n\n${v || '(no report)'}\n\nUpdate the board and commit the qa/ files on ${sprintBranch}.`,
    { agentType: 'lead', label: 'lead update' })
}

// ---- PR
let pr = 'not opened'
if (runs('pr') && cfg.open_pr) {
  phase('PR')
  pr = await agent(`${ctx}\nCommit any uncommitted qa/ files, push ${sprintBranch} and open the sprint PR into ${cfg.base_branch}. Return only the PR URL.`,
    { agentType: 'lead', label: 'lead PR' })
}

// ---- Report
phase('Report')
const report = await agent(`${ctx}\nWrite qa/sprints/${S}/report.md from the files.`,
  { agentType: 'manager', label: 'manager report' })
await agent(`${ctx}\nCommit qa/sprints/${S}/report.md on ${sprintBranch}${cfg.open_pr ? ' and push it so the PR includes it' : ''}. Change nothing else.`,
  { agentType: 'lead', label: 'lead commit report', effort: 'low' })

return { sprint: S, branch: sprintBranch, pr, report_file: `qa/sprints/${S}/report.md`, manager: report }

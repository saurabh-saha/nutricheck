// Runs every scripted trainer conversation (tests/helpers/chatScripts.js) through the real flow engine with a real model as the
// parser, once for Gemini and once for Groq, several times each, and writes a pass/fail table with calls, tokens and estimated cost.
//
//   npm run chat:eval                 both models (keys from the environment or .env.local)
//   npm run chat:eval -- --models=gemini --runs=1 --only=bench
//   npm run chat:eval -- --no-rules   send every message to the model (no deterministic shortcut)
//
// Keys: GEMINI_API_KEY and GROQ_API_KEY. A missing key skips that model and says so. Keys are never printed or written.
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
for (const f of [join(root, ".env.local"), join(root, ".env")]) {
  if (!existsSync(f)) continue;
  for (const line of readFileSync(f, "utf8").split("\n")) {
    const m = line.match(/^\s*([A-Z_][A-Z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
}

const { handleMessage, createLlmParser, createHybridParser, createRulesParser } = await import("../src/chat/index.js");
const { extractJsonFromText } = await import("../src/utils/extractJson.js");
const { generate } = await import("../netlify/lib/ai.mjs");
const { estimateCost } = await import("../src/chat/budget.js");
const { SCRIPTS, play } = await import("../tests/helpers/chatScripts.js");

const arg = (name, d) => process.argv.find((a) => a.startsWith(`--${name}=`))?.split("=")[1] ?? d;
const RUNS = Number(arg("runs", 3));
const ONLY = arg("only", "");
const NO_RULES = process.argv.includes("--no-rules");
const MODELS = arg("models", "gemini,groq").split(",").filter(Boolean);
const KEYS = { gemini: "GEMINI_API_KEY", groq: "GROQ_API_KEY" };
const scripts = SCRIPTS.filter((s) => !ONLY || s.name.toLowerCase().includes(ONLY.toLowerCase()));

// One run of one script with one model.
async function runOne(script, provider) {
  const meter = { calls: 0, inputTokens: 0, outputTokens: 0, cost: 0, errors: 0 };
  const complete = async ({ prompt, attachments = [] }) => {
    const parts = [{ text: prompt }, ...attachments.map((a) => ({ inlineData: { data: a.data, mimeType: a.mimeType } }))];
    const out = await generate({ parts, label: `eval-${provider}`, budgetMs: 25000, withMeta: true, only: provider, parse: (t) => extractJsonFromText(t) });
    meter.calls++;
    meter.inputTokens += out.usage.inputTokens;
    meter.outputTokens += out.usage.outputTokens;
    meter.cost += estimateCost({ ...out.usage, model: out.model || provider, images: attachments.length });
    if (!out.value) { meter.errors++; throw new Error(`${provider}: no usable answer from the model`); }
    return out.value;
  };
  const llm = createLlmParser({ complete });
  const parser = NO_RULES ? llm : createHybridParser({ rules: createRulesParser(), llm });
  let flow = null;
  const t0 = Date.now();
  const send = async (text) => {
    const turn = await handleMessage({ domain: script.domain, content: { text }, flow, context: { today: new Date().toISOString().slice(0, 10) } }, { parser });
    flow = turn.flow || flow;
    return turn;
  };
  try {
    const { entries, problems, turns } = await play(script, send);
    script.expect(entries);
    if (problems.length) throw new Error(problems.join("; "));
    return { pass: true, ...meter, deterministic: parser.stats?.deterministic ?? 0, turns: turns.length, ms: Date.now() - t0 };
  } catch (err) {
    return { pass: false, why: String(err.message).split("\n")[0].slice(0, 220), ...meter, deterministic: parser.stats?.deterministic ?? 0, turns: 0, ms: Date.now() - t0 };
  }
}

const results = {}; // provider -> script name -> runs[]
const skipped = [];
for (const provider of MODELS) {
  if (!process.env[KEYS[provider]]) { skipped.push(provider); console.log(`skipping ${provider}: ${KEYS[provider]} is not set`); continue; }
  results[provider] = {};
  for (const script of scripts) {
    results[provider][script.name] = [];
    for (let i = 0; i < RUNS; i++) {
      const r = await runOne(script, provider);
      results[provider][script.name].push(r);
      console.log(`${provider.padEnd(6)} ${r.pass ? "PASS" : "FAIL"}  ${script.name.slice(0, 60)}  (${r.calls} model calls, ${r.deterministic} deterministic)${r.pass ? "" : `  ${r.why}`}`);
    }
  }
}

// ---- report ----
const sum = (a, f) => a.reduce((n, x) => n + f(x), 0);
const money = (n) => `$${n.toFixed(4)}`;
const lines = ["# Chat flow evaluation", ""];
lines.push(`Generated ${new Date().toISOString()} by \`npm run chat:eval\`. Each scripted conversation (\`tests/helpers/chatScripts.js\`) runs ${RUNS}× per model through the real flow engine${NO_RULES ? ", every message sent to the model" : ", deterministic first (the model is only asked for free text the rules cannot read)"}.`);
lines.push("A run passes only if the saved entries match exactly (reps and total kg per set, names, minutes) **and** the conversation had no repeated question, no forbidden question (e.g. weight for pull-ups, duration for strength), a read-back table for sets, and said what it assumed. Cost is an estimate from reported token usage (`src/chat/budget.js` prices).", "");
if (skipped.length) lines.push(`> **Skipped:** ${skipped.join(", ")} (no API key set).`, "");
const providers = Object.keys(results);
if (providers.length) {
  lines.push("## Pass rate (passed / runs)", "", `| Conversation | ${providers.join(" | ")} |`, `|---|${providers.map(() => "---|").join("")}`);
  for (const s of scripts) {
    const cells = providers.map((p) => { const r = results[p][s.name]; const n = r.filter((x) => x.pass).length; return `${n}/${r.length}${n === r.length ? " ✅" : n === 0 ? " ❌" : " ⚠️ flaky"}`; });
    lines.push(`| ${s.name} | ${cells.join(" | ")} |`);
  }
  lines.push("", "## Calls, tokens and estimated cost", "", "| Model | Runs | Model calls | Deterministic turns | Input tokens | Output tokens | Est. cost | Per conversation |", "|---|---|---|---|---|---|---|---|");
  for (const p of providers) {
    const all = Object.values(results[p]).flat();
    lines.push(`| ${p} | ${all.length} | ${sum(all, (x) => x.calls)} | ${sum(all, (x) => x.deterministic)} | ${sum(all, (x) => x.inputTokens)} | ${sum(all, (x) => x.outputTokens)} | ${money(sum(all, (x) => x.cost))} | ${money(sum(all, (x) => x.cost) / Math.max(1, all.length))} |`);
  }
  const failures = providers.flatMap((p) => scripts.flatMap((s) => results[p][s.name].filter((x) => !x.pass).map((x) => `- **${p}** · ${s.name}: ${x.why}`)));
  lines.push("", "## Failures", "", failures.length ? [...new Set(failures)].join("\n") : "None.");
}
const text = `${lines.join("\n")}\n`;
writeFileSync(join(root, "docs", "chat-eval-results.md"), text);
console.log(`\n${text}`);

// Builds the public /calories pages as plain HTML strings (no React, no browser APIs), so the build script can write
// real server-delivered HTML and the tests can check it. Data comes from src/data/calorieFoods.js after it passes
// src/utils/calorieCheck.js.

export const SITE_URL = "https://nutrichecks.netlify.app";
export const HUB_PATH = "/calories";
export const foodPath = (slug) => `${HUB_PATH}/${slug}`;
export const foodUrl = (slug) => `${SITE_URL}${foodPath(slug)}`;

export const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
// JSON inside a <script> tag must not be able to close it.
export const jsonForScript = (obj) => JSON.stringify(obj).replace(/</g, "\\u003c").replace(/>/g, "\\u003e").replace(/&/g, "\\u0026");

const round = (n, d = 1) => { const f = 10 ** d; return Math.round(n * f) / f; };
const num = (n) => String(round(n, 1)); // 12.0 -> "12", 12.34 -> "12.3"
const sentence = (s) => s.charAt(0).toUpperCase() + s.slice(1);

/** Nutrition for `grams` of a food with the given per-100 g values. Calories are whole numbers, the rest one decimal. */
export function scale(per100g, grams) {
  const r = grams / 100;
  return {
    calories: Math.round(per100g.calories * r),
    protein: round(per100g.protein * r), carbs: round(per100g.carbs * r),
    fat: round(per100g.fat * r), fiber: round(per100g.fiber * r),
  };
}

const gramsText = (g) => `${g < 10 ? round(g, 1) : Math.round(g)} g`;
// "2 medium rotis"; a serving that starts with an amount ("10 almonds", "100 g of tuna") becomes "2 × 10 almonds".
const countedLabel = (s, n) => (/^\d/.test(s.label) ? (n === 1 ? s.label : `${n} × ${s.label}`) : `${n} ${n === 1 ? s.label : s.plural}`);
const withWeight = (s, grams) => (/^\d+ g\b/.test(s.label) ? s.label : `${s.label} (${gramsText(grams)})`);

/** Every row of the serving-size table: each serving at each of its counts, then 100 g. */
export function servingRows(food) {
  const rows = [];
  for (const s of food.servings) {
    for (const n of s.counts) {
      const grams = n * s.grams;
      rows.push({ label: countedLabel(s, n), grams, gramsText: gramsText(grams), ...scale(food.per100g, grams) });
    }
  }
  if (!food.servings.some((s) => s.grams === 100 && s.counts.includes(1))) {
    rows.push({ label: "100 g", grams: 100, gramsText: "100 g", ...scale(food.per100g, 100) });
  }
  return rows;
}

/** The standard serving: the first serving, one of it. */
export function standardServing(food) {
  const s = food.servings[0];
  return { label: countedLabel(s, 1), grams: s.grams, gramsText: gramsText(s.grams), ...scale(food.per100g, s.grams) };
}

// Link into the app's add-food flow (the same ?q / ?qty / ?unit links the landing search already reads).
export function appLink(food) {
  const s = food.servings[0];
  const inApp = ["piece", "bowl", "plate", "cup"].includes(s.kind);
  const params = new URLSearchParams({
    q: food.name.replace(/\s*\(.*\)\s*$/, ""),
    qty: String(inApp ? 1 : round(s.grams, 1)),
    unit: inApp ? s.kind : "g",
    utm_source: "calorie_pages", utm_medium: "seo", utm_campaign: food.slug,
  });
  return `/nutrition?${params.toString()}`;
}

const stdText = (food) => { const s = standardServing(food); return withWeight({ label: s.label }, s.grams); };

// Search results cut a title at about 60 characters and a description at about 160: pick the fullest wording that fits.
export const TITLE_MAX = 60;
export const DESC_MIN = 70, DESC_MAX = 160;
const firstThatFits = (options, ok) => options.find(ok) ?? options[options.length - 1];

export const titleFor = (food) => {
  const std = standardServing(food);
  return firstThatFits([
    `Calories in ${food.name}: ${std.calories} kcal per ${food.servings[0].label} | NutriCheck`,
    `Calories in ${food.name}: ${std.calories} kcal per serving | NutriCheck`,
    `Calories in ${food.name}: ${std.calories} kcal | NutriCheck`,
    `Calories in ${food.name}: ${std.calories} kcal`,
    `Calories in ${food.name}`,
  ], (t) => t.length <= TITLE_MAX);
};

// Whole sentences only, never cut mid-word: the fullest version that is 70 to 160 characters long.
export function descriptionFor(food) {
  const std = standardServing(food);
  const macros = `${num(std.protein)} g protein, ${num(std.carbs)} g carbs and ${num(std.fat)} g fat`;
  return firstThatFits([
    `${food.name}: ${stdText(food)} has about ${std.calories} calories, ${macros}. Serving sizes, per 100 g values and similar foods.`,
    `${food.name}: ${stdText(food)} has about ${std.calories} calories, ${macros}. Serving sizes and per 100 g values.`,
    `${food.name}: ${stdText(food)} has about ${std.calories} calories, ${macros}.`,
    `${food.name}: about ${std.calories} calories, ${macros} in a typical serving. Serving sizes and per 100 g values.`,
    `${food.name}: about ${std.calories} calories, ${macros} in a typical serving.`,
    `${food.name}: about ${std.calories} calories and ${num(std.protein)} g protein per serving. Serving sizes and per 100 g values.`,
    `${food.name}: about ${std.calories} calories per serving. Serving sizes and per 100 g values.`,
  ], (d) => d.length >= DESC_MIN && d.length <= DESC_MAX);
}

/** Plain-language sentences generated from the numbers, so every page has its own text. */
export function explanation(food) {
  const p = food.per100g;
  const std = standardServing(food);
  const fromMacros = p.protein * 4 + p.carbs * 4 + p.fat * 9;
  const out = [food.about];
  if (fromMacros > 0) {
    const share = (v) => Math.round((v / fromMacros) * 100);
    const parts = [["carbohydrate", share(p.carbs * 4)], ["fat", share(p.fat * 9)], ["protein", share(p.protein * 4)]].filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
    out.push(`Where the calories come from: ${parts.map(([n, v]) => `about ${v}% from ${n}`).join(", ")}.`);
  }
  out.push(`${sentence(stdText(food))} is about ${Math.round((std.calories / 2000) * 100)}% of a 2,000 kcal day.`);
  const flags = [];
  if (p.protein * 4 >= 0.25 * fromMacros && p.protein >= 8) flags.push("a good source of protein");
  if (p.fiber >= 5) flags.push("high in fibre");
  else if (p.fiber >= 2.5) flags.push("a fair source of fibre");
  if (p.fat >= 15) flags.push("high in fat");
  else if (p.fat <= 3 && p.calories >= 20) flags.push("low in fat");
  if (flags.length) out.push(`Per 100 g it is ${flags.join(", ")}.`);
  return out;
}

export function relatedFoods(food, all, max = 6) {
  const bySlug = new Map(all.map((f) => [f.slug, f]));
  const picked = [];
  for (const slug of food.related || []) if (slug !== food.slug && bySlug.has(slug) && !picked.includes(slug)) picked.push(slug);
  for (const f of all) {
    if (picked.length >= 4) break;
    if (f.group === food.group && f.slug !== food.slug && !picked.includes(f.slug)) picked.push(f.slug);
  }
  return picked.slice(0, max).map((s) => bySlug.get(s));
}

/** JSON-LD: a WebPage whose main entity is a MenuItem with NutritionInformation, plus breadcrumbs. */
export function foodJsonLd(food, updated) {
  const url = foodUrl(food.slug);
  const std = standardServing(food);
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage", "@id": `${url}#webpage`, url, name: titleFor(food), description: descriptionFor(food), inLanguage: "en",
        dateModified: updated,
        isPartOf: { "@type": "WebSite", name: "NutriCheck", url: `${SITE_URL}/` },
        breadcrumb: { "@id": `${url}#breadcrumb` }, mainEntity: { "@id": `${url}#food` },
      },
      {
        "@type": "BreadcrumbList", "@id": `${url}#breadcrumb`,
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "NutriCheck", item: `${SITE_URL}/` },
          { "@type": "ListItem", position: 2, name: "Calories in common foods", item: `${SITE_URL}${HUB_PATH}` },
          { "@type": "ListItem", position: 3, name: food.name, item: url },
        ],
      },
      {
        "@type": "MenuItem", "@id": `${url}#food`, name: food.name, description: food.about,
        nutrition: {
          "@type": "NutritionInformation",
          servingSize: stdText(food),
          calories: `${std.calories} calories`,
          proteinContent: `${num(std.protein)} g`, carbohydrateContent: `${num(std.carbs)} g`,
          fatContent: `${num(std.fat)} g`, fiberContent: `${num(std.fiber)} g`,
        },
      },
    ],
  };
}

export function hubJsonLd(foods, updated) {
  const url = `${SITE_URL}${HUB_PATH}`;
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage", "@id": `${url}#webpage`, url, name: "Calories in common Indian foods", inLanguage: "en", dateModified: updated,
        isPartOf: { "@type": "WebSite", name: "NutriCheck", url: `${SITE_URL}/` },
        mainEntity: { "@type": "ItemList", numberOfItems: foods.length, itemListElement: foods.map((f, i) => ({ "@type": "ListItem", position: i + 1, url: foodUrl(f.slug), name: `Calories in ${f.name}` })) },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "NutriCheck", item: `${SITE_URL}/` },
          { "@type": "ListItem", position: 2, name: "Calories in common foods", item: url },
        ],
      },
    ],
  };
}

// ---------------------------------------------------------------- HTML

const THEME_SCRIPT = `try{var t=localStorage.getItem("nutricheck-theme");document.documentElement.setAttribute("data-theme",t==="light"?"light":t==="dark"?"dark":"auto")}catch(e){}`;

const CSS = `
:root{--bg:#fff;--fg:#111827;--muted:#6b7280;--card:#f9fafb;--line:#e5e7eb;--accent:#2563eb;--accent-fg:#fff}
@media (prefers-color-scheme:dark){:root[data-theme=auto],:root:not([data-theme]){--bg:#0b0f17;--fg:#f3f4f6;--muted:#9ca3af;--card:#131a26;--line:#243044;--accent:#60a5fa;--accent-fg:#0b0f17}}
:root[data-theme=dark]{--bg:#0b0f17;--fg:#f3f4f6;--muted:#9ca3af;--card:#131a26;--line:#243044;--accent:#60a5fa;--accent-fg:#0b0f17}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--fg);font:16px/1.6 system-ui,-apple-system,Segoe UI,Roboto,sans-serif}
a{color:var(--accent)}header,main,footer{max-width:46rem;margin:0 auto;padding:0 1rem}
header{display:flex;align-items:center;justify-content:space-between;padding-top:1rem;padding-bottom:.5rem}
header a.brand{font-weight:700;color:var(--fg);text-decoration:none}header nav a{margin-left:1rem;font-size:.9rem}
h1{font-size:1.75rem;line-height:1.25;margin:1rem 0 .5rem}h2{font-size:1.2rem;margin:2rem 0 .75rem}
.crumbs{font-size:.85rem;color:var(--muted)}.crumbs a{color:var(--muted)}
.lead{color:var(--muted);margin:0 0 1rem}
.facts{display:grid;grid-template-columns:repeat(auto-fit,minmax(5.5rem,1fr));gap:.5rem;margin:1rem 0}
.fact{background:var(--card);border:1px solid var(--line);border-radius:.75rem;padding:.6rem .5rem;text-align:center}
.fact b{display:block;font-size:1.3rem}.fact span{font-size:.75rem;color:var(--muted)}
.cta{display:inline-block;background:var(--accent);color:var(--accent-fg);font-weight:600;padding:.75rem 1.25rem;border-radius:.75rem;text-decoration:none;margin:.5rem 0}
.tablewrap{overflow-x:auto;border:1px solid var(--line);border-radius:.75rem}
table{border-collapse:collapse;width:100%;font-size:.9rem}th,td{padding:.5rem .6rem;text-align:right;white-space:nowrap}
th:first-child,td:first-child{text-align:left;white-space:normal;min-width:9rem}thead{background:var(--card)}tbody tr+tr td{border-top:1px solid var(--line)}
.note{background:var(--card);border:1px solid var(--line);border-radius:.75rem;padding:.75rem 1rem;font-size:.85rem;color:var(--muted);margin:1.5rem 0}
ul.links{list-style:none;padding:0;margin:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(14rem,1fr));gap:.5rem}
ul.links a{display:block;background:var(--card);border:1px solid var(--line);border-radius:.75rem;padding:.6rem .8rem;text-decoration:none;color:var(--fg)}
ul.links small{display:block;color:var(--muted)}footer{padding-top:2rem;padding-bottom:3rem;font-size:.85rem;color:var(--muted)}footer a{color:var(--muted)}
`;

function shell({ title, description, path, robots, jsonld, body }) {
  const url = `${SITE_URL}${path}`;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${esc(url)}">
<meta name="robots" content="${robots}">
<meta name="theme-color" content="#317EFB">
<link rel="icon" type="image/svg+xml" href="/favicon.svg">
<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32.png">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<meta property="og:site_name" content="NutriCheck">
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${esc(url)}">
<meta property="og:image" content="${SITE_URL}/pwa-icon-512.png">
<meta name="twitter:card" content="summary">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(description)}">
<meta name="twitter:image" content="${SITE_URL}/pwa-icon-512.png">
<script>${THEME_SCRIPT}</script>
<style>${CSS}</style>
<script type="application/ld+json">${jsonForScript(jsonld)}</script>
</head>
<body>
<header><a class="brand" href="/">NutriCheck</a><nav><a href="${HUB_PATH}">All foods</a><a href="/nutrition">Open the app</a></nav></header>
<main>
${body}
</main>
<footer><p><a href="/">NutriCheck</a> · <a href="${HUB_PATH}">Calories in common foods</a> · <a href="/terms">Terms</a></p><p>Values are typical estimates, not medical advice.</p></footer>
</body>
</html>
`;
}

export const ESTIMATE_NOTE = "Typical values for a home-style serving, based on IFCT 2017 and USDA FoodData Central ranges. Your own portion, recipe and the oil or ghee used will change them. General information, not medical advice.";

const fmtRow = (r) => `<tr><td>${esc(r.label)}</td><td>${r.gramsText}</td><td>${r.calories}</td><td>${num(r.protein)}</td><td>${num(r.carbs)}</td><td>${num(r.fat)}</td><td>${num(r.fiber)}</td></tr>`;

export function renderFoodPage(food, all, { updated, indexable = true } = {}) {
  const std = standardServing(food);
  const per100 = scale(food.per100g, 100);
  const rows = servingRows(food);
  const related = relatedFoods(food, all);
  const paras = explanation(food);
  const name = esc(food.name);
  const body = `<p class="crumbs"><a href="/">NutriCheck</a> › <a href="${HUB_PATH}">Calories in common foods</a> › ${name}</p>
<h1>Calories in ${name}</h1>
<p class="lead">${esc(sentence(stdText(food)))}: about <strong>${std.calories} calories</strong>.</p>
<div class="facts" aria-label="Nutrition for ${esc(food.servings[0].label)}">
<div class="fact"><b>${std.calories}</b><span>kcal</span></div>
<div class="fact"><b>${num(std.protein)} g</b><span>protein</span></div>
<div class="fact"><b>${num(std.carbs)} g</b><span>carbs</span></div>
<div class="fact"><b>${num(std.fat)} g</b><span>fat</span></div>
<div class="fact"><b>${num(std.fiber)} g</b><span>fibre</span></div>
</div>
<a class="cta" href="${esc(appLink(food))}">Log ${name} in NutriCheck</a>

<h2>Serving sizes</h2>
<div class="tablewrap"><table>
<thead><tr><th>Serving</th><th>Weight</th><th>Calories</th><th>Protein (g)</th><th>Carbs (g)</th><th>Fat (g)</th><th>Fibre (g)</th></tr></thead>
<tbody>
${rows.map(fmtRow).join("\n")}
</tbody></table></div>

<h2>Per 100 g</h2>
<p>100 g of ${name} has ${per100.calories} calories, ${num(per100.protein)} g protein, ${num(per100.carbs)} g carbohydrate, ${num(per100.fat)} g fat and ${num(per100.fiber)} g fibre.</p>

<h2>About ${name}</h2>
${paras.map((t) => `<p>${esc(t)}</p>`).join("\n")}

<p class="note"><strong>Estimates only.</strong> ${esc(ESTIMATE_NOTE)}</p>
<p><a class="cta" href="${esc(appLink(food))}">Add ${name} to today's log</a></p>

<h2>Similar foods</h2>
<ul class="links">
${related.map((f) => `<li><a href="${foodPath(f.slug)}">${esc(f.name)}<small>${standardServing(f).calories} kcal per ${esc(f.servings[0].label)}</small></a></li>`).join("\n")}
</ul>
<p><a href="${HUB_PATH}">See all foods</a></p>`;
  return shell({ title: titleFor(food), description: descriptionFor(food), path: foodPath(food.slug), robots: indexable ? "index, follow, max-image-preview:large" : "noindex, nofollow", jsonld: foodJsonLd(food, updated), body });
}

export function renderHubPage(foods, groups, { updated, indexable = true } = {}) {
  const sections = Object.entries(groups).map(([key, label]) => ({ label, items: foods.filter((f) => f.group === key) })).filter((s) => s.items.length);
  const body = `<p class="crumbs"><a href="/">NutriCheck</a> › Calories in common foods</p>
<h1>Calories in common Indian foods</h1>
<p class="lead">${foods.length} everyday foods, from roti, dal and paneer dishes to fruit and eggs. Each page shows calories, protein, carbs, fat and fibre for a standard serving and per 100 g, with other serving sizes.</p>
<a class="cta" href="/nutrition">Track your own meals in NutriCheck</a>
${sections.map((s) => `<h2>${esc(s.label)}</h2>
<ul class="links">
${s.items.map((f) => `<li><a href="${foodPath(f.slug)}">${esc(f.name)}<small>${standardServing(f).calories} kcal per ${esc(f.servings[0].label)}</small></a></li>`).join("\n")}
</ul>`).join("\n")}
<p class="note"><strong>Estimates only.</strong> ${esc(ESTIMATE_NOTE)}</p>`;
  return shell({
    title: "Calories in common Indian foods: roti, dal, paneer, rice and more | NutriCheck",
    description: `Calories, protein, carbs, fat and fibre for ${foods.length} common Indian foods, per serving and per 100 g. Roti, dal, rice, paneer dishes, eggs, chicken, fish, fruit and snacks.`,
    path: HUB_PATH, robots: indexable ? "index, follow, max-image-preview:large" : "noindex, nofollow", jsonld: hubJsonLd(foods, updated), body,
  });
}

/** sitemap.xml with every public page and its lastmod (YYYY-MM-DD). */
export function buildSitemap(foods, updated) {
  const urls = [{ loc: `${SITE_URL}/`, lastmod: updated }, { loc: `${SITE_URL}${HUB_PATH}`, lastmod: updated }, ...foods.map((f) => ({ loc: foodUrl(f.slug), lastmod: f.updated || updated }))];
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url>\n    <loc>${esc(u.loc)}</loc>\n    <lastmod>${u.lastmod}</lastmod>\n  </url>`).join("\n")}
</urlset>
`;
}

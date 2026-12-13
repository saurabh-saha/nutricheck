// F-753: the footer no longer links to /calories; the static calorie pages stay discoverable (index.html block, sitemap, hub links, redirects).
import { describe, it, expect } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import layoutSrc from "../src/components/Layout.jsx?raw";
import indexHtml from "../index.html?raw";
import robots from "../public/robots.txt?raw";
import redirects from "../public/_redirects?raw";

describe("F-753 footer and calorie-page discoverability", () => {
  it("the footer is '© year NutriCheck · Terms & disclaimer' with no Calories link and no dangling separator", () => {
    const footer = layoutSrc.slice(layoutSrc.indexOf("<footer"), layoutSrc.indexOf("</footer>"));
    expect(footer).toContain("Terms &amp; disclaimer");
    expect(footer).not.toMatch(/calories|Calories in foods/);
    expect(footer.match(/·/g)).toHaveLength(1);
  });
  it("the plain link to /calories stays in the static HTML every route serves, robots allows crawling and names the sitemap, the app is not a catch-all for /calories", () => {
    expect(indexHtml).toContain('<a href="/calories">Calories in common foods</a>');
    expect(robots).toMatch(/Allow: \//); expect(robots).not.toMatch(/Disallow: \/calories/); expect(robots).toContain("Sitemap: https://nutrichecks.netlify.app/sitemap.xml");
    expect(redirects).toContain("/* /index.html 200"); // the SPA catch-all; the build writes forced /calories rules in front of it (checked below on dist)
  });
  const built = existsSync("dist/calories/index.html");
  it.skipIf(!built)("build output (when dist exists): hub links every food page, each page is in the sitemap with a canonical, JSON-LD and a link back to the hub", () => {
    const hub = readFileSync("dist/calories/index.html", "utf8");
    const sitemap = readFileSync("dist/sitemap.xml", "utf8");
    const foods = [...new Set([...hub.matchAll(/href="\/calories\/([a-z0-9-]+)"/g)].map((m) => m[1]))];
    const dr = readFileSync("dist/_redirects", "utf8");
    expect(dr.indexOf("/calories /calories/index.html 200!")).toBeGreaterThan(-1);
    expect(dr.indexOf("/calories/roti /calories/roti/index.html 200!")).toBeLessThan(dr.indexOf("/* /index.html 200"));
    expect(foods.length).toBeGreaterThan(100);
    expect(sitemap).toContain("<loc>https://nutrichecks.netlify.app/calories</loc>");
    for (const f of foods) expect(sitemap, f).toContain(`<loc>https://nutrichecks.netlify.app/calories/${f}</loc>`);
    const page = readFileSync("dist/calories/roti/index.html", "utf8");
    expect(page).toContain('rel="canonical" href="https://nutrichecks.netlify.app/calories/roti"'); expect(page).toContain("application/ld+json"); expect(page).toContain('href="/calories"');
  });
});

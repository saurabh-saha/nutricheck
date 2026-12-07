import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { ROUTES, LEGACY_REDIRECTS, HISTORY_FILTERS, LEGACY_HISTORY_TYPES, historyPath, historyFilterFrom, legacyTarget, PAGE_TITLES } from "../src/routes.js";
import { HOME_SECTIONS } from "../src/widgets/registry.js";

const read = (p) => readFileSync(new URL(p, import.meta.url), "utf8");
const newPaths = new Set(Object.values(ROUTES));

describe("route table", () => {
  it("is /<area> or /<area>/<subpage>, lower case", () => {
    for (const p of newPaths) expect(p).toMatch(/^(\/|\/[a-z]+(\/[a-z]+)?)$/);
  });
  it("has a tab title for every page except Home", () => {
    for (const p of newPaths) if (p !== "/") expect(PAGE_TITLES[p], p).toBeTruthy();
  });
  it("registers each route in App.jsx", () => {
    const app = read("../src/App.jsx");
    for (const key of Object.keys(ROUTES)) if (key !== "home") expect(app).toContain(`ROUTES.${key}}`);
  });
});

describe("old paths", () => {
  it("every old path maps to a live new path", () => {
    for (const { from, to } of LEGACY_REDIRECTS) {
      expect(newPaths.has(to), `${from} -> ${to}`).toBe(true);
      expect(newPaths.has(from), `${from} is still a route`).toBe(false);
    }
  });
  it("covers every path the app used before", () => {
    const old = ["/track", "/profile/nutrition", "/workout", "/planner", "/water", "/meditate", "/profile/health"];
    expect(LEGACY_REDIRECTS.map((r) => r.from).sort()).toEqual(old.sort());
  });
  it("Health: the sixth tab, its own routes, and the old /profile/health still lands on Health or Food", () => {
    expect(ROUTES.health).toBe("/health");
    expect(ROUTES.healthGoals).toBe("/health/goals");
    expect(ROUTES.food).toBe("/nutrition/food");
    expect(HISTORY_FILTERS).toContain("health");
    expect(historyPath("health")).toBe("/history?filter=health");
    expect(historyFilterFrom(new URLSearchParams("type=health"))).toBe("health");
    expect(legacyTarget("/profile/health", "?edit=r1")).toBe("/health?edit=r1");
    const app = read("../src/App.jsx");
    expect(app).toMatch(/LegacyHealth/);
    expect(read("../public/_redirects")).toMatch(/\/profile\/health tab=food\s+\/nutrition\/food\s+301/);
  });
  it("keeps the query and #hash", () => {
    expect(legacyTarget("/track", "?q=roti&qty=2")).toBe("/nutrition?q=roti&qty=2");
    expect(legacyTarget("/profile/nutrition", "", "#water")).toBe("/nutrition/goals#water");
    expect(legacyTarget("/nutrition")).toBeNull();
  });
  it("has a 301 in public/_redirects for each, before the catch-all", () => {
    const lines = read("../public/_redirects").split("\n").map((l) => l.trim()).filter((l) => l && !l.startsWith("#"));
    const catchAll = lines.findIndex((l) => l.startsWith("/*"));
    for (const { from, to } of LEGACY_REDIRECTS) {
      const i = lines.findIndex((l) => l.split(/\s+/).join(" ") === `${from} ${to} 301`);
      expect(i, from).toBeGreaterThanOrEqual(0);
      expect(i).toBeLessThan(catchAll);
    }
  });
  it("leaves /calories out of the service worker's app-shell fallback", () => {
    expect(read("../vite.config.js")).toContain("/^\\/calories/");
  });
});

describe("History filters", () => {
  const p = (s) => new URLSearchParams(s);
  it("reads ?filter= and defaults to nutrition", () => {
    for (const f of HISTORY_FILTERS) expect(historyFilterFrom(p(`filter=${f}`))).toBe(f);
    expect(historyFilterFrom(p(""))).toBe("nutrition");
    expect(historyFilterFrom(p("filter=nope"))).toBe("nutrition");
  });
  it("still understands the old ?type=", () => {
    for (const [t, f] of Object.entries(LEGACY_HISTORY_TYPES)) expect(historyFilterFrom(p(`type=${t}`))).toBe(f);
  });
  it("builds links", () => {
    expect(historyPath("nutrition")).toBe("/history");
    expect(historyPath("body")).toBe("/history?filter=body");
    expect(historyPath("mind")).toBe("/history?filter=mind");
  });
});

describe("tab bar and Home widgets", () => {
  it("the tab bar and Home tiles use only new routes", () => {
    const nav = read("../src/components/BottomNav.jsx");
    for (const key of ["nutrition", "body", "hydration", "mind", "health"]) expect(nav).toContain(`ROUTES.${key}`);
    const routes = HOME_SECTIONS.flatMap((g) => g.widgets.map((w) => w.route));
    expect(routes.length).toBeGreaterThan(0);
    for (const r of routes) expect(newPaths.has(r), r).toBe(true);
  });
  it("tab matching: an area tab stays active on its sub page (NavLink prefix match)", () => {
    const active = (tab, path) => path === tab || path.startsWith(`${tab}/`);
    expect(active(ROUTES.nutrition, ROUTES.nutritionGoals)).toBe(true);
    expect(active(ROUTES.body, ROUTES.bodyGoals)).toBe(true);
    expect(active(ROUTES.body, ROUTES.nutrition)).toBe(false);
  });
});

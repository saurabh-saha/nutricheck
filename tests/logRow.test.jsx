import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import LogRow from "../src/components/LogRow.jsx";

const html = (props) => renderToStaticMarkup(<MemoryRouter><LogRow {...props} /></MemoryRouter>);

describe("LogRow", () => {
  it("has the add button first and History next to it, linking to that area's history", () => {
    const out = html({ add: { to: "/health", label: "Add a lab report" }, history: "health" });
    expect(out.indexOf("Add a lab report")).toBeLessThan(out.indexOf("History"));
    expect(out).toContain('href="/health"');
    expect(out).toContain('href="/history?filter=health"');
  });
  it("nutrition history is the plain /history; body has its filter", () => {
    expect(html({ add: { to: "/nutrition", label: "Log food" }, history: "nutrition" })).toContain('href="/history"');
    expect(html({ add: { to: "/body", label: "Log a workout" }, history: "body" })).toContain('href="/history?filter=body"');
  });
  it("stays on one line: no wrap class, scrolls sideways, buttons do not shrink", () => {
    const out = html({ add: { to: "/body", label: "Log a workout" }, history: "body" });
    expect(out).toContain("flex-nowrap");
    expect(out).toContain("overflow-x-auto");
    expect(out).not.toContain("flex-wrap ");
    expect(out.match(/shrink-0/g)).toHaveLength(2);
  });
});

import { readFileSync } from "node:fs";
import { join } from "node:path";
describe("F-708: the nutrition goals page has no add buttons, only History", () => {
  const src = readFileSync(join(globalThis.process.cwd(), "src/pages/ProfileNutrition.jsx"), "utf8");
  it("every row on the goals page is History only (Nutrition, Hydration, Mind), none passes an add button", () => {
    expect(src.match(/<LogRow/g)).toHaveLength(3);
    for (const h of ["nutrition", "hydration", "mind"]) expect(src).toContain(`<LogRow history="${h}" />`);
    expect(src).not.toMatch(/<LogRow add=/);
    expect(src).not.toMatch(/label: "Add /);
    expect(src.indexOf('id="targets"')).toBeLessThan(src.indexOf("<LogRow"));
  });
  it("a row without an add button renders just History, linking to that area's history, with no empty gap element", () => {
    for (const [h, href] of [["nutrition", "/history"], ["hydration", "/history?filter=hydration"], ["mind", "/history?filter=mind"]]) {
      const out = html({ history: h });
      expect(out).toContain(`href="${href}"`);
      expect(out).toContain("History");
      expect(out).not.toMatch(/Add /);
      expect(out.match(/<a /g)).toHaveLength(1);
      expect(out.match(/shrink-0/g)).toHaveLength(1);
    }
  });
});

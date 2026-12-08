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
describe("nutrition goals page", () => {
  it("has an Add nutrition row at the top and at the bottom of Daily targets, both going to /nutrition", () => {
    const src = readFileSync(join(globalThis.process.cwd(), "src/pages/ProfileNutrition.jsx"), "utf8");
    const rows = src.match(/<LogRow add=\{\{ to: ROUTES\.nutrition, label: "Add nutrition" \}\} history="nutrition" \/>/g) || [];
    expect(rows).toHaveLength(2);
    expect(src.indexOf('id="targets"')).toBeLessThan(src.lastIndexOf("<LogRow"));
  });
});

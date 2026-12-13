// F-712: the day chosen on a page lives in the page URL (?day=), so it survives History and Back, and a reload; the bottom nav opens on today.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter, Link, Routes, Route, useLocation, useNavigate } from "react-router-dom";
import { readFileSync } from "node:fs";
import { join } from "node:path";

vi.mock("firebase/firestore", () => ({ getFirestore: () => ({}), collection: vi.fn(), addDoc: vi.fn(), getDocs: vi.fn(), doc: vi.fn(), setDoc: vi.fn(), updateDoc: vi.fn(), deleteDoc: vi.fn(), waitForPendingWrites: vi.fn() }));
vi.mock("firebase/auth", async (orig) => ({ ...(await orig()), getAuth: () => ({ currentUser: null }), onAuthStateChanged: () => () => {} }));
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const { useSelectedDay } = await import("../src/hooks/useToday.js");
const { historyPath } = await import("../src/routes.js");

let root, host, loc, nav;
const Spy = () => { loc = useLocation(); nav = useNavigate(); return null; };
// A stand-in for an area page: the day chip (a button per day), the shown day, and the History link the real pages build the same way.
const Page = ({ area }) => {
  const [date, setDate] = useSelectedDay();
  return (<div><span data-testid="shown">{date}</span><button data-testid="pick" onClick={() => setDate("2026-12-07")}>pick 7 Dec</button><button data-testid="today" onClick={() => setDate("2026-12-13")}>pick today</button>
    <Link data-testid="history" to={historyPath(area, date)}>History</Link><Link data-testid="nav" to={`/${area}`}>nav</Link></div>);
};
const AREAS = [["body", "body"], ["nutrition", "nutrition"], ["hydration", "hydration"], ["mind", "mind"]];
beforeEach(() => { vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime(new Date("2026-12-13T10:00:00")); host = document.createElement("div"); document.body.append(host); root = createRoot(host); });
afterEach(() => { act(() => root.unmount()); host.remove(); vi.useRealTimers(); });
const open = async (url) => {
  await act(async () => { root.render(<MemoryRouter initialEntries={[url]}><Spy /><Routes>{AREAS.map(([a]) => <Route key={a} path={`/${a}`} element={<Page area={a} />} />)}<Route path="/history" element={<div data-testid="hist">history</div>} /></Routes></MemoryRouter>); });
};
const q = (id) => host.querySelector(`[data-testid="${id}"]`);
const click = async (el) => { await act(async () => { el.click(); }); };

describe.each(AREAS)("%s page", (area) => {
  it("choose 7 Dec, go to History, Back: still 7 Dec", async () => {
    await open(`/${area}`);
    expect(q("shown").textContent).toBe("2026-12-13");
    await click(q("pick"));
    expect(loc.search).toBe("?day=2026-12-07");
    expect(q("shown").textContent).toBe("2026-12-07");
    await click(q("history"));
    expect(loc.pathname).toBe("/history");
    expect(loc.search).toContain("day=2026-12-07");
    await act(async () => { nav(-1); }); // the header Back and the browser back button
    expect(loc.pathname).toBe(`/${area}`);
    expect(q("shown").textContent).toBe("2026-12-07");
  });
  it("a reload (fresh mount on the same URL) keeps the day", async () => {
    await open(`/${area}?day=2026-12-07`);
    expect(q("shown").textContent).toBe("2026-12-07");
  });
  it("the chip changes replace the URL (no history step); today is not written", async () => {
    await open(`/${area}`);
    await click(q("pick"));
    await click(q("today"));
    expect(loc.search).toBe("");
    expect(q("shown").textContent).toBe("2026-12-13");
  });
  it("a bottom-nav style link (no ?day=) opens on today", async () => {
    await open(`/${area}?day=2026-12-07`);
    await click(q("nav"));
    expect(loc.search).toBe("");
    expect(q("shown").textContent).toBe("2026-12-13");
  });
  it.each(["2026-12-14", "2030-01-01", "2026-02-30", "junk", "2026-1-5"])("an invalid or future ?day=%s shows today", async (bad) => {
    await open(`/${area}?day=${bad}`);
    expect(q("shown").textContent).toBe("2026-12-13");
  });
});

describe("the real pages use the URL-backed day", () => {
  const read = (f) => readFileSync(join(globalThis.process.cwd(), f), "utf8");
  it.each(["src/pages/NutritionTracker.jsx", "src/pages/Workout.jsx", "src/pages/Water.jsx", "src/pages/Meditate.jsx"])("%s: useSelectedDay and the History link both carry the day", (f) => {
    const src = read(f);
    expect(src).toContain("useSelectedDay()");
    expect(src).toMatch(/historyPath\("[a-z]+", (selectedDate|date)\)/);
  });
  it("the History header Back goes to the previous page entry, which keeps its ?day=", () => {
    expect(read("src/components/Header.jsx")).toContain("navigate(-1)");
  });
});

describe("F-712: the Body page's body-part filter is in the URL", () => {
  const src = readFileSync(join(globalThis.process.cwd(), "src/pages/Workout.jsx"), "utf8");
  it("reads ?part= (validated, else all) and writes it with replace, omitting all", () => {
    expect(src).toContain('searchParams.get("part")');
    expect(src).toMatch(/PARTS\.includes\(partParam\)/);
    expect(src).toMatch(/n\.set\("part", v\)/);
    expect(src).toMatch(/n\.delete\("part"\)/);
    expect(src).toContain("{ replace: true }");
  });
});

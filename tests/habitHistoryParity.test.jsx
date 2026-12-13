// F-710: History > Mind has the same structure as History > Hydration (day cards with totals, count text, day chip, show more, empty state with a
// link, edit and delete with a confirm), and every History tab uses the one shared header so nothing moves between tabs.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { readFileSync } from "node:fs";
import { join } from "node:path";

vi.mock("firebase/firestore", () => ({ getFirestore: () => ({}), collection: vi.fn(), addDoc: vi.fn(), getDocs: vi.fn(), doc: vi.fn(), setDoc: vi.fn(), updateDoc: vi.fn(), deleteDoc: vi.fn(), waitForPendingWrites: vi.fn() }));
vi.mock("firebase/auth", async (orig) => ({ ...(await orig()), getAuth: () => ({ currentUser: null }), onAuthStateChanged: (_a, cb) => { cb(null); return () => {}; } }));
vi.mock("../src/components/Layout", () => ({ default: ({ children }) => <div>{children}</div> }));
const medDays = { value: {} }, waterDays = { value: {} };
const saveMed = vi.fn(async () => {}), saveWater = vi.fn(async () => {});
vi.mock("../src/utils/meditation", () => ({ getMeditationDays: async () => medDays.value, getMeditationGoal: async () => 10, saveMeditationDay: (...a) => saveMed(...a) }));
vi.mock("../src/utils/water", () => ({ getWaterDays: async () => waterDays.value, saveWaterDay: (...a) => saveWater(...a) }));
vi.mock("../src/utils/profile", () => ({ loadProfile: async () => ({}) }));
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const { default: MeditationHistory } = await import("../src/components/MeditationHistory.jsx");
const { default: WaterHistory } = await import("../src/components/WaterHistory.jsx");

const AT = new Date("2026-12-12T19:00:00").getTime();
const dayOf = (n, i = 0) => { const d = new Date("2026-12-12T00:00:00"); d.setDate(d.getDate() - i); return [`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`, n]; };
const med = (m, id = "a") => ({ minutes: m, logs: [{ id, minutes: m, at: AT }] });
const wat = (ml, id = "a") => ({ ml, logs: [{ id, ml, at: AT }] });

let root, host;
beforeEach(() => { saveMed.mockClear(); saveWater.mockClear(); host = document.createElement("div"); document.body.append(host); root = createRoot(host); });
afterEach(() => { act(() => root.unmount()); host.remove(); vi.restoreAllMocks(); });
const mount = async (el) => { await act(async () => { root.render(<MemoryRouter>{el}</MemoryRouter>); }); await act(async () => { await new Promise((r) => setTimeout(r, 10)); }); };
const sw = <span data-testid="sw">switcher</span>;
const kinds = {
  mind: { El: MeditationHistory, data: medDays, make: (n, i) => med(n, `m${i}`), unit: "min", save: saveMed, empty: /No meditation logged yet\. Log a session from/, link: "/mind", total: /10 min \/ 10 min/ },
  water: { El: WaterHistory, data: waterDays, make: (n, i) => wat(n, `w${i}`), unit: "ml", save: saveWater, empty: /No water logged yet\. Add some from/, link: "/hydration", total: /500 ml|0\.5 L|500 ml \/ / },
};

describe.each(Object.entries(kinds))("History > %s", (name, k) => {
  const set = (entries) => { k.data.value = Object.fromEntries(entries); };
  it("empty state has a link to where it is logged", async () => {
    set([]);
    await mount(<k.El switcher={sw} />);
    expect(host.textContent).toMatch(k.empty);
    expect(host.querySelector(`main a[href="${k.link}"], a[href="${k.link}"]`)).not.toBeNull();
    expect(host.querySelector('[data-testid="history-count"]').textContent).toMatch(/^0 /);
  });
  it("shows the shared header (same title, switcher on the second row), a day chip, count text and a card per day with its total", async () => {
    set([dayOf(k.make(name === "mind" ? 10 : 500, 0), 0), dayOf(k.make(name === "mind" ? 10 : 500, 1), 1)]);
    await mount(<k.El switcher={sw} />);
    const header = host.querySelector('[data-testid="history-header"]');
    expect(header.querySelector("h1").textContent).toBe("History");
    expect(header.children[1].querySelector('[data-testid="sw"]')).not.toBeNull();
    expect(header.textContent).toContain(name === "mind" ? "2 sessions" : "2 drinks");
    expect(header.querySelector('input[type="date"]')).not.toBeNull();
    expect(host.querySelectorAll("section")).toHaveLength(2);
    expect(host.textContent).toMatch(name === "mind" ? /10 min \/ 10 min/ : /500 ml/);
    expect(host.textContent).not.toMatch(/Not met|Done\b/); // the same card as the others: a bar and a total, no extra word
  });
  it("picking a day shows only that day; clearing brings the rest back", async () => {
    set([dayOf(k.make(10, 0), 0), dayOf(k.make(10, 1), 1)]);
    await mount(<k.El switcher={sw} />);
    const input = host.querySelector('input[type="date"]');
    const target = dayOf(0, 1)[0];
    await act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(input, target); input.dispatchEvent(new Event("input", { bubbles: true })); input.dispatchEvent(new Event("change", { bubbles: true })); });
    expect(host.querySelectorAll("section")).toHaveLength(1);
    expect(host.textContent).toContain(name === "mind" ? "1 session" : "1 drink");
    await act(async () => { host.querySelector('button[aria-label="Show all dates"]').click(); });
    expect(host.querySelectorAll("section")).toHaveLength(2);
  });
  it("pages with Show more (30 days at a time)", async () => {
    set(Array.from({ length: 35 }, (_, i) => dayOf(k.make(10, i), i)));
    await mount(<k.El switcher={sw} />);
    expect(host.querySelectorAll("section")).toHaveLength(30);
    const more = [...host.querySelectorAll("button")].find((b) => /Show more \(5 left\)/.test(b.textContent));
    await act(async () => { more.click(); });
    expect(host.querySelectorAll("section")).toHaveLength(35);
  });
  it("edit saves the new amount; delete asks first and Cancel keeps the log", async () => {
    set([dayOf(k.make(10, 0), 0)]);
    await mount(<k.El switcher={sw} />);
    await act(async () => { host.querySelector('button[aria-label^="Edit"]').click(); });
    const input = host.querySelector(`form input[type="number"]`);
    await act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(input, "100"); input.dispatchEvent(new Event("input", { bubbles: true })); });
    await act(async () => { host.querySelector('button[aria-label="Save"]').click(); });
    expect(k.save).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(k.save.mock.calls[0][1])).toContain("100");
    k.save.mockClear();
    const confirm = vi.spyOn(window, "confirm").mockReturnValueOnce(false).mockReturnValueOnce(true);
    await act(async () => { host.querySelector('button[aria-label^="Remove"]').click(); });
    expect(confirm.mock.calls[0][0]).toMatch(new RegExp(`^Remove .*${k.unit} logged at`));
    expect(k.save).not.toHaveBeenCalled();
    await act(async () => { host.querySelector('button[aria-label^="Remove"]').click(); });
    expect(k.save).toHaveBeenCalledTimes(1);
  });
});

describe("F-710: every History tab uses the one header", () => {
  const read = (f) => readFileSync(join(globalThis.process.cwd(), f), "utf8");
  it.each(["src/pages/History.jsx", "src/components/ExerciseHistory.jsx", "src/components/WaterHistory.jsx", "src/components/MeditationHistory.jsx", "src/components/health/HealthHistory.jsx", "src/components/health/SupplementHistory.jsx"])("%s uses <HistoryToolbar> and <HistoryDayCard>, with no title of its own", (f) => {
    const src = read(f);
    expect(src).toMatch(/<HistoryToolbar|HabitHistory/);
    if (!/HabitHistory/.test(src)) expect(src).toContain("<HistoryDayCard");
    expect(src).not.toContain('<h1 className="text-2xl font-bold">History</h1>');
    expect(src).not.toMatch(/<AreaBadge area=/);
    expect(src).not.toMatch(/<section[^>]*rounded/); // no hand-made day cards
  });
  it("the header markup puts the title row first (min height 44 px, day chip on its right) and the switcher on its own row below, always", () => {
    const src = read("src/components/HistoryHeader.jsx");
    expect(src).toContain("min-h-11");
    expect(src).toContain('<AreaBadge area="history" />');
    expect(src.indexOf("{right}")).toBeLessThan(src.indexOf("{switcher}"));
  });
});

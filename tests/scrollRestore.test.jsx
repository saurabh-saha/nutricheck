import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { createRoot } from "react-dom/client";
import { act } from "react";
import { MemoryRouter, Routes, Route, Link, useNavigate } from "react-router-dom";
import { createScrollStore, scrollAction, restoreScroll } from "../src/utils/scrollRestore.js";
import { useRouteScroll } from "../src/hooks/useRouteScroll.js";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

describe("scroll store", () => {
  it("keeps a position per history key, rounded, in storage so a reload keeps it", () => {
    localStorage.clear(); sessionStorage.clear();
    const a = createScrollStore();
    a.set("k1", 812.6); a.set("k2", 0);
    expect(a.get("k1")).toBe(813);
    expect(a.get("nope")).toBeNull();
    expect(createScrollStore().get("k1")).toBe(813);
  });
});

describe("scrollAction", () => {
  const L = (pathname, search = "", hash = "") => ({ pathname, search, hash });
  it("Back/Forward restores; a new page goes to the top", () => {
    expect(scrollAction({ type: "POP", prev: L("/nutrition"), next: L("/goals") })).toBe("restore");
    expect(scrollAction({ type: "PUSH", prev: L("/goals"), next: L("/nutrition", "?day=2026-12-09") })).toBe("top");
    expect(scrollAction({ type: "REPLACE", prev: L("/a"), next: L("/b") })).toBe("top");
  });
  it("a replace that only changes the query on the same page, the same link again, and anchors do not move the page", () => {
    expect(scrollAction({ type: "REPLACE", prev: L("/history", "?filter=a"), next: L("/history", "?filter=b") })).toBe("keep");
    expect(scrollAction({ type: "PUSH", prev: L("/body", "?day=1"), next: L("/body", "?day=1") })).toBe("keep");
    expect(scrollAction({ type: "PUSH", prev: L("/a"), next: L("/b", "", "#x") })).toBe("keep");
    expect(scrollAction({ type: "PUSH", prev: L("/body", "?day=1"), next: L("/body") })).toBe("top"); // the bottom nav on the same page: start fresh
  });
});

describe("restoreScroll waits for the content", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());
  const env = (height) => {
    const win = Object.assign(new EventTarget(), { innerHeight: 800, scrollY: 0, scrollTo: vi.fn((x, y) => { win.scrollY = y; }) });
    const doc = { documentElement: { scrollHeight: height } };
    return { win, doc };
  };
  it("scrolls at once when the page is tall enough", () => {
    const e = env(5000);
    restoreScroll(1200, e);
    expect(e.win.scrollTo).toHaveBeenCalledWith(0, 1200);
  });
  it("does not scroll before the height exists, then does when the data has arrived", () => {
    const e = env(900);
    restoreScroll(1200, e);
    expect(e.win.scrollTo).not.toHaveBeenCalled();
    vi.advanceTimersByTime(400);
    expect(e.win.scrollTo).not.toHaveBeenCalled();
    e.doc.documentElement.scrollHeight = 4000; // content loaded
    vi.advanceTimersByTime(100);
    expect(e.win.scrollTo).toHaveBeenCalledWith(0, 1200);
  });
  it("gives up after 1.5 s and goes as far as the page goes", () => {
    const e = env(1500);
    restoreScroll(1200, { ...e, wait: 1500 });
    vi.advanceTimersByTime(1700);
    expect(e.win.scrollTo).toHaveBeenLastCalledWith(0, 700);
    const f = env(1000); restoreScroll(5000, f); vi.advanceTimersByTime(1700);
    expect(f.win.scrollTo).toHaveBeenLastCalledWith(0, 200);
  });
  it("stops when the person scrolls themselves", () => {
    const e = env(900);
    restoreScroll(1200, e);
    e.win.dispatchEvent(new Event("wheel"));
    e.doc.documentElement.scrollHeight = 4000;
    vi.advanceTimersByTime(500);
    expect(e.win.scrollTo).not.toHaveBeenCalled();
  });
  it("a saved 0 just goes to the top", () => {
    const e = env(900);
    restoreScroll(0, e);
    expect(e.win.scrollTo).toHaveBeenCalledWith(0, 0);
  });
});

describe("the router helper", () => {
  let host, root, scrollTo, nav, height;
  beforeEach(() => {
    vi.useFakeTimers(); sessionStorage.clear();
    height = 3000;
    scrollTo = vi.fn((x, y) => { window.scrollY = y; });
    window.scrollTo = scrollTo; window.scrollY = 0; Object.defineProperty(window, "innerHeight", { value: 800, configurable: true });
    Object.defineProperty(document.documentElement, "scrollHeight", { get: () => height, configurable: true });
    host = document.createElement("div"); document.body.append(host); root = createRoot(host);
  });
  afterEach(() => { act(() => root.unmount()); host.remove(); vi.useRealTimers(); });

  function Shell() { useRouteScroll(); nav = useNavigate(); return null; }
  function Goals() { return <Link to="/nutrition?day=2026-12-09" id="dot">dot</Link>; }
  const mount = () => act(() => root.render(
    <MemoryRouter initialEntries={["/goals"]}><Shell /><Routes><Route path="/goals" element={<Goals />} /><Route path="/nutrition" element={<p>n</p>} /><Route path="/history" element={<p>h</p>} /></Routes></MemoryRouter>));
  const scrollTo_ = (y) => { window.scrollY = y; act(() => { window.dispatchEvent(new Event("scroll")); vi.advanceTimersByTime(100); }); };

  it("Goals scrolled far down -> a dot (new page: top) -> Back lands on the same spot, even if the content is not there yet", () => {
    mount();
    scrollTo_(1800);
    act(() => host.querySelector("#dot").click());
    expect(scrollTo).toHaveBeenLastCalledWith(0, 0);
    scrollTo.mockClear();
    height = 700; // the Goals data has not loaded yet when Back happens
    act(() => nav(-1));
    vi.advanceTimersByTime(300);
    expect(scrollTo).not.toHaveBeenCalled();
    height = 4000; // loaded
    act(() => vi.advanceTimersByTime(100));
    expect(scrollTo).toHaveBeenLastCalledWith(0, 1800);
  });
  it("a replace with only a new ?day= on the same page does not move the page", () => {
    mount();
    act(() => nav("/nutrition?day=2026-12-01"));
    scrollTo_(500); scrollTo.mockClear();
    act(() => nav("/nutrition?day=2026-12-02", { replace: true }));
    expect(scrollTo).not.toHaveBeenCalled();
  });
});

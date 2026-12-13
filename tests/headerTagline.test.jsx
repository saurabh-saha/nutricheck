// F-752: the tagline sits under the wordmark on every page that uses the app header (Home, inner pages, the 404 page), same height, truncating.
import { describe, it, expect, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import headerSrc from "../src/components/Header.jsx?raw";
import layoutSrc from "../src/components/Layout.jsx?raw";
import notFoundSrc from "../src/pages/NotFound.jsx?raw";

vi.mock("firebase/firestore", () => ({ getFirestore: () => ({}), collection: vi.fn(), doc: vi.fn(), getDocs: vi.fn(), setDoc: vi.fn() }));
vi.mock("firebase/auth", async (orig) => ({ ...(await orig()), getAuth: () => ({ currentUser: null }), onAuthStateChanged: vi.fn() }));
vi.mock("../src/components/ProfileMenu", () => ({ default: () => null }));
const { default: Header } = await import("../src/components/Header.jsx");
const html = (path) => renderToStaticMarkup(<MemoryRouter initialEntries={[path]}><Header /></MemoryRouter>);
const TAG = "Food, workouts &amp; habits in one place";

describe("F-752 header tagline", () => {
  it("shows on Home, an inner page and an unknown address (the 404 page), the same markup each time", () => {
    const [home, inner, missing] = ["/", "/hydration", "/calories"].map(html);
    for (const h of [home, inner, missing]) { expect(h).toContain(TAG); expect(h).toContain('data-testid="tagline"'); }
    const tag = (h) => h.match(/<span[^>]*data-testid="tagline"[^>]*>/)[0];
    expect(tag(inner)).toBe(tag(home)); expect(tag(missing)).toBe(tag(home));
  });
  it("one line that truncates (never pushes the avatar out), no per-route condition, the header height does not depend on the page", () => {
    const t = html("/body").match(/<span[^>]*data-testid="tagline"[^>]*>/)[0];
    expect(t).toMatch(/\bblock\b/); expect(t).toContain("truncate"); expect(t).not.toContain("hidden");
    expect(headerSrc).not.toMatch(/pathname === "\/" \? "block"/);
    expect(html("/").match(/<header class="[^"]*"/)[0]).toBe(html("/body").match(/<header class="[^"]*"/)[0]);
    expect(html("/body")).toContain("min-w-0"); // the left group can shrink
  });
  it("every page, the 404 page included, uses the Layout that renders this Header", () => {
    expect(layoutSrc).toContain("<Header />"); expect(notFoundSrc).toContain("<Layout>");
  });
});

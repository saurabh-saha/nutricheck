import { describe, it, expect } from "vitest";
import { installOffer, isIosSafari } from "../src/utils/install.js";

const base = { standalone: false, ios: false, canPrompt: true, visitDays: 2, dismissed: false, where: "home" };
describe("F-409/F-410: when the install offer shows", () => {
  it("not on the first visit day, then yes", () => {
    expect(installOffer({ ...base, visitDays: 1 })).toBe("none");
    expect(installOffer(base)).toBe("prompt");
  });
  it("never again once dismissed (Home), but Settings still has the button", () => {
    expect(installOffer({ ...base, dismissed: true })).toBe("none");
    expect(installOffer({ ...base, dismissed: true, where: "settings", visitDays: 1 })).toBe("prompt");
  });
  it("nothing when already installed", () => {
    expect(installOffer({ ...base, standalone: true })).toBe("none");
    expect(installOffer({ ...base, standalone: true, where: "settings" })).toBe("none");
  });
  it("iPhone Safari gets the Share hint; no browser prompt and not iOS gets nothing", () => {
    expect(installOffer({ ...base, canPrompt: false, ios: true })).toBe("ios");
    expect(installOffer({ ...base, canPrompt: false })).toBe("none");
  });
  it("tells iPhone Safari from iPhone Chrome", () => {
    const safari = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1";
    expect(isIosSafari(safari, 5)).toBe(true);
    expect(isIosSafari(safari.replace("Version/17.0", "CriOS/120") , 5)).toBe(false);
    expect(isIosSafari("Mozilla/5.0 (Linux; Android 14) Chrome/120 Mobile Safari/537.36", 5)).toBe(false);
  });
});

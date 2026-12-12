import { describe, it, expect, beforeEach } from "vitest";
import { decideFirstRun, otherTargets, markOnboarding, readProfile, goalsAreSet, ONBOARDING_DONE_KEY, NO_WELCOME_PATHS } from "../src/utils/firstRun.js";
import { ROUTES } from "../src/routes.js";

const profile = { age: 30, sex: "female", height: 165, weight: 65 };
beforeEach(() => localStorage.clear());

describe("who sees the first-run welcome", () => {
  it("a brand-new visitor (no flag, no profile, signed out) sees it, on any page", () => {
    expect(decideFirstRun({}).show).toBe(true);
  });
  it("a brand-new account with no profile sees it", () => {
    expect(decideFirstRun({ uid: "u1", remote: null }).show).toBe(true);
    expect(decideFirstRun({ uid: "u1", remote: { createdAt: 1 } }).show).toBe(true);
  });
  it("a returning account that already has a profile never sees it, and its profile is copied to the device", () => {
    const d = decideFirstRun({ uid: "u1", remote: { profile }, flag: null, localProfile: null });
    expect(d).toEqual({ show: false, adopt: profile, upload: null, replaced: false });
  });
  it("the account's profile wins over a different one left on the device", () => {
    const d = decideFirstRun({ uid: "u1", remote: { profile }, localProfile: { ...profile, age: 50 } });
    expect(d.adopt).toEqual(profile);
  });
  it("if the account can't be read (offline) it is not shown, so a real profile is never overwritten", () => {
    expect(decideFirstRun({ uid: "u1", remote: undefined }).show).toBe(false);
  });
  it("finished or old-style flag: not shown again", () => {
    expect(decideFirstRun({ flag: "done" }).show).toBe(false);
    expect(decideFirstRun({ flag: "1" }).show).toBe(false);
  });
  it("a profile set up as a guest: not shown, and it goes up to a new account", () => {
    expect(decideFirstRun({ localProfile: profile })).toEqual({ show: false, adopt: null, upload: null });
    expect(decideFirstRun({ localProfile: profile, uid: "u2", remote: null })).toEqual({ show: false, adopt: null, upload: profile });
  });
  it("skipped as a guest: not shown to the guest again, but a new account on the same device gets it once", () => {
    expect(decideFirstRun({ flag: "skipped" }).show).toBe(false);
    expect(decideFirstRun({ flag: "skipped", uid: "u2", remote: null }).show).toBe(true);
  });
  it("skipped while signed in: not shown again to that account", () => {
    expect(decideFirstRun({ flag: "skipped:u2", uid: "u2", remote: null }).show).toBe(false);
  });
});

describe("the flag", () => {
  it("is written as done / skipped / skipped:<uid>", () => {
    markOnboarding("done");
    expect(localStorage.getItem(ONBOARDING_DONE_KEY)).toBe("done");
    markOnboarding("skipped");
    expect(localStorage.getItem(ONBOARDING_DONE_KEY)).toBe("skipped");
    markOnboarding("skipped", "u9");
    expect(localStorage.getItem(ONBOARDING_DONE_KEY)).toBe("skipped:u9");
  });
  it("after logout clears the device, the next visitor is treated as brand new", () => {
    markOnboarding("done");
    localStorage.setItem("userProfile", JSON.stringify(profile));
    localStorage.clear(); // what wipeDeviceData does to these keys
    expect(decideFirstRun({ flag: localStorage.getItem(ONBOARDING_DONE_KEY), localProfile: readProfile() }).show).toBe(true);
  });
  it("readProfile copes with junk", () => {
    localStorage.setItem("userProfile", "{oops");
    expect(readProfile()).toBeNull();
  });
});

describe("goals set?", () => {
  it("needs an age and weight; a skipped welcome leaves no profile, so Home keeps nudging", () => {
    expect(goalsAreSet(null)).toBe(false);
    expect(goalsAreSet({})).toBe(false);
    expect(goalsAreSet(profile)).toBe(true);
  });
});

describe("the last step: other targets", () => {
  it("water follows the weight (35 ml/kg, in 250 ml steps), mind starts at 10 min", () => {
    expect(otherTargets(65)).toEqual({ waterMl: 2250, glasses: 9, mindMin: 10 });
  });
  it("falls back to the default water goal for a missing weight", () => {
    expect(otherTargets("").waterMl).toBe(2000);
  });
});

describe("pages that never show it", () => {
  it("uses the route helpers", () => {
    expect(NO_WELCOME_PATHS).toEqual([ROUTES.terms, ROUTES.admin, ROUTES.adminVideos]);
    expect(NO_WELCOME_PATHS).not.toContain(ROUTES.home);
    expect(NO_WELCOME_PATHS).not.toContain(ROUTES.health);
  });
});

describe("F-302: the account's goals win, and the person is told", () => {
  const acct = { profile: { age: 35, weight: 80 } };
  it("flags replaced when the device had different goals", () => {
    const d = decideFirstRun({ localProfile: { age: 34, weight: 70 }, uid: "u", remote: acct });
    expect(d).toMatchObject({ adopt: acct.profile, replaced: true });
  });
  it("no notice when the device had none or the same", () => {
    expect(decideFirstRun({ localProfile: null, uid: "u", remote: acct }).replaced).toBe(false);
    expect(decideFirstRun({ localProfile: acct.profile, uid: "u", remote: acct }).replaced).toBe(false);
  });
});

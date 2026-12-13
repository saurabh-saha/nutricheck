import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";

const toml = readFileSync("netlify.toml", "utf8");
describe("F-429: security headers in netlify.toml", () => {
  it("sets the four headers", () => {
    expect(toml).toMatch(/X-Content-Type-Options = "nosniff"/);
    expect(toml).toMatch(/X-Frame-Options = "DENY"/);
    expect(toml).toMatch(/Referrer-Policy = "strict-origin-when-cross-origin"/);
    expect(toml).toMatch(/Permissions-Policy = "camera=\(\), microphone=\(\), geolocation=\(\)"/);
  });
  it("the Content-Security-Policy is report only, never enforcing", () => {
    expect(toml).toMatch(/Content-Security-Policy-Report-Only = /);
    expect(toml).not.toMatch(/^\s*Content-Security-Policy = /m);
  });
});

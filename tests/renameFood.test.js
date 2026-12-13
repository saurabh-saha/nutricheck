import { describe, it, expect } from "vitest";
import * as scale from "../src/utils/entryScale.js";

describe("F-702: no rename path left in entryScale", () => {
  it("the rename helpers are gone (the food name is read-only, rename removed by CTO decision after S01)", () => {
    expect(scale.isRenamed).toBeUndefined();
    expect(scale.renameQuery).toBeUndefined();
    expect(scale.renamedEntry).toBeUndefined();
  });
  it("applyEdit still merges extras onto the entry", () => {
    const e = scale.applyEdit({ id: "a", dish: "old", per100g: { calories: 1 } }, { dish: "new", extras: { per100g: null } });
    expect(e).toEqual({ id: "a", dish: "new", per100g: null });
  });
});

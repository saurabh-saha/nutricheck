import { describe, it, expect } from "vitest";
import { foodIcon } from "../src/utils/foodIcon.js";

describe("foodIcon", () => {
  it("picks by name", () => {
    expect(foodIcon("1 piece of Masala omelette")).toBe("🍳");
    expect(foodIcon("Chicken biryani")).toBe("🍗"); // the protein named first wins over the rice
    expect(foodIcon("Paneer butter masala")).toBe("🧀");
    expect(foodIcon("2 roti")).toBe("🫓");
    expect(foodIcon("Masala chai")).toBe("☕");
  });
  it("falls back to the biggest macro, then to a plate", () => {
    expect(foodIcon("Mystery bowl", { protein: 30, carbs: 5, fat: 3 })).toBe("🍗");
    expect(foodIcon("Mystery bowl", { protein: 2, carbs: 60, fat: 3 })).toBe("🍚");
    expect(foodIcon("Mystery bowl", { protein: 2, carbs: 5, fat: 20 })).toBe("🥑");
    expect(foodIcon("Mystery bowl")).toBe("🍽️");
    expect(foodIcon(undefined, null)).toBe("🍽️");
  });
});

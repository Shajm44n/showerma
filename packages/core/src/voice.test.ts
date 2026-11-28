import { describe, expect, it } from "vitest";
import { parseSpokenMeal } from "./voice";

describe("parseSpokenMeal", () => {
  it("finds the meal and price in English", () => {
    expect(parseSpokenMeal("Two puttu and kadala curry for breakfast, 60 rupees")).toEqual({
      text: "Two puttu and kadala curry for breakfast, 60 rupees",
      slot: "breakfast",
      cost: 60,
      when: null,
    });
    expect(parseSpokenMeal("fish curry meals at lunch rs 120").cost).toBe(120);
    expect(parseSpokenMeal("₹ 85 chicken biryani dinner")).toMatchObject({ slot: "dinner", cost: 85 });
  });

  it("understands Malayalam", () => {
    expect(parseSpokenMeal("ഉച്ചയ്ക്ക് ചോറും മീൻ കറിയും 90 രൂപ")).toMatchObject({ slot: "lunch", cost: 90 });
    expect(parseSpokenMeal("രാത്രി രണ്ട് ചപ്പാത്തി").slot).toBe("dinner");
  });

  it("leaves unknowns empty", () => {
    expect(parseSpokenMeal("  two idli   and sambar ")).toEqual({ text: "two idli and sambar", slot: null, cost: null, when: null });
  });

  it("hears yesterday and last night", () => {
    expect(parseSpokenMeal("last night I had two chapati")).toMatchObject({ slot: "dinner", when: "yesterday" });
    expect(parseSpokenMeal("ഇന്നലെ ഉച്ചയ്ക്ക് ബിരിയാണി")).toMatchObject({ slot: "lunch", when: "yesterday" });
  });
});

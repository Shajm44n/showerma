import { describe, expect, it } from "vitest";
import { parsePortionCorrection, scaleItems } from "./portions";

const item = { name: "Chicken biryani", portion: "1 plate", calories: 900, proteinG: 35, carbsG: 110, fatG: 32, fiberG: 3 };

describe("portions", () => {
  it("scales a meal", () => {
    expect(scaleItems([item], 0.5)[0]).toMatchObject({ portion: "half of 1 plate", calories: 450, proteinG: 17.5, carbsG: 55, fatG: 16 });
    expect(scaleItems([item], 2)[0]!.calories).toBe(1800);
    expect(scaleItems([item], 1)).toEqual([item]);
  });

  it("understands portion corrections", () => {
    expect(parsePortionCorrection("I had only half portion")).toBe(0.5);
    expect(parsePortionCorrection("shared it with 2 friends")).toBeCloseTo(1 / 3);
    expect(parsePortionCorrection("split between 4 of us")).toBe(0.25);
    expect(parsePortionCorrection("ate double")).toBe(2);
    expect(parsePortionCorrection("പകുതി മാത്രം കഴിച്ചു")).toBe(0.5);
    expect(parsePortionCorrection("it was 3 puttu, no ghee")).toBeNull();
  });
});

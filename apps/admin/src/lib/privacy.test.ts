import { describe, expect, it } from "vitest";
import { featureName, pseudonym, redact } from "./privacy";

describe("privacy helpers", () => {
  it("removes emails and phone numbers but keeps food numbers", () => {
    expect(redact("mail me at a.b+c@gmail.com or call +91 98470 12345")).toBe("mail me at [email] or call [phone]");
    expect(redact("2 puttu, 1860 kcal, ₹120")).toBe("2 puttu, 1860 kcal, ₹120");
  });
  it("shows people as short IDs", () => {
    expect(pseudonym("cm3abcdefghijklmn123456")).toBe("u-123456");
  });
  it("names features", () => {
    expect(featureName("POST /api/meals/estimate")).toBe("Meal estimate (AI)");
    expect(featureName("PATCH /api/meals/:id")).toBe("Edit a meal");
    expect(featureName("GET /api/new-thing")).toBe("GET /api/new-thing");
  });
});

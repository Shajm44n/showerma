import { describe, expect, it } from "vitest";
import { addDaysTo, dayIn, defaultLogDay, eatenAtFor, zonedTime } from "./dates";

const IST = "Asia/Kolkata";
// 00:30 IST on 29 Nov 2026 = 19:00 UTC on 28 Nov
const halfPastMidnight = new Date("2026-11-28T19:00:00Z");

describe("logging by date", () => {
  it("knows the local day", () => {
    expect(dayIn(halfPastMidnight, IST)).toBe("2026-11-29");
    expect(dayIn(halfPastMidnight, "UTC")).toBe("2026-11-28");
    expect(addDaysTo("2026-03-01", -1)).toBe("2026-02-28");
  });

  it("puts dinner logged after midnight on yesterday", () => {
    expect(defaultLogDay("dinner", halfPastMidnight, IST)).toBe("2026-11-28");
    expect(defaultLogDay("snack", halfPastMidnight, IST)).toBe("2026-11-28");
    expect(defaultLogDay("breakfast", halfPastMidnight, IST)).toBe("2026-11-29");
    const evening = new Date("2026-11-29T15:00:00Z"); // 20:30 IST
    expect(defaultLogDay("dinner", evening, IST)).toBe("2026-11-29");
  });

  it("uses a typical meal time for past days, in the user's zone", () => {
    expect(eatenAtFor("2026-11-28", "dinner", halfPastMidnight, IST).toISOString()).toBe("2026-11-28T15:00:00.000Z");
    expect(eatenAtFor("2026-11-29", "dinner", halfPastMidnight, IST)).toBe(halfPastMidnight);
    expect(zonedTime("2026-07-01", 8, 30, "Europe/London").toISOString()).toBe("2026-07-01T07:30:00.000Z");
  });
});

import { describe, expect, it } from "vitest";
import { parseClock, parseDuration, parseTimeEntry } from "~/raceTimes";

describe("parseClock", () => {
  it("reads hours, minutes and seconds from the end", () => {
    expect(parseClock("4:12:08", false)).toEqual({
      seconds: 15128,
      hundredths: null,
    });
    expect(parseClock("12:08", false)).toEqual({
      seconds: 728,
      hundredths: null,
    });
    expect(parseClock(" 48 ", false)).toEqual({
      seconds: 48,
      hundredths: null,
    });
  });

  it("reads hundredths only for time trials", () => {
    expect(parseClock("28:14.36", true)).toEqual({
      seconds: 1694,
      hundredths: 36,
    });
    expect(parseClock("28:14,5", true)).toEqual({
      seconds: 1694,
      hundredths: 50,
    });
    expect(parseClock("28:14.36", false)).toBe(
      "Hundredths are only for individual time trials.",
    );
  });

  it("refuses what is not a time", () => {
    expect(parseClock("4:61:00", false)).toBe(
      "Minutes and seconds go up to 59.",
    );
    expect(parseClock("4h12", false)).toBe("Type a time such as 4:12:08.");
    expect(parseClock("1:2:3:4", false)).toBe("Type a time such as 4:12:08.");
  });
});

describe("parseTimeEntry", () => {
  it("tells times, gaps and same times apart", () => {
    expect(parseTimeEntry("", false)).toEqual({ kind: "empty" });
    expect(parseTimeEntry("4:12:08", false)).toEqual({
      kind: "time",
      time: { seconds: 15128, hundredths: null },
    });
    expect(parseTimeEntry("+33", false)).toEqual({ kind: "gap", seconds: 33 });
    expect(parseTimeEntry("+1:05", false)).toEqual({
      kind: "gap",
      seconds: 65,
    });
    expect(parseTimeEntry("=", false)).toEqual({ kind: "same", time: null });
    expect(parseTimeEntry("= 4:12:09", false)).toEqual({
      kind: "same",
      time: { seconds: 15129, hundredths: null },
    });
  });

  it("explains a wrong entry", () => {
    expect(parseTimeEntry("+x", false)).toEqual({
      kind: "invalid",
      message: "Type a gap such as +33 or +1:05.",
    });
    expect(parseTimeEntry("=abc", false)).toMatchObject({ kind: "invalid" });
  });
});

describe("parseDuration", () => {
  it("reads seconds or minutes", () => {
    expect(parseDuration("20")).toBe(20);
    expect(parseDuration("1:00")).toBe(60);
    expect(parseDuration("soon")).toBeNull();
  });
});

import { describe, expect, it } from "vitest";
import { describeValues, fieldLabel, formatValue } from "~/changeLog";

describe("describeValues", () => {
  it("shows only the fields that changed", () => {
    expect(
      describeValues(
        { distance_km: "120.5", start_city: "Bern" },
        { distance_km: "121.0", start_city: "Bern" },
      ),
    ).toEqual([{ label: "Distance in km", old: "120.5", new: "121.0" }]);
  });

  it("has one side only for a new item", () => {
    expect(describeValues(null, { name: "Valmora", code: "VAL" })).toEqual([
      { label: "Name", old: null, new: "Valmora" },
      { label: "Code", old: null, new: "VAL" },
    ]);
  });

  it("has no rows when neither side has a value", () => {
    expect(describeValues(null, null)).toEqual([]);
  });

  it("keeps a plain value in one row", () => {
    expect(describeValues(3, 4)).toEqual([
      { label: "Value", old: "3", new: "4" },
    ]);
  });

  it("keeps the team names of a start list as they are", () => {
    expect(
      describeValues(null, { "Alpenglow Cycling": { "1": "Aidan Foxworth" } }),
    ).toEqual([
      { label: "Alpenglow Cycling", old: null, new: "1: Aidan Foxworth" },
    ]);
  });
});

describe("formatValue", () => {
  it("joins lists of numbers", () => {
    expect(formatValue([10, 6, 4])).toBe("10, 6, 4");
    expect(formatValue([])).toBe("None");
  });

  it("writes days and yes or no in words", () => {
    expect(formatValue("2027-06-01")).toBe("1 June 2027");
    expect(formatValue(true)).toBe("Yes");
  });

  it("lists nested items with their fields", () => {
    expect(formatValue([{ kind: "climb", name: "Brünig" }])).toBe(
      "Kind: climb, Name: Brünig",
    );
  });
});

describe("fieldLabel", () => {
  it("names known fields as the forms do", () => {
    expect(fieldLabel("start_date")).toBe("First day");
  });

  it("turns other field names into words", () => {
    expect(fieldLabel("time_trial")).toBe("Time trial");
  });
});

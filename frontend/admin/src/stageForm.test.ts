import { describe, expect, it } from "vitest";
import type { ScoringDefaults } from "~shared/apiTypes";
import {
  draftFromStage,
  newLocation,
  parseList,
  stageToSave,
  toLocalTime,
  toMoment,
} from "~/stageForm";

const defaults: ScoringDefaults = {
  finishPoints: { flat: [50, 30, 20], hilly: [30, 25] },
  finishBonuses: [10, 6, 4],
  sprintPoints: [20, 17, 15],
  sprintBonuses: [3, 2, 1],
  climbPoints: { "3": [2, 1], HC: [20, 15] },
};

describe("parseList", () => {
  it("reads numbers separated by commas or spaces", () => {
    expect(parseList("25, 20 16;12")).toEqual([25, 20, 16, 12]);
    expect(parseList("  ")).toEqual([]);
  });

  it("explains what to type", () => {
    expect(parseList("25, twenty")).toBe(
      "Type whole numbers separated by commas, such as 25, 20, 16.",
    );
    expect(parseList("2.5")).toBeTypeOf("string");
  });
});

describe("start times", () => {
  it("round-trips a time of day in the browser's time zone", () => {
    const moment = toMoment("2027-12-15", "9:05");
    expect(moment).not.toBeNull();
    expect(toLocalTime(moment ?? "")).toBe("09:05");
  });

  it("rejects what is not a time", () => {
    expect(toMoment("2027-12-15", "noon")).toBeNull();
    expect(toMoment("", "10:00")).toBeNull();
  });
});

describe("stageToSave", () => {
  const filled = {
    ...draftFromStage(null, defaults, "2027-12-15"),
    startCity: "Konstanz",
    startCountry: "ger",
    finishCity: "Zürich",
    finishCountry: "SUI",
    distanceKm: "148,6",
  };

  it("fills a new stage with the usual points", () => {
    expect(filled.finishPoints).toBe("50, 30, 20");
    expect(newLocation("climb", 0, defaults)).toMatchObject({
      climbCategory: "3",
      points: "2, 1",
      bonuses: "",
    });
  });

  it("builds the request", () => {
    const result = stageToSave({
      ...filled,
      locations: [
        {
          ...newLocation("sprint", 0, defaults),
          name: "Frauenfeld",
          km: "48.2",
        },
      ],
    });
    if (!("body" in result)) {
      throw new Error("expected a body");
    }
    expect(result.body).toMatchObject({
      startCountry: "GER",
      distanceKm: "148.6",
      finishPoints: [50, 30, 20],
      locations: [
        {
          kind: "sprint",
          name: "Frauenfeld",
          km: "48.2",
          points: [20, 17, 15],
          bonuses: [3, 2, 1],
        },
      ],
    });
  });

  it("puts each problem at its field", () => {
    const result = stageToSave({
      ...filled,
      finishCountry: "Switzerland",
      locations: [
        { ...newLocation("climb", 0, defaults), climbCategory: "", km: "far" },
      ],
    });
    if (!("problems" in result)) {
      throw new Error("expected problems");
    }
    expect([...result.problems.keys()].sort()).toEqual([
      "finishCountry",
      "locations.0.climbCategory",
      "locations.0.km",
      "locations.0.name",
    ]);
  });
});

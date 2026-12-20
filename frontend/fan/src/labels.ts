import type {
  ClassificationKind,
  ClimbCategory,
  Outcome,
  PenaltyType,
  StageType,
} from "~shared/apiTypes";

export const classificationNames: Record<ClassificationKind, string> = {
  general: "General",
  points: "Points",
  mountains: "Mountains",
  youth: "Youth",
};

/** For viewers who are new to cycling. */
export const classificationExplanations: Record<ClassificationKind, string> = {
  general:
    "The lowest total time leads. Time bonuses are taken off, and time penalties are added.",
  points: "Points for the first riders at finishes and intermediate sprints.",
  mountains: "Points for the first riders at the top of categorised climbs.",
  youth: "The general classification of young riders only.",
};

export const stageTypeNames: Record<StageType, string> = {
  flat: "Flat",
  hilly: "Hilly",
  mountain: "Mountain",
  "individual time trial": "Individual time trial",
};

export const outcomeNames: Record<Outcome, string> = {
  finished: "Finished",
  "did not start": "Did not start",
  abandoned: "Abandoned",
  "outside time limit": "Outside the time limit",
  disqualified: "Disqualified",
};

/** Describes a penalty, such as "20 seconds" or "10 points". */
export function describePenalty(type: PenaltyType, amount: number): string {
  const value = String(amount);
  switch (type) {
    case "time":
      return `${value} seconds`;
    case "points":
      return `${value} points`;
    case "mountains":
      return `${value} mountains points`;
  }
}

/** "Category 2 climb". The hardest climbs are beyond the numbered categories. */
export function describeClimb(category: ClimbCategory): string {
  return category === "HC"
    ? "Hors catégorie climb"
    : `Category ${category} climb`;
}

/** "1st", "2nd", "11th" */
export function formatRank(rank: number): string {
  const lastTwo = rank % 100;
  const suffix =
    lastTwo > 10 && lastTwo < 14
      ? "th"
      : (["th", "st", "nd", "rd"][rank % 10] ?? "th");
  return `${String(rank)}${suffix}`;
}

/** "148.6 km" */
export function formatDistance(km: number): string {
  return `${km.toFixed(1)} km`;
}

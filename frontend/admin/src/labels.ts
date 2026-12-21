import type {
  Outcome,
  PenaltyType,
  RaceFormat,
  ResultStatus,
  Role,
} from "~shared/apiTypes";

export const roleNames: Record<Role, string> = {
  organiser: "Organiser",
  commissaire: "Commissaire",
};

export const formatNames: Record<RaceFormat, string> = {
  "stage race": "Stage race",
  classic: "Classic",
};

/** How a rider left the race, in the words a commissaire chooses from. */
export const leavingNames: Record<Exclude<Outcome, "finished">, string> = {
  "did not start": "Did not start",
  abandoned: "Abandoned",
  "outside time limit": "Outside the time limit",
  disqualified: "Disqualified",
};

export const penaltyNames: Record<PenaltyType, string> = {
  time: "Time",
  points: "Points",
  mountains: "Mountains points",
};

export const resultStatusNames: Record<ResultStatus, string> = {
  provisional: "Provisional",
  official: "Official",
  "official, corrected": "Official, corrected",
};

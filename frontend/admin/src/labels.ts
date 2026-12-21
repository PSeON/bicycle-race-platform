import type { RaceFormat, Role } from "~shared/apiTypes";

export const roleNames: Record<Role, string> = {
  organiser: "Organiser",
  commissaire: "Commissaire",
};

export const formatNames: Record<RaceFormat, string> = {
  "stage race": "Stage race",
  classic: "Classic",
};

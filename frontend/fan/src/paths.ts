import type { ClassificationKind } from "~shared/apiTypes";

/** The address of every page, in one place. They are permanent (SEO-1). */
export const paths = {
  races: () => "/",
  race: (race: string) => `/races/${race}`,
  stage: (race: string, stage: number) =>
    `/races/${race}/stages/${String(stage)}`,
  standings: (race: string, stage: number, kind: ClassificationKind) =>
    `/races/${race}/stages/${String(stage)}/standings/${kind}`,
  rider: (race: string, rider: string) => `/races/${race}/riders/${rider}`,
  team: (race: string, team: string) => `/races/${race}/teams/${team}`,
};

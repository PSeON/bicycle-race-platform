import type { RaceOutput } from "~shared/apiTypes";

export type StartListRider = {
  readonly startNumber: number;
  readonly name: string;
  readonly team: string;
};

/** Who may appear in a stage's results: everyone on the start list, and who is still racing. */
export type StageRiders = {
  readonly byNumber: ReadonlyMap<number, StartListRider>;
  /** The riders still in the race before the stage. */
  readonly inRace: ReadonlySet<number>;
};

export function buildStageRiders(
  race: RaceOutput,
  ridersInRace: readonly number[],
): StageRiders {
  const byNumber = new Map<number, StartListRider>();
  for (const team of race.teams) {
    for (const rider of team.riders) {
      byNumber.set(rider.startNumber, {
        startNumber: rider.startNumber,
        name: rider.name,
        team: team.name,
      });
    }
  }
  return { byNumber, inRace: new Set(ridersInRace) };
}

export type NumberCheck =
  | { readonly kind: "empty" }
  | { readonly kind: "problem"; readonly message: string }
  | { readonly kind: "rider"; readonly rider: StartListRider };

/** Checks a typed start number against the start list and who is still racing (INT-3). */
export function checkStartNumber(
  text: string,
  riders: StageRiders,
): NumberCheck {
  const trimmed = text.trim();
  if (trimmed === "") {
    return { kind: "empty" };
  }
  if (!/^\d{1,4}$/.test(trimmed)) {
    return { kind: "problem", message: "Type the start number in digits." };
  }
  const startNumber = Number(trimmed);
  const rider = riders.byNumber.get(startNumber);
  if (rider === undefined) {
    return {
      kind: "problem",
      message: `No. ${String(startNumber)} is not on the start list.`,
    };
  }
  if (!riders.inRace.has(startNumber)) {
    return {
      kind: "problem",
      message: `No. ${String(startNumber)}, ${rider.name}, left the race before this stage.`,
    };
  }
  return { kind: "rider", rider };
}

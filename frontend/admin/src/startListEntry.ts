import type {
  RaceOutput,
  RiderListItem,
  StartListInput,
  TeamListItem,
} from "~shared/apiTypes";
import { readErrorPath } from "~/entryRows";

export type EntryDraft = {
  readonly key: number;
  /** The id of the chosen rider, or "" before one is chosen. */
  readonly riderId: string;
  readonly startNumber: string;
};

export type TeamDraft = {
  readonly key: number;
  readonly teamId: number;
  readonly riders: readonly EntryDraft[];
};

export type StartListDraft = {
  readonly teams: readonly TeamDraft[];
  readonly nextKey: number;
  /** Messages of the server by the key of a team or entry and a field, until it changes. */
  readonly serverErrors: ReadonlyMap<string, string>;
};

export type StartListAction =
  | { readonly type: "addTeam"; readonly teamId: number }
  | { readonly type: "removeTeam"; readonly key: number }
  | { readonly type: "addRider"; readonly teamKey: number }
  | {
      readonly type: "changeRider";
      readonly key: number;
      readonly change: Partial<Omit<EntryDraft, "key">>;
    }
  | { readonly type: "removeRider"; readonly key: number }
  | {
      readonly type: "showServerErrors";
      readonly errors: ReadonlyMap<string, string>;
    }
  | { readonly type: "reset"; readonly draft: StartListDraft };

export function draftFromRace(race: RaceOutput): StartListDraft {
  let nextKey = 0;
  const teams = race.teams.map((team) => ({
    key: nextKey++,
    teamId: team.teamId,
    riders: team.riders.map((rider) => ({
      key: nextKey++,
      riderId: String(rider.riderId),
      startNumber: String(rider.startNumber),
    })),
  }));
  return { teams, nextKey, serverErrors: new Map() };
}

/** The usual numbering: 1 to 8 for the first team, 11 to 18 for the second, and so on. */
export function suggestStartNumber(
  draft: StartListDraft,
  teamKey: number,
): string {
  const index = draft.teams.findIndex((team) => team.key === teamKey);
  const team = draft.teams[index];
  if (team === undefined) {
    return "";
  }
  const used = new Set(
    draft.teams.flatMap((other) =>
      other.riders.map((rider) => rider.startNumber),
    ),
  );
  for (let number = index * 10 + 1; number < index * 10 + 10; number++) {
    if (!used.has(String(number))) {
      return String(number);
    }
  }
  return "";
}

export function startListReducer(
  draft: StartListDraft,
  action: StartListAction,
): StartListDraft {
  const mapRiders = (
    change: (riders: readonly EntryDraft[]) => readonly EntryDraft[],
  ) =>
    draft.teams.map((team) => {
      const riders = change(team.riders);
      return riders === team.riders ? team : { ...team, riders };
    });
  switch (action.type) {
    case "addTeam":
      return {
        ...draft,
        teams: [
          ...draft.teams,
          { key: draft.nextKey, teamId: action.teamId, riders: [] },
        ],
        nextKey: draft.nextKey + 1,
      };
    case "removeTeam":
      return {
        ...draft,
        teams: draft.teams.filter((team) => team.key !== action.key),
      };
    case "addRider":
      return {
        ...draft,
        teams: draft.teams.map((team) =>
          team.key === action.teamKey
            ? {
                ...team,
                riders: [
                  ...team.riders,
                  {
                    key: draft.nextKey,
                    riderId: "",
                    startNumber: suggestStartNumber(draft, team.key),
                  },
                ],
              }
            : team,
        ),
        nextKey: draft.nextKey + 1,
      };
    case "changeRider": {
      const serverErrors = new Map(draft.serverErrors);
      for (const field of Object.keys(action.change)) {
        serverErrors.delete(`${String(action.key)}.${field}`);
      }
      return {
        ...draft,
        serverErrors,
        teams: mapRiders((riders) =>
          riders.some((rider) => rider.key === action.key)
            ? riders.map((rider) =>
                rider.key === action.key
                  ? { ...rider, ...action.change }
                  : rider,
              )
            : riders,
        ),
      };
    }
    case "removeRider":
      return {
        ...draft,
        teams: mapRiders((riders) =>
          riders.some((rider) => rider.key === action.key)
            ? riders.filter((rider) => rider.key !== action.key)
            : riders,
        ),
      };
    case "showServerErrors":
      return { ...draft, serverErrors: action.errors };
    case "reset":
      return action.draft;
    default: {
      const unknown: never = action;
      throw new Error(`Unknown action ${JSON.stringify(unknown)}`);
    }
  }
}

export type DescribedEntry = {
  readonly entry: EntryDraft;
  readonly numberProblem: string | null;
  readonly riderProblem: string | null;
};

export type DescribedTeam = {
  readonly team: TeamDraft;
  readonly details: TeamListItem | null;
  readonly entries: readonly DescribedEntry[];
  readonly problem: string | null;
};

/** Finds numbers and riders used twice, as the server would, and shows them at once. */
export function describeStartList(
  draft: StartListDraft,
  teams: ReadonlyMap<number, TeamListItem>,
  riders: ReadonlyMap<number, RiderListItem>,
): { readonly teams: readonly DescribedTeam[]; readonly hasProblems: boolean } {
  const numbers = new Map<string, string>();
  const chosen = new Map<string, string>();
  const described = draft.teams.map((team): DescribedTeam => {
    const details = teams.get(team.teamId) ?? null;
    const teamName = details?.name ?? "another team";
    const entries = team.riders.map((entry): DescribedEntry => {
      const server = (field: string) =>
        draft.serverErrors.get(`${String(entry.key)}.${field}`) ?? null;
      let numberProblem: string | null = null;
      const number = entry.startNumber.trim();
      if (!/^\d{1,4}$/.test(number) || Number(number) === 0) {
        numberProblem = "Type the start number in digits.";
      } else {
        const holder = numbers.get(String(Number(number)));
        if (holder === undefined) {
          numbers.set(String(Number(number)), riderName(entry, riders));
        } else {
          numberProblem = `No. ${number} is already given to ${holder}.`;
        }
      }
      let riderProblem: string | null = null;
      if (entry.riderId === "") {
        riderProblem = "Choose the rider.";
      } else {
        const other = chosen.get(entry.riderId);
        if (other === undefined) {
          chosen.set(entry.riderId, teamName);
        } else {
          riderProblem = `This rider is already in ${other}.`;
        }
      }
      return {
        entry,
        numberProblem: numberProblem ?? server("startNumber"),
        riderProblem: riderProblem ?? server("riderId"),
      };
    });
    return {
      team,
      details,
      entries,
      problem: draft.serverErrors.get(`${String(team.key)}.teamId`) ?? null,
    };
  });
  const hasProblems = described.some(
    (team) =>
      team.problem !== null ||
      team.entries.some(
        (entry) => entry.numberProblem !== null || entry.riderProblem !== null,
      ),
  );
  return { teams: described, hasProblems };
}

function riderName(
  entry: EntryDraft,
  riders: ReadonlyMap<number, RiderListItem>,
): string {
  return riders.get(Number(entry.riderId))?.name ?? "another rider";
}

export function startListToSave(draft: StartListDraft): StartListInput {
  return {
    teams: draft.teams.map((team) => ({
      teamId: team.teamId,
      riders: team.riders.map((entry) => ({
        riderId: Number(entry.riderId),
        startNumber: Number(entry.startNumber.trim()),
      })),
    })),
  };
}

/** Puts the server's messages next to the team or rider they are about. */
export function placeStartListErrors(
  fields: Readonly<Record<string, string>>,
  draft: StartListDraft,
): { readonly placed: Map<string, string>; readonly unplaced: string[] } {
  const placed = new Map<string, string>();
  const unplaced: string[] = [];
  for (const [path, message] of Object.entries(fields)) {
    const teamPlace = readErrorPath(path, "teams");
    const team = teamPlace === null ? undefined : draft.teams[teamPlace.index];
    if (team === undefined || teamPlace === null) {
      unplaced.push(message);
      continue;
    }
    const riderPlace = readErrorPath(teamPlace.field, "riders");
    const entry =
      riderPlace === null ? undefined : team.riders[riderPlace.index];
    if (entry !== undefined && riderPlace !== null) {
      placed.set(
        `${String(entry.key)}.${riderPlace.field || "riderId"}`,
        message,
      );
    } else if (teamPlace.field === "teamId") {
      placed.set(`${String(team.key)}.teamId`, message);
    } else {
      unplaced.push(message);
    }
  }
  return { placed, unplaced };
}

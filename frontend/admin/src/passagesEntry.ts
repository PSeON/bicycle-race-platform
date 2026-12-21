import {
  keepOneEmptyRow,
  moveRow,
  readErrorPath,
  removeRow,
  updateRow,
  type Rows,
} from "~/entryRows";
import {
  checkStartNumber,
  type StageRiders,
  type StartListRider,
} from "~/startList";

export type PlaceRow = { readonly id: number; readonly number: string };

/** The riders at one sprint or climb, in the order they passed. */
export type PassagesDraft = Rows<PlaceRow> & {
  readonly serverErrors: ReadonlyMap<number, string>;
};

export type PassagesAction =
  | { readonly type: "setNumber"; readonly id: number; readonly text: string }
  | { readonly type: "remove"; readonly id: number }
  | { readonly type: "move"; readonly id: number; readonly step: -1 | 1 }
  | {
      readonly type: "showServerErrors";
      readonly errors: ReadonlyMap<number, string>;
    }
  | { readonly type: "reset"; readonly draft: PassagesDraft };

const isEmpty = (row: PlaceRow) => row.number.trim() === "";
const makeEmpty = (id: number): PlaceRow => ({ id, number: "" });

export function passagesReducer(
  draft: PassagesDraft,
  action: PassagesAction,
): PassagesDraft {
  switch (action.type) {
    case "setNumber": {
      const serverErrors = new Map(draft.serverErrors);
      serverErrors.delete(action.id);
      return {
        ...keepOneEmptyRow(
          {
            rows: updateRow(draft.rows, action.id, { number: action.text }),
            nextId: draft.nextId,
          },
          isEmpty,
          makeEmpty,
        ),
        serverErrors,
      };
    }
    case "remove":
      return {
        ...draft,
        ...keepOneEmptyRow(
          { rows: removeRow(draft.rows, action.id), nextId: draft.nextId },
          isEmpty,
          makeEmpty,
        ),
      };
    case "move":
      return { ...draft, rows: moveRow(draft.rows, action.id, action.step) };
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

export function draftFromPassages(
  startNumbers: readonly number[],
): PassagesDraft {
  const rows = startNumbers.map((startNumber, id) => ({
    id,
    number: String(startNumber),
  }));
  return {
    ...keepOneEmptyRow({ rows, nextId: rows.length }, isEmpty, makeEmpty),
    serverErrors: new Map(),
  };
}

export type DescribedPlace = {
  readonly row: PlaceRow;
  readonly place: number;
  readonly rider: StartListRider | null;
  readonly problem: string | null;
};

export function describePassages(
  draft: PassagesDraft,
  riders: StageRiders,
): { readonly rows: readonly DescribedPlace[]; readonly hasProblems: boolean } {
  const seen = new Map<number, number>();
  const rows = draft.rows.map((row, index): DescribedPlace => {
    const place = index + 1;
    const isLast = index === draft.rows.length - 1;
    const check = checkStartNumber(row.number, riders);
    let problem: string | null = draft.serverErrors.get(row.id) ?? null;
    let rider: StartListRider | null = null;
    if (check.kind === "problem") {
      problem = check.message;
    } else if (check.kind === "rider") {
      const earlier = seen.get(check.rider.startNumber);
      if (earlier === undefined) {
        seen.set(check.rider.startNumber, place);
        rider = check.rider;
      } else {
        problem = `No. ${String(check.rider.startNumber)} is already in place ${String(earlier)}.`;
      }
    } else if (!isLast) {
      // Places have no gaps.
      problem = "Type the start number of this place, or remove the row.";
    }
    return { row, place, rider, problem };
  });
  return { rows, hasProblems: rows.some((row) => row.problem !== null) };
}

/** The order to send, with the row of each place, or null while something must be fixed. */
export function passagesToSave(
  described: ReturnType<typeof describePassages>,
): {
  readonly startNumbers: number[];
  readonly rowIds: number[];
} | null {
  if (described.hasProblems) {
    return null;
  }
  const placed = described.rows.filter((row) => row.rider !== null);
  return {
    startNumbers: placed.map((row) => row.rider?.startNumber ?? 0),
    rowIds: placed.map((row) => row.row.id),
  };
}

export function placePassageErrors(
  fields: Readonly<Record<string, string>>,
  rowIds: readonly number[],
): { readonly placed: Map<number, string>; readonly unplaced: string[] } {
  const placed = new Map<number, string>();
  const unplaced: string[] = [];
  for (const [path, message] of Object.entries(fields)) {
    const location = readErrorPath(path, "startNumbers");
    const id = location === null ? undefined : rowIds[location.index];
    if (id === undefined) {
      unplaced.push(message);
    } else {
      placed.set(id, message);
    }
  }
  return { placed, unplaced };
}

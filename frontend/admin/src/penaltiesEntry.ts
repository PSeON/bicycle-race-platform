import type { PenaltyMessage } from "~shared/apiTypes";
import {
  keepOneEmptyRow,
  readErrorPath,
  removeRow,
  updateRow,
  type Rows,
} from "~/entryRows";
import { formatTime } from "~shared/formatting/raceTime";
import { parseDuration } from "~/raceTimes";
import {
  checkStartNumber,
  type StageRiders,
  type StartListRider,
} from "~/startList";

export type PenaltyType = PenaltyMessage["type"];

export type PenaltyRow = {
  readonly id: number;
  readonly number: string;
  readonly type: PenaltyType;
  /** Seconds as "20" or "1:00" for time, a whole number for points. */
  readonly amount: string;
  readonly reason: string;
};

export type PenaltiesDraft = Rows<PenaltyRow> & {
  readonly serverErrors: ReadonlyMap<string, string>;
};

export type PenaltiesAction =
  | {
      readonly type: "change";
      readonly id: number;
      readonly change: Partial<Omit<PenaltyRow, "id">>;
    }
  | { readonly type: "remove"; readonly id: number }
  | {
      readonly type: "showServerErrors";
      readonly errors: ReadonlyMap<string, string>;
    }
  | { readonly type: "reset"; readonly draft: PenaltiesDraft };

const isEmpty = (row: PenaltyRow) =>
  row.number.trim() === "" &&
  row.amount.trim() === "" &&
  row.reason.trim() === "";
const makeEmpty = (id: number): PenaltyRow => ({
  id,
  number: "",
  type: "time",
  amount: "",
  reason: "",
});

export function penaltiesReducer(
  draft: PenaltiesDraft,
  action: PenaltiesAction,
): PenaltiesDraft {
  switch (action.type) {
    case "change": {
      const serverErrors = new Map(
        [...draft.serverErrors].filter(
          ([key]) => !key.startsWith(`${String(action.id)}.`),
        ),
      );
      return {
        ...keepOneEmptyRow(
          {
            rows: updateRow(draft.rows, action.id, action.change),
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

export function draftFromPenalties(
  penalties: readonly PenaltyMessage[],
): PenaltiesDraft {
  const rows = penalties.map((penalty, id) => ({
    id,
    number: String(penalty.startNumber),
    type: penalty.type,
    amount:
      penalty.type === "time"
        ? formatTime(penalty.amount)
        : String(penalty.amount),
    reason: penalty.reason,
  }));
  return {
    ...keepOneEmptyRow({ rows, nextId: rows.length }, isEmpty, makeEmpty),
    serverErrors: new Map(),
  };
}

export type DescribedPenalty = {
  readonly row: PenaltyRow;
  readonly rider: StartListRider | null;
  readonly problems: {
    readonly number: string | null;
    readonly amount: string | null;
    readonly reason: string | null;
  };
  readonly amount: number | null;
};

export function describePenalties(
  draft: PenaltiesDraft,
  riders: StageRiders,
): {
  readonly rows: readonly DescribedPenalty[];
  readonly hasProblems: boolean;
} {
  const rows = draft.rows.map((row, index): DescribedPenalty => {
    const isLast = index === draft.rows.length - 1;
    const server = (field: string) =>
      draft.serverErrors.get(`${String(row.id)}.${field}`) ?? null;
    if (isLast && isEmpty(row)) {
      return {
        row,
        rider: null,
        amount: null,
        problems: { number: null, amount: null, reason: null },
      };
    }
    const check = checkStartNumber(row.number, riders);
    const number =
      check.kind === "problem"
        ? check.message
        : check.kind === "empty"
          ? "Type the start number of the rider."
          : server("startNumber");
    const amount = readAmount(row);
    const amountProblem =
      typeof amount === "string"
        ? amount
        : (server("amount") ?? server("type"));
    const reason =
      row.reason.trim() === ""
        ? "Give the reason, as fans will read it."
        : server("reason");
    return {
      row,
      rider: check.kind === "rider" ? check.rider : null,
      amount: typeof amount === "number" ? amount : null,
      problems: { number, amount: amountProblem, reason },
    };
  });
  const hasProblems = rows.some(
    (row) =>
      row.problems.number !== null ||
      row.problems.amount !== null ||
      row.problems.reason !== null,
  );
  return { rows, hasProblems };
}

function readAmount(row: PenaltyRow): number | string {
  if (row.type === "time") {
    const seconds = parseDuration(row.amount);
    return seconds === null || seconds === 0
      ? "Type the seconds, such as 20 or 1:00."
      : seconds;
  }
  return /^\d{1,4}$/.test(row.amount.trim()) && Number(row.amount) > 0
    ? Number(row.amount)
    : "Type the points to take away, such as 10.";
}

export function penaltiesToSave(
  described: ReturnType<typeof describePenalties>,
): {
  readonly penalties: PenaltyMessage[];
  readonly rowIds: number[];
} | null {
  if (described.hasProblems) {
    return null;
  }
  const filled = described.rows.filter(
    (row) => row.rider !== null && row.amount !== null,
  );
  return {
    penalties: filled.map((row) => ({
      startNumber: row.rider?.startNumber ?? 0,
      type: row.row.type,
      amount: row.amount ?? 0,
      reason: row.row.reason.trim(),
    })),
    rowIds: filled.map((row) => row.row.id),
  };
}

export function placePenaltyErrors(
  fields: Readonly<Record<string, string>>,
  rowIds: readonly number[],
): { readonly placed: Map<string, string>; readonly unplaced: string[] } {
  const placed = new Map<string, string>();
  const unplaced: string[] = [];
  for (const [path, message] of Object.entries(fields)) {
    const location = readErrorPath(path, "penalties");
    const id = location === null ? undefined : rowIds[location.index];
    if (id === undefined || location === null) {
      unplaced.push(message);
    } else {
      placed.set(`${String(id)}.${location.field || "startNumber"}`, message);
    }
  }
  return { placed, unplaced };
}

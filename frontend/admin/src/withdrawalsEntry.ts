import type { OutcomeMessage, ResultsOutput } from "~shared/apiTypes";
import {
  keepOneEmptyRow,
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

/** During a stage, a rider can only fail to start or abandon. */
export type WithdrawalOutcome = "did not start" | "abandoned";

export type WithdrawalRow = {
  readonly id: number;
  readonly number: string;
  readonly outcome: WithdrawalOutcome;
};

export type WithdrawalsDraft = Rows<WithdrawalRow> & {
  readonly serverErrors: ReadonlyMap<number, string>;
};

export type WithdrawalsAction =
  | {
      readonly type: "change";
      readonly id: number;
      readonly change: Partial<Omit<WithdrawalRow, "id">>;
    }
  | { readonly type: "remove"; readonly id: number }
  | {
      readonly type: "showServerErrors";
      readonly errors: ReadonlyMap<number, string>;
    }
  | { readonly type: "reset"; readonly draft: WithdrawalsDraft };

const isEmpty = (row: WithdrawalRow) => row.number.trim() === "";
const makeEmpty = (id: number): WithdrawalRow => ({
  id,
  number: "",
  outcome: "abandoned",
});

export function withdrawalsReducer(
  draft: WithdrawalsDraft,
  action: WithdrawalsAction,
): WithdrawalsDraft {
  switch (action.type) {
    case "change": {
      const serverErrors = new Map(draft.serverErrors);
      serverErrors.delete(action.id);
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

export function draftFromWithdrawals(results: ResultsOutput): WithdrawalsDraft {
  const rows = results.outcomes
    .filter(
      (outcome): outcome is OutcomeMessage & { outcome: WithdrawalOutcome } =>
        outcome.outcome === "did not start" || outcome.outcome === "abandoned",
    )
    .map((outcome, id) => ({
      id,
      number: String(outcome.startNumber),
      outcome: outcome.outcome,
    }));
  return {
    ...keepOneEmptyRow({ rows, nextId: rows.length }, isEmpty, makeEmpty),
    serverErrors: new Map(),
  };
}

export type DescribedWithdrawal = {
  readonly row: WithdrawalRow;
  readonly rider: StartListRider | null;
  readonly problem: string | null;
};

export function describeWithdrawals(
  draft: WithdrawalsDraft,
  riders: StageRiders,
): {
  readonly rows: readonly DescribedWithdrawal[];
  readonly hasProblems: boolean;
} {
  const seen = new Set<number>();
  const rows = draft.rows.map((row): DescribedWithdrawal => {
    const check = checkStartNumber(row.number, riders);
    if (check.kind === "problem") {
      return { row, rider: null, problem: check.message };
    }
    if (check.kind === "empty") {
      return { row, rider: null, problem: null };
    }
    if (seen.has(check.rider.startNumber)) {
      return {
        row,
        rider: null,
        problem: `No. ${String(check.rider.startNumber)} is already listed.`,
      };
    }
    seen.add(check.rider.startNumber);
    return {
      row,
      rider: check.rider,
      problem: draft.serverErrors.get(row.id) ?? null,
    };
  });
  return { rows, hasProblems: rows.some((row) => row.problem !== null) };
}

export function withdrawalsToSave(
  described: ReturnType<typeof describeWithdrawals>,
): {
  readonly outcomes: OutcomeMessage[];
  readonly rowIds: number[];
} | null {
  if (described.hasProblems) {
    return null;
  }
  const filled = described.rows.filter((row) => row.rider !== null);
  return {
    outcomes: filled.map((row) => ({
      startNumber: row.rider?.startNumber ?? 0,
      outcome: row.row.outcome,
    })),
    rowIds: filled.map((row) => row.row.id),
  };
}

export function placeWithdrawalErrors(
  fields: Readonly<Record<string, string>>,
  rowIds: readonly number[],
): { readonly placed: Map<number, string>; readonly unplaced: string[] } {
  const placed = new Map<number, string>();
  const unplaced: string[] = [];
  for (const [path, message] of Object.entries(fields)) {
    const location = readErrorPath(path, "outcomes");
    const id = location === null ? undefined : rowIds[location.index];
    if (id === undefined) {
      unplaced.push(message);
    } else {
      placed.set(id, message);
    }
  }
  return { placed, unplaced };
}

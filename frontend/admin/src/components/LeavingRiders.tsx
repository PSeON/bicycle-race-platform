import { Select } from "~/atoms/Select";
import { StartNumber } from "~/atoms/StartNumber";
import { DataTable } from "~/components/DataTable";
import { DataTableCell } from "~/components/DataTableCell";
import { DataTableRow } from "~/components/DataTableRow";
import { RiderCell } from "~/components/RiderCell";
import type {
  FinishAction,
  FinishSummary,
  LeavingOutcome,
} from "~/finishEntry";
import { leavingNames } from "~/labels";

type LeavingRidersProps = {
  readonly others: FinishSummary["others"];
  readonly dispatch: (action: FinishAction) => void;
  readonly isReadOnly: boolean;
};

const columns = [
  { label: "No.", width: "startNumber" },
  { label: "Rider" },
  { label: "Outcome", width: "choice" },
] as const;

const outcomes = Object.keys(leavingNames).filter(
  (outcome): outcome is LeavingOutcome => outcome in leavingNames,
);

/** The riders who are not in the finish order. Each needs to say how they left the race. */
export function LeavingRiders({
  others,
  dispatch,
  isReadOnly,
}: LeavingRidersProps) {
  return (
    <DataTable columns={columns}>
      {others.map(({ rider, outcome, problem }) => (
        <DataTableRow
          key={rider.startNumber}
          state={problem === null ? "normal" : "invalid"}
        >
          <DataTableCell>
            <StartNumber number={rider.startNumber} />
          </DataTableCell>
          <DataTableCell>
            <RiderCell
              rider={rider}
              problem={problem}
              problemId={`leaving-${String(rider.startNumber)}`}
            />
          </DataTableCell>
          <DataTableCell>
            <Select
              value={outcome ?? ""}
              disabled={isReadOnly}
              aria-label={`Outcome of No. ${String(rider.startNumber)}, ${rider.name}`}
              onChange={(event) => {
                const chosen = outcomes.find(
                  (option) => option === event.target.value,
                );
                dispatch({
                  type: "setLeaving",
                  startNumber: rider.startNumber,
                  outcome: chosen ?? null,
                });
              }}
            >
              <option value="">No outcome yet</option>
              {outcomes.map((option) => (
                <option key={option} value={option}>
                  {leavingNames[option]}
                </option>
              ))}
            </Select>
          </DataTableCell>
        </DataTableRow>
      ))}
    </DataTable>
  );
}

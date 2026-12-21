import { IconButton } from "~/atoms/IconButton";
import { Select } from "~/atoms/Select";
import { TextField } from "~/atoms/TextField";
import { DataTable } from "~/components/DataTable";
import { DataTableCell } from "~/components/DataTableCell";
import { DataTableRow } from "~/components/DataTableRow";
import { RiderCell } from "~/components/RiderCell";
import { leavingNames } from "~/labels";
import type {
  DescribedWithdrawal,
  WithdrawalOutcome,
  WithdrawalsAction,
} from "~/withdrawalsEntry";

type WithdrawalEntryProps = {
  readonly rows: readonly DescribedWithdrawal[];
  readonly dispatch: (action: WithdrawalsAction) => void;
  readonly isReadOnly: boolean;
};

const columns = [
  { label: "No.", width: "startNumber" },
  { label: "Rider" },
  { label: "Outcome", width: "choice" },
  { label: "Remove", width: "action", isHidden: true },
] as const;

const outcomes: readonly WithdrawalOutcome[] = ["did not start", "abandoned"];

/** Riders who did not start or abandoned, saved while the stage is still going on. */
export function WithdrawalEntry({
  rows,
  dispatch,
  isReadOnly,
}: WithdrawalEntryProps) {
  return (
    <DataTable columns={columns}>
      {rows.map((item, index) => {
        const id = item.row.id;
        const key = String(id);
        const isNext = index === rows.length - 1;
        return (
          <DataTableRow
            key={key}
            state={
              item.problem !== null ? "invalid" : isNext ? "next" : "normal"
            }
          >
            <DataTableCell>
              <TextField
                look="entry"
                inputMode="numeric"
                autoComplete="off"
                value={item.row.number}
                readOnly={isReadOnly}
                isInvalid={item.problem !== null}
                aria-label={`Start number, row ${String(index + 1)}`}
                aria-describedby={
                  item.problem !== null ? `withdrawal-${key}` : undefined
                }
                onChange={(event) => {
                  dispatch({
                    type: "change",
                    id,
                    change: { number: event.target.value },
                  });
                }}
              />
            </DataTableCell>
            <DataTableCell>
              <RiderCell
                rider={item.rider}
                problem={item.problem}
                problemId={`withdrawal-${key}`}
                hint={isNext && !isReadOnly ? "Type a start number" : ""}
              />
            </DataTableCell>
            <DataTableCell>
              <Select
                value={item.row.outcome}
                disabled={isReadOnly}
                aria-label={`Outcome, row ${String(index + 1)}`}
                onChange={(event) => {
                  const outcome = outcomes.find(
                    (option) => option === event.target.value,
                  );
                  if (outcome !== undefined) {
                    dispatch({ type: "change", id, change: { outcome } });
                  }
                }}
              >
                {outcomes.map((outcome) => (
                  <option key={outcome} value={outcome}>
                    {leavingNames[outcome]}
                  </option>
                ))}
              </Select>
            </DataTableCell>
            <DataTableCell>
              {!isNext && !isReadOnly && (
                <IconButton
                  icon="trash"
                  label={`Remove row ${String(index + 1)}`}
                  onClick={() => {
                    dispatch({ type: "remove", id });
                  }}
                />
              )}
            </DataTableCell>
          </DataTableRow>
        );
      })}
    </DataTable>
  );
}

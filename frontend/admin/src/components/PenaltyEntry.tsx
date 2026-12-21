import { IconButton } from "~/atoms/IconButton";
import { Select } from "~/atoms/Select";
import { TextField } from "~/atoms/TextField";
import { DataTable } from "~/components/DataTable";
import { DataTableCell } from "~/components/DataTableCell";
import { DataTableRow } from "~/components/DataTableRow";
import { RiderCell } from "~/components/RiderCell";
import { penaltyNames } from "~/labels";
import type {
  DescribedPenalty,
  PenaltiesAction,
  PenaltyType,
} from "~/penaltiesEntry";

type PenaltyEntryProps = {
  readonly rows: readonly DescribedPenalty[];
  readonly dispatch: (action: PenaltiesAction) => void;
  readonly isReadOnly: boolean;
};

const columns = [
  { label: "No.", width: "startNumber" },
  { label: "Rider", width: "rider" },
  { label: "Penalty", width: "time" },
  { label: "Amount", width: "gap" },
  { label: "Reason" },
  { label: "Remove", width: "action", isHidden: true },
] as const;

const types = Object.keys(penaltyNames).filter(
  (type): type is PenaltyType => type in penaltyNames,
);

/** Time, points or mountains penalties of the stage, each with a reason that fans read. */
export function PenaltyEntry({
  rows,
  dispatch,
  isReadOnly,
}: PenaltyEntryProps) {
  return (
    <DataTable columns={columns}>
      {rows.map((item, index) => {
        const id = item.row.id;
        const key = String(id);
        const isNext = index === rows.length - 1;
        const { problems } = item;
        const problem = problems.number ?? problems.amount ?? problems.reason;
        const change = (
          value: Partial<Omit<DescribedPenalty["row"], "id">>,
        ) => {
          dispatch({ type: "change", id, change: value });
        };
        return (
          <DataTableRow
            key={key}
            state={problem !== null ? "invalid" : isNext ? "next" : "normal"}
          >
            <DataTableCell>
              <TextField
                look="entry"
                inputMode="numeric"
                autoComplete="off"
                value={item.row.number}
                readOnly={isReadOnly}
                isInvalid={problems.number !== null}
                aria-label={`Start number, penalty ${String(index + 1)}`}
                aria-describedby={
                  problem !== null ? `penalty-${key}` : undefined
                }
                onChange={(event) => {
                  change({ number: event.target.value });
                }}
              />
            </DataTableCell>
            <DataTableCell>
              <RiderCell
                rider={item.rider}
                problem={problem}
                problemId={`penalty-${key}`}
                hint={isNext && !isReadOnly ? "Type a start number" : ""}
              />
            </DataTableCell>
            <DataTableCell>
              <Select
                value={item.row.type}
                disabled={isReadOnly}
                aria-label={`Kind of penalty ${String(index + 1)}`}
                onChange={(event) => {
                  const type = types.find(
                    (option) => option === event.target.value,
                  );
                  if (type !== undefined) {
                    change({ type });
                  }
                }}
              >
                {types.map((type) => (
                  <option key={type} value={type}>
                    {penaltyNames[type]}
                  </option>
                ))}
              </Select>
            </DataTableCell>
            <DataTableCell>
              <TextField
                look="number"
                autoComplete="off"
                value={item.row.amount}
                readOnly={isReadOnly}
                isInvalid={problems.amount !== null}
                placeholder={item.row.type === "time" ? "0:20" : "10"}
                aria-label={
                  item.row.type === "time"
                    ? `Seconds, penalty ${String(index + 1)}`
                    : `Points, penalty ${String(index + 1)}`
                }
                onChange={(event) => {
                  change({ amount: event.target.value });
                }}
              />
            </DataTableCell>
            <DataTableCell>
              <TextField
                autoComplete="off"
                value={item.row.reason}
                readOnly={isReadOnly}
                isInvalid={problems.reason !== null}
                aria-label={`Reason, penalty ${String(index + 1)}`}
                onChange={(event) => {
                  change({ reason: event.target.value });
                }}
              />
            </DataTableCell>
            <DataTableCell>
              {!isNext && !isReadOnly && (
                <IconButton
                  icon="trash"
                  label={`Remove penalty ${String(index + 1)}`}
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

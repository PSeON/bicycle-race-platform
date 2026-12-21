import type { KeyboardEvent } from "react";
import { flushSync } from "react-dom";
import { TextField } from "~/atoms/TextField";
import { DataTable } from "~/components/DataTable";
import { DataTableCell } from "~/components/DataTableCell";
import { DataTableRow } from "~/components/DataTableRow";
import { RiderCell } from "~/components/RiderCell";
import { useEntryFocus } from "~/entryFocus";
import type { DescribedPlace, PassagesAction } from "~/passagesEntry";

type PlacesEntryProps = {
  readonly rows: readonly DescribedPlace[];
  /** Points for each place, starting with the first. */
  readonly points: readonly number[];
  /** Bonus seconds for each place. */
  readonly bonuses: readonly number[];
  readonly dispatch: (action: PassagesAction) => void;
  readonly isReadOnly: boolean;
};

const columns = [
  { label: "Place", width: "position" },
  { label: "No.", width: "startNumber" },
  { label: "Rider" },
  { label: "Points", width: "gap", isNumber: true },
  { label: "Bonus", width: "gap", isNumber: true },
] as const;

/** The order at a sprint or climb, typed by start number. Only the first riders need a place. */
export function PlacesEntry({
  rows,
  points,
  bonuses,
  dispatch,
  isReadOnly,
}: PlacesEntryProps) {
  const fields = useEntryFocus();

  function handleKey(event: KeyboardEvent<HTMLInputElement>, index: number) {
    const row = rows[index];
    if (row === undefined) {
      return;
    }
    const id = row.row.id;
    const goTo = (target: number) => {
      const other = rows[target];
      if (other !== undefined) {
        event.preventDefault();
        fields.focus(String(other.row.id));
      }
    };
    if (
      event.altKey &&
      (event.key === "ArrowUp" || event.key === "ArrowDown")
    ) {
      event.preventDefault();
      flushSync(() => {
        dispatch({ type: "move", id, step: event.key === "ArrowUp" ? -1 : 1 });
      });
      fields.focus(String(id));
    } else if (event.key === "Enter" || event.key === "ArrowDown") {
      goTo(index + 1);
    } else if (event.key === "ArrowUp") {
      goTo(index - 1);
    } else if (
      (event.key === "Delete" || event.key === "Backspace") &&
      row.row.number === "" &&
      index < rows.length - 1
    ) {
      event.preventDefault();
      const next = rows[index + 1] ?? rows[index - 1];
      flushSync(() => {
        dispatch({ type: "remove", id });
      });
      if (next !== undefined) {
        fields.focus(String(next.row.id));
      }
    }
  }

  return (
    <DataTable columns={columns}>
      {rows.map((item, index) => {
        const id = String(item.row.id);
        const isNext = index === rows.length - 1;
        const place = item.place - 1;
        return (
          <DataTableRow
            key={id}
            state={
              item.problem !== null ? "invalid" : isNext ? "next" : "normal"
            }
          >
            <DataTableCell isMuted>{item.place}</DataTableCell>
            <DataTableCell>
              <TextField
                ref={fields.register(id)}
                look="entry"
                inputMode="numeric"
                autoComplete="off"
                value={item.row.number}
                readOnly={isReadOnly}
                isInvalid={item.problem !== null}
                aria-label={`Start number, place ${String(item.place)}`}
                aria-describedby={
                  item.problem !== null ? `place-${id}` : undefined
                }
                onChange={(event) => {
                  dispatch({
                    type: "setNumber",
                    id: item.row.id,
                    text: event.target.value,
                  });
                }}
                onKeyDown={(event) => {
                  handleKey(event, index);
                }}
              />
            </DataTableCell>
            <DataTableCell>
              <RiderCell
                rider={item.rider}
                problem={item.problem}
                problemId={`place-${id}`}
                hint={isNext && !isReadOnly ? "Type a start number" : ""}
              />
            </DataTableCell>
            <DataTableCell isNumber isMuted>
              {points[place] ?? ""}
            </DataTableCell>
            <DataTableCell isNumber isMuted>
              {bonuses[place] === undefined
                ? ""
                : `${String(bonuses[place])} s`}
            </DataTableCell>
          </DataTableRow>
        );
      })}
    </DataTable>
  );
}

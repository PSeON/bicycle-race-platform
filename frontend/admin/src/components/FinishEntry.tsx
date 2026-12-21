import "./FinishEntry.scss";
import type { KeyboardEvent } from "react";
import { flushSync } from "react-dom";
import { formatGap } from "~shared/formatting/raceTime";
import { Kbd } from "~/atoms/Kbd";
import { TextField } from "~/atoms/TextField";
import { DataTable } from "~/components/DataTable";
import { DataTableCell } from "~/components/DataTableCell";
import { DataTableRow } from "~/components/DataTableRow";
import { RiderCell } from "~/components/RiderCell";
import { useEntryFocus } from "~/entryFocus";
import type { FinishAction, FinishSummary } from "~/finishEntry";

type FinishEntryProps = {
  readonly summary: FinishSummary;
  /** Shows the keys that a commissaire needs. */
  readonly allowHundredths: boolean;
  readonly dispatch: (action: FinishAction) => void;
  readonly isReadOnly: boolean;
};

const columns = [
  { label: "Pos.", width: "position" },
  { label: "No.", width: "startNumber" },
  { label: "Rider" },
  { label: "Time", width: "time" },
  { label: "Gap", width: "gap", isNumber: true },
  { label: "Same time", width: "group" },
] as const;

/**
 * The finish order, typed by start number with only the keyboard (UI-10): a number, Enter, a
 * time, Enter, and the next row. The rider's name appears at once.
 */
export function FinishEntry({
  summary,
  allowHundredths,
  dispatch,
  isReadOnly,
}: FinishEntryProps) {
  const fields = useEntryFocus();
  const rows = summary.rows;

  function handleKey(
    event: KeyboardEvent<HTMLInputElement>,
    index: number,
    field: "number" | "time",
  ) {
    const row = rows[index];
    if (row === undefined) {
      return;
    }
    const id = row.row.id;
    if (
      event.altKey &&
      (event.key === "ArrowUp" || event.key === "ArrowDown")
    ) {
      event.preventDefault();
      const step = event.key === "ArrowUp" ? -1 : 1;
      const target = rows[index + step];
      // The empty row at the end stays last.
      if (
        target === undefined ||
        index + step === rows.length - 1 ||
        index === rows.length - 1
      ) {
        return;
      }
      flushSync(() => {
        dispatch({ type: "move", id, step });
      });
      fields.focus(`${String(target.row.id)}.number`);
      return;
    }
    const goTo = (target: number, targetField: "number" | "time") => {
      const other = rows[target];
      if (other !== undefined) {
        event.preventDefault();
        fields.focus(`${String(other.row.id)}.${targetField}`);
      }
    };
    switch (event.key) {
      case "Enter":
        if (field === "number") {
          goTo(index, "time");
        } else {
          goTo(index + 1, "number");
        }
        break;
      case "ArrowDown":
        goTo(index + 1, field);
        break;
      case "ArrowUp":
        goTo(index - 1, field);
        break;
      case "Delete":
      case "Backspace":
        // An empty row goes away, so a row typed by mistake is easy to take out.
        if (
          field === "number" &&
          row.row.number === "" &&
          row.row.time === "" &&
          index < rows.length - 1
        ) {
          event.preventDefault();
          const next = rows[index + 1] ?? rows[index - 1];
          flushSync(() => {
            dispatch({ type: "remove", id });
          });
          if (next !== undefined) {
            fields.focus(`${String(next.row.id)}.number`);
          }
        }
        break;
      default:
        break;
    }
  }

  const missing = summary.withoutOutcome.length;
  return (
    <div className="FinishEntry">
      <DataTable columns={columns}>
        {rows.map((item, index) => {
          const id = String(item.row.id);
          const problem = item.numberProblem ?? item.timeProblem;
          const isNext = index === rows.length - 1;
          const position = String(item.position);
          return (
            <DataTableRow
              key={id}
              state={problem !== null ? "invalid" : isNext ? "next" : "normal"}
            >
              <DataTableCell isMuted>{item.position}</DataTableCell>
              <DataTableCell>
                <TextField
                  ref={fields.register(`${id}.number`)}
                  look="entry"
                  inputMode="numeric"
                  autoComplete="off"
                  value={item.row.number}
                  readOnly={isReadOnly}
                  isInvalid={item.numberProblem !== null}
                  aria-label={`Start number, position ${position}`}
                  aria-describedby={
                    item.numberProblem !== null ? `finish-${id}` : undefined
                  }
                  onChange={(event) => {
                    dispatch({
                      type: "setNumber",
                      id: item.row.id,
                      text: event.target.value,
                    });
                  }}
                  onKeyDown={(event) => {
                    handleKey(event, index, "number");
                  }}
                />
              </DataTableCell>
              <DataTableCell>
                <RiderCell
                  rider={item.rider}
                  problem={problem}
                  problemId={`finish-${id}`}
                  hint={isNext && !isReadOnly ? "Type a start number" : ""}
                />
              </DataTableCell>
              <DataTableCell>
                <TextField
                  ref={fields.register(`${id}.time`)}
                  look="entry"
                  autoComplete="off"
                  value={item.row.time}
                  readOnly={isReadOnly}
                  isInvalid={item.timeProblem !== null}
                  aria-label={`Time, position ${position}`}
                  aria-describedby={
                    item.timeProblem !== null ? `finish-${id}` : undefined
                  }
                  onChange={(event) => {
                    dispatch({
                      type: "setTime",
                      id: item.row.id,
                      text: event.target.value,
                    });
                  }}
                  onKeyDown={(event) => {
                    handleKey(event, index, "time");
                  }}
                />
              </DataTableCell>
              <DataTableCell isNumber isMuted>
                {item.gap === null
                  ? ""
                  : index === 0
                    ? "–"
                    : formatGap(item.gap)}
              </DataTableCell>
              <DataTableCell>
                {item.group !== "none" && (
                  <span className={`FinishEntry-group m-${item.group}`}>
                    {item.group === "start" && (
                      <span className="FinishEntry-groupLabel">Same time</span>
                    )}
                  </span>
                )}
              </DataTableCell>
            </DataTableRow>
          );
        })}
      </DataTable>
      <div className="FinishEntry-summary">
        <span
          className={
            missing > 0 ? "FinishEntry-missing" : "FinishEntry-complete"
          }
        >
          {missing === 0
            ? "Every rider has an outcome."
            : missing === 1
              ? "1 rider has no outcome yet."
              : `${String(missing)} riders have no outcome yet.`}
        </span>
        {!isReadOnly && (
          <span className="FinishEntry-keys">
            <span>
              <Kbd>Enter</Kbd> next
            </span>
            <span>
              <Kbd>=</Kbd> same time as above
            </span>
            <span>
              <Kbd>+</Kbd> gap, such as +33
            </span>
            {allowHundredths && (
              <span>
                <Kbd>.</Kbd> hundredths, such as 28:14.36
              </span>
            )}
            <span>
              <Kbd>Alt</Kbd>
              <Kbd>↑</Kbd> <Kbd>↓</Kbd> move a row
            </span>
          </span>
        )}
      </div>
    </div>
  );
}

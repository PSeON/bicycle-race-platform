import "./DataTableRow.scss";
import type { ReactNode } from "react";
import { classNames } from "~shared/classNames";

type DataTableRowProps = {
  /** Invalid rows are tinted red. The next row is the empty one ready for typing. */
  readonly state?: "normal" | "invalid" | "next";
  /** `DataTableCell`s. */
  readonly children: ReactNode;
};

/** One row of a `DataTable`. */
export function DataTableRow({
  state = "normal",
  children,
}: DataTableRowProps) {
  return (
    <tr
      className={classNames(
        "DataTableRow",
        state === "invalid" && "m-invalid",
        state === "next" && "m-next",
      )}
    >
      {children}
    </tr>
  );
}

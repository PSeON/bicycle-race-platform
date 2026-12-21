import "./DataTable.scss";
import type { ReactNode } from "react";
import { classNames } from "~shared/classNames";
import { VisuallyHidden } from "~/atoms/VisuallyHidden";

type ColumnWidth =
  | "position"
  | "startNumber"
  | "rider"
  | "time"
  | "gap"
  | "group"
  | "label"
  | "choice"
  | "action";

export type DataColumn = {
  readonly label: string;
  /** Hidden headings still name the column for screen readers. */
  readonly isHidden?: boolean;
  /** Numbers line up at the end. */
  readonly isNumber?: boolean;
  /** Fixed widths keep the columns still while typing. */
  readonly width?: ColumnWidth;
};

type DataTableProps = {
  readonly columns: readonly DataColumn[];
  /** `DataTableRow`s. */
  readonly children: ReactNode;
};

/** A dense table of rows to type in or check, such as a finish order or penalties. */
export function DataTable({ columns, children }: DataTableProps) {
  return (
    <table className="DataTable">
      <thead>
        <tr>
          {columns.map((column) => (
            <th
              key={column.label}
              className={classNames(
                "DataTable-head",
                column.isNumber === true && "m-number",
                column.width !== undefined && `m-${column.width}Column`,
              )}
              scope="col"
            >
              {column.isHidden === true ? (
                <VisuallyHidden>{column.label}</VisuallyHidden>
              ) : (
                column.label
              )}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>{children}</tbody>
    </table>
  );
}

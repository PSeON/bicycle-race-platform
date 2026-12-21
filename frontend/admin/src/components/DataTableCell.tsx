import "./DataTableCell.scss";
import type { ReactNode } from "react";
import { classNames } from "~shared/classNames";

type DataTableCellProps = {
  readonly isNumber?: boolean;
  readonly isMuted?: boolean;
  readonly children?: ReactNode;
};

/** One cell of a `DataTableRow`. */
export function DataTableCell({
  isNumber = false,
  isMuted = false,
  children,
}: DataTableCellProps) {
  return (
    <td
      className={classNames(
        "DataTableCell",
        isNumber && "m-number",
        isMuted && "m-muted",
      )}
    >
      {children}
    </td>
  );
}

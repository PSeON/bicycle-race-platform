import "./SectionColumns.scss";
import type { ReactNode } from "react";
import { classNames } from "~shared/classNames";

type SectionColumnsProps = {
  readonly children: ReactNode;
  /** Two equal columns when there is room. */
  readonly isSplit?: boolean;
};

/** Limits the width of a section and places its panels. */
export function SectionColumns({
  children,
  isSplit = false,
}: SectionColumnsProps) {
  return (
    <div className={classNames("SectionColumns", isSplit && "m-split")}>
      {children}
    </div>
  );
}

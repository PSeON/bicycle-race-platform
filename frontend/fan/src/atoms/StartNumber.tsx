import "./StartNumber.scss";
import { classNames } from "~shared/classNames";
import { VisuallyHidden } from "~/atoms/VisuallyHidden";

type StartNumberProps = {
  readonly number: number;
  readonly isLarge?: boolean;
};

/** The number a rider wears, drawn like the one pinned to a jersey. */
export function StartNumber({ number, isLarge = false }: StartNumberProps) {
  return (
    <span className={classNames("StartNumber", isLarge && "m-large")}>
      <VisuallyHidden>Number </VisuallyHidden>
      {number}
    </span>
  );
}

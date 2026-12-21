import "./ProgressLabel.scss";
import type { Progress } from "~shared/apiTypes";
import { classNames } from "~shared/classNames";

type ProgressLabelProps = { readonly progress: Progress };

/** Says where a race or stage is. Only something in progress stands out. */
export function ProgressLabel({ progress }: ProgressLabelProps) {
  return (
    <span
      className={classNames(
        "ProgressLabel",
        progress === "in progress" && "m-live",
        progress === "cancelled" && "m-cancelled",
      )}
    >
      {progress}
    </span>
  );
}

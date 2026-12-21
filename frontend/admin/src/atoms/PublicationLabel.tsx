import "./PublicationLabel.scss";
import { classNames } from "~shared/classNames";

type PublicationLabelProps = {
  /** A draft is not public yet. Removed means anonymous: only its results remain. */
  readonly state: "draft" | "removed";
};

/** Marks what fans do not see as it is. Published items have no label. */
export function PublicationLabel({ state }: PublicationLabelProps) {
  return (
    <span
      className={classNames(
        "PublicationLabel",
        state === "removed" && "m-removed",
      )}
    >
      {state === "draft" ? "Draft" : "Removed"}
    </span>
  );
}

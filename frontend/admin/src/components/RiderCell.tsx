import "./RiderCell.scss";
import type { StartListRider } from "~/startList";

type RiderCellProps = {
  readonly rider: StartListRider | null;
  /** Shown instead of the rider, in red, when the row has a problem. */
  readonly problem: string | null;
  /** Links the message to the field it is about. */
  readonly problemId: string;
  /** Shown when there is neither a rider nor a problem. */
  readonly hint?: string;
};

/** The rider of a typed start number, at once, so a wrong digit is noticed. */
export function RiderCell({ rider, problem, problemId, hint }: RiderCellProps) {
  if (problem !== null) {
    return (
      <span className="RiderCell-problem" id={problemId}>
        {problem}
      </span>
    );
  }
  if (rider === null) {
    return <span className="RiderCell-team">{hint}</span>;
  }
  return (
    <span className="RiderCell">
      <span className="RiderCell-name">{rider.name}</span>
      <span className="RiderCell-team">{rider.team}</span>
    </span>
  );
}

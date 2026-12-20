import "./StagePicker.scss";
import { NavLink } from "react-router";
import type { ClassificationKind } from "~shared/apiTypes";
import { VisuallyHidden } from "~/atoms/VisuallyHidden";
import { paths } from "~/paths";

type StagePickerProps = {
  readonly race: string;
  readonly kind: ClassificationKind;
  readonly stages: readonly number[];
};

/** Shows a classification as it was after an earlier stage. */
export function StagePicker({ race, kind, stages }: StagePickerProps) {
  return (
    <nav className="StagePicker" aria-label="Standings after stage">
      <span aria-hidden="true">After stage</span>
      {stages.map((stage) => (
        <NavLink
          key={stage}
          className="StagePicker-stage"
          to={paths.standings(race, stage, kind)}
          preventScrollReset
        >
          <VisuallyHidden>Stage </VisuallyHidden>
          {stage}
        </NavLink>
      ))}
    </nav>
  );
}

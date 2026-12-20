import "./StageNeighbours.scss";
import { Link } from "react-router";
import { paths } from "~/paths";

type StageNeighboursProps = {
  readonly race: string;
  readonly stage: number;
  readonly stageCount: number;
};

/** Leads to the previous and next stage. */
export function StageNeighbours({
  race,
  stage,
  stageCount,
}: StageNeighboursProps) {
  return (
    <nav className="StageNeighbours" aria-label="Other stages">
      {stage > 1 && (
        <Link
          className="StageNeighbours-link"
          to={paths.stage(race, stage - 1)}
        >
          ‹ Stage {stage - 1}
        </Link>
      )}
      {stage < stageCount && (
        <Link
          className="StageNeighbours-link"
          to={paths.stage(race, stage + 1)}
        >
          Stage {stage + 1} ›
        </Link>
      )}
    </nav>
  );
}

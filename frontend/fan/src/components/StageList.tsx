import "./StageList.scss";
import { Link } from "react-router";
import type { StageSummary } from "~shared/apiTypes";
import { formatWeekday } from "~shared/formatting/dates";
import { ProgressLabel } from "~/atoms/ProgressLabel";
import { ResultStatusLabel } from "~/atoms/ResultStatusLabel";
import { StageTypeIcon } from "~/atoms/StageTypeIcon";
import { VisuallyHidden } from "~/atoms/VisuallyHidden";
import { formatDistance, stageTypeNames } from "~/labels";
import { paths } from "~/paths";

type StageListProps = {
  readonly race: string;
  readonly stages: readonly StageSummary[];
};

/** All stages of a race, each leading to its page. */
export function StageList({ race, stages }: StageListProps) {
  return (
    <ol className="StageList">
      {stages.map((stage) => (
        <li key={stage.number} className="StageList-stage">
          <span className="StageList-number" aria-hidden="true">
            {stage.number}
          </span>
          <div className="StageList-text">
            <Link
              className="StageList-link"
              to={paths.stage(race, stage.number)}
            >
              <VisuallyHidden>Stage {stage.number}: </VisuallyHidden>
              {stage.startCity} – {stage.finishCity}
            </Link>
            <span className="StageList-facts">
              <StageTypeIcon type={stage.type} />
              <span>
                {stageTypeNames[stage.type]} ·{" "}
                {formatDistance(stage.distanceKm)} · {formatWeekday(stage.date)}
              </span>
            </span>
          </div>
          {/* A finished stage is better described by how final its result is. */}
          {stage.progress === "finished" && stage.resultStatus !== null ? (
            <ResultStatusLabel status={stage.resultStatus} />
          ) : (
            <ProgressLabel progress={stage.progress} />
          )}
        </li>
      ))}
    </ol>
  );
}

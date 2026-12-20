import "./StageFacts.scss";
import type { StageSummary } from "~shared/apiTypes";
import { formatDay, formatStartTime } from "~shared/formatting/dates";
import { StageTypeIcon } from "~/atoms/StageTypeIcon";
import { formatDistance, stageTypeNames } from "~/labels";

type StageFactsProps = { readonly stage: StageSummary };

/** When a stage starts, how long it is and of which type. */
export function StageFacts({ stage }: StageFactsProps) {
  return (
    <ul className="StageFacts">
      <li className="StageFacts-type">
        <StageTypeIcon type={stage.type} />
        {stageTypeNames[stage.type]}
      </li>
      <li>{formatDistance(stage.distanceKm)}</li>
      <li>
        <time dateTime={stage.startTime}>
          {formatDay(stage.date)}, {formatStartTime(stage.startTime)}
        </time>
      </li>
    </ul>
  );
}

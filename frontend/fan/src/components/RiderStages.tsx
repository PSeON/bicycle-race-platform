import "./RiderStages.scss";
import { Link } from "react-router";
import type { RiderStageResult } from "~shared/apiTypes";
import { formatGap, formatTime } from "~shared/formatting/raceTime";
import { StageTypeIcon } from "~/atoms/StageTypeIcon";
import { VisuallyHidden } from "~/atoms/VisuallyHidden";
import { outcomeNames } from "~/labels";
import { paths } from "~/paths";

type RiderStagesProps = {
  readonly race: string;
  readonly stages: readonly RiderStageResult[];
};

/** How a rider did on every stage so far. */
export function RiderStages({ race, stages }: RiderStagesProps) {
  return (
    <table className="RiderStages">
      <caption>
        <VisuallyHidden>Stage results</VisuallyHidden>
      </caption>
      <thead>
        <tr>
          <th className="RiderStages-heading" scope="col">
            Stage
          </th>
          <th className="RiderStages-heading m-number" scope="col">
            <abbr title="Position">Pos.</abbr>
          </th>
          <th className="RiderStages-heading m-number" scope="col">
            Time
          </th>
        </tr>
      </thead>
      <tbody>
        {stages.map(({ stage, outcome, position, time, gap }) => (
          <tr key={stage.number} className="RiderStages-row">
            <th className="RiderStages-cell" scope="row">
              <Link
                className="RiderStages-stage"
                to={paths.stage(race, stage.number)}
              >
                <StageTypeIcon type={stage.type} />
                {stage.number}. {stage.finishCity}
              </Link>
            </th>
            {position === null || time === null || gap === null ? (
              <td className="RiderStages-cell m-number" colSpan={2}>
                {outcomeNames[outcome]}
              </td>
            ) : (
              <>
                <td className="RiderStages-cell m-number">{position}</td>
                <td className="RiderStages-cell m-number">
                  {position === 1 ? formatTime(time) : formatGap(gap)}
                </td>
              </>
            )}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

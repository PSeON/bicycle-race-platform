import "./RiderStandings.scss";
import { Link } from "react-router";
import type { RiderStanding } from "~shared/apiTypes";
import { JerseyIcon } from "~/atoms/JerseyIcon";
import { MovementLabel } from "~/atoms/MovementLabel";
import { formatScore, isByTime } from "~/components/rankingRows";
import { classificationNames, formatRank } from "~/labels";
import { paths } from "~/paths";

type RiderStandingsProps = {
  readonly race: string;
  readonly afterStage: number;
  readonly standings: readonly RiderStanding[];
};

/** A rider's place in every classification. */
export function RiderStandings({
  race,
  afterStage,
  standings,
}: RiderStandingsProps) {
  return (
    <ul className="RiderStandings">
      {standings.map((standing) => (
        <li key={standing.kind} className="RiderStandings-item">
          <Link
            className="RiderStandings-kind"
            to={paths.standings(race, afterStage, standing.kind)}
          >
            <JerseyIcon kind={standing.kind} />
            {classificationNames[standing.kind]}
          </Link>
          <strong className="RiderStandings-rank">
            {formatRank(standing.rank)}
          </strong>
          <span className="RiderStandings-score">
            {formatScore(standing.kind, standing)}
            {!isByTime(standing.kind) && " points"}{" "}
            {afterStage > 1 && <MovementLabel places={standing.movement} />}
          </span>
        </li>
      ))}
    </ul>
  );
}

import "./RaceLead.scss";
import { Link } from "react-router";
import type { StandingsPreview } from "~shared/apiTypes";
import { formatTime } from "~shared/formatting/raceTime";
import { JerseyIcon } from "~/atoms/JerseyIcon";
import { paths } from "~/paths";

type RaceLeadProps = {
  readonly race: string;
  readonly general: StandingsPreview;
};

/** Answers the first question of every fan: who leads, and by how much. */
export function RaceLead({ race, general }: RaceLeadProps) {
  const [leader, second] = general.rows;
  if (leader === undefined) {
    return null;
  }
  return (
    <p className="RaceLead">
      <JerseyIcon kind="general" />
      <span>
        <Link
          className="RaceLead-rider"
          to={paths.rider(race, leader.rider.slug)}
        >
          {leader.rider.name}
        </Link>{" "}
        leads
        {second !== undefined &&
          second.gap > 0 &&
          ` by ${formatTime(second.gap)}`}{" "}
        after stage {general.afterStage}
      </span>
    </p>
  );
}

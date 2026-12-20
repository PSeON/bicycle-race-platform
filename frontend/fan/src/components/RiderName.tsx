import "./RiderName.scss";
import { Link } from "react-router";
import type { RiderLink } from "~shared/apiTypes";
import { classNames } from "~shared/classNames";
import { StartNumber } from "~/atoms/StartNumber";
import { paths } from "~/paths";

type RiderNameProps = {
  readonly race: string;
  readonly rider: RiderLink;
  /** Added to the second line, such as the exact time in a time trial. */
  readonly detail?: string | undefined;
  readonly hasTeam?: boolean;
};

/** A rider in a list: number, name and team, each leading to its page. */
export function RiderName({
  race,
  rider,
  detail,
  hasTeam = true,
}: RiderNameProps) {
  return (
    <span className="RiderName">
      <StartNumber number={rider.startNumber} />
      <span className="RiderName-text">
        <Link className="RiderName-name" to={paths.rider(race, rider.slug)}>
          {rider.name}
        </Link>
        {(hasTeam || detail !== undefined) && (
          <span className="RiderName-detail">
            <span
              className={classNames("RiderName-country", hasTeam && "m-extra")}
            >
              {rider.nationality}
              {" · "}
            </span>
            {hasTeam && (
              <Link
                className="RiderName-team"
                to={paths.team(race, rider.team.slug)}
              >
                {rider.team.name}
              </Link>
            )}
            {hasTeam && detail !== undefined && " · "}
            {detail}
          </span>
        )}
      </span>
    </span>
  );
}

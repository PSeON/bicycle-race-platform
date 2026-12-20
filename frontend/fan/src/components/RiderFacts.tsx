import "./RiderFacts.scss";
import { Link } from "react-router";
import type { RiderLink } from "~shared/apiTypes";
import { StartNumber } from "~/atoms/StartNumber";
import { paths } from "~/paths";

type RiderFactsProps = {
  readonly race: string;
  readonly rider: RiderLink;
  readonly age: number;
};

/** Number, team, country and age of a rider. */
export function RiderFacts({ race, rider, age }: RiderFactsProps) {
  return (
    <div className="RiderFacts">
      <StartNumber number={rider.startNumber} isLarge />
      <p>
        <Link
          className="RiderFacts-team"
          to={paths.team(race, rider.team.slug)}
        >
          {rider.team.name}
        </Link>
        <br />
        {rider.nationality} · {age} years old
      </p>
    </div>
  );
}

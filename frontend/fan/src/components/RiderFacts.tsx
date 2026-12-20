import "./RiderFacts.scss";
import { Link } from "react-router";
import type { RiderLink } from "~shared/apiTypes";
import { StartNumber } from "~/atoms/StartNumber";
import { paths } from "~/paths";

type RiderFactsProps = {
  readonly race: string;
  readonly rider: RiderLink;
  /** Missing for a rider whose details were deleted. */
  readonly age: number | null;
};

/** Number, team, country and age of a rider, leaving out what is not known. */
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
        {[rider.nationality, age === null ? "" : `${String(age)} years old`]
          .filter(Boolean)
          .join(" · ")}
      </p>
    </div>
  );
}

import "./RaceCard.scss";
import { Link } from "react-router";
import type { RaceListItem } from "~shared/apiTypes";
import { formatDays } from "~shared/formatting/dates";
import { ProgressLabel } from "~/atoms/ProgressLabel";
import { paths } from "~/paths";

type RaceCardProps = { readonly race: RaceListItem };

export function RaceCard({ race }: RaceCardProps) {
  return (
    <li className="RaceCard">
      {/* The heading above the card already says the rest. */}
      {(race.progress === "in progress" || race.progress === "cancelled") && (
        <ProgressLabel progress={race.progress} />
      )}
      <h3 className="RaceCard-name">
        <Link className="RaceCard-link" to={paths.race(race.slug)}>
          {race.name}
        </Link>
      </h3>
      <p>{formatDays(race.startDate, race.endDate)}</p>
      <p className="RaceCard-facts">
        {race.format === "classic" ? "One-day classic" : "Stage race"} ·{" "}
        {race.countries.join(", ")}
      </p>
    </li>
  );
}

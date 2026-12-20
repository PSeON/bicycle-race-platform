import "./SeriesLinks.scss";
import { Link } from "react-router";
import type { PublicSeries } from "~shared/apiTypes";
import { ProgressLabel } from "~/atoms/ProgressLabel";
import { paths } from "~/paths";

type SeriesLinksProps = { readonly series: PublicSeries };

/** Other races in the same series, such as last year's. */
export function SeriesLinks({ series }: SeriesLinksProps) {
  return (
    <div className="SeriesLinks">
      {series.description !== null && <p>{series.description}</p>}
      <ul className="SeriesLinks-races">
        {series.otherRaces.map((race) => (
          <li key={race.slug} className="SeriesLinks-race">
            <Link to={paths.race(race.slug)}>{race.name}</Link>
            <ProgressLabel progress={race.progress} />
          </li>
        ))}
      </ul>
    </div>
  );
}

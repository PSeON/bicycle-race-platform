import "./StageLocations.scss";
import type { LocationResult } from "~shared/apiTypes";
import { LocationPanel } from "~/components/LocationPanel";
import { Panel } from "~/components/Panel";
import { StageRoute } from "~/components/StageRoute";

type StageLocationsProps = {
  readonly race: string;
  readonly distanceKm: number;
  readonly locations: readonly LocationResult[];
};

/** The sprints and climbs of a stage, on its route and one by one. */
export function StageLocations({
  race,
  distanceKm,
  locations,
}: StageLocationsProps) {
  return (
    <Panel title="Sprints and climbs">
      <StageRoute distanceKm={distanceKm} locations={locations} />
      <p className="StageLocations-hint">
        S marks a sprint. Climbs go from category 4, the easiest, to 1. The very
        hardest are HC, “hors catégorie”.
      </p>
      {locations.map((location) => (
        <LocationPanel key={location.km} race={race} location={location} />
      ))}
    </Panel>
  );
}

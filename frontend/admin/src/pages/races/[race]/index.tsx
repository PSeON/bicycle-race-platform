import {
  Navigate,
  useLoaderData,
  useLocation,
  useRouteLoaderData,
} from "react-router";
import type { RaceOutput, SeriesListItem } from "~shared/apiTypes";
import { raceRoute } from "~/resultRoutes";
import { RaceDetailsForm } from "~/sections/RaceDetailsForm";
import { RaceStatus } from "~/sections/RaceStatus";
import { useUser } from "~/session";

/** The details of a race and its publishing or progress. Commissaires go to the results. */
export function RaceDetailsPage() {
  const user = useUser();
  const race = useRouteLoaderData<RaceOutput>(raceRoute);
  const seriesChoices = useLoaderData<SeriesListItem[]>();
  const { search } = useLocation();
  if (user.role === "commissaire") {
    return <Navigate to={`results${search}`} replace />;
  }
  if (race === undefined) {
    return null;
  }
  return (
    <>
      <RaceStatus race={race} />
      <RaceDetailsForm
        // Starts again from the saved details after each save.
        key={race.version}
        race={race}
        seriesChoices={seriesChoices}
      />
    </>
  );
}

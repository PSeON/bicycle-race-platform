import { Navigate, useLocation, useRouteLoaderData } from "react-router";
import type { RaceOutput } from "~shared/apiTypes";
import { EmptyState } from "~/components/EmptyState";
import { raceRoute } from "~/resultRoutes";

/** Opens the stage that most likely needs results: the one in progress, or the latest. */
export function ResultsStartPage() {
  const race = useRouteLoaderData<RaceOutput>(raceRoute);
  const { search } = useLocation();
  const stages = race?.stages ?? [];
  const stage =
    stages.find((candidate) => candidate.progress === "in progress") ??
    stages.findLast((candidate) => candidate.progress === "finished") ??
    stages[0];
  if (stage === undefined) {
    return (
      <EmptyState icon="flag" title="No stages yet">
        Results can be recorded once the race has stages.
      </EmptyState>
    );
  }
  return <Navigate to={`${String(stage.number)}${search}`} replace />;
}

import { useLoaderData, useParams, useRouteLoaderData } from "react-router";
import type { RaceOutput, ScoringDefaults } from "~shared/apiTypes";
import { NotFoundPage } from "~/pages/NotFoundPage";
import { raceRoute } from "~/resultRoutes";
import { StageForm } from "~/sections/StageForm";

/** One stage of a race: its day, route and scoring, with its sprints and climbs. */
export function StagePage() {
  const race = useRouteLoaderData<RaceOutput>(raceRoute);
  const defaults = useLoaderData<ScoringDefaults>();
  const id = useParams().stage;
  const stage =
    id === undefined ? null : race?.stages.find((one) => String(one.id) === id);
  if (race === undefined || stage === undefined) {
    return <NotFoundPage />;
  }
  return (
    <StageForm
      // Starts again from the saved stage after each save.
      key={JSON.stringify(stage)}
      race={race}
      stage={stage}
      defaults={defaults}
    />
  );
}

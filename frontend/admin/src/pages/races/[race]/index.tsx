import { Navigate, useLoaderData, useLocation, useRouteLoaderData } from 'react-router';
import type { RaceOutput } from '~shared/apiTypes';
import { canManageRaces } from '~/permissions';
import { raceRoute } from '~/resultRoutes';
import { RaceAccess } from '~/sections/RaceAccess';
import { RaceDetailsForm } from '~/sections/RaceDetailsForm';
import { RaceStatus } from '~/sections/RaceStatus';
import { useUser } from '~/session';
import type { RaceChoices } from '~/setupRoutes';

/** The details of a race, its people, and its publishing or progress. Commissaires go to the results. */
export function RaceDetailsPage() {
  const user = useUser();
  const race = useRouteLoaderData<RaceOutput>(raceRoute);
  const { series, accounts } = useLoaderData<RaceChoices>();
  const { search } = useLocation();
  if (!canManageRaces(user.role)) {
    return <Navigate to={`results${search}`} replace />;
  }
  if (race === undefined) {
    return null;
  }
  return (
    <>
      <RaceStatus race={race} />
      <RaceAccess race={race} accounts={accounts} canChangeOwner={user.role === 'admin'} />
      <RaceDetailsForm
        // Starts again from the saved details after each save.
        key={race.version}
        race={race}
        seriesChoices={series}
      />
    </>
  );
}

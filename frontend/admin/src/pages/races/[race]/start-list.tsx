import { useLoaderData, useRouteLoaderData } from 'react-router';
import type { RaceOutput } from '~shared/apiTypes';
import { StartListView } from '~/components/StartListView';
import { canManageRaces } from '~/permissions';
import { raceRoute } from '~/resultRoutes';
import { StartListForm } from '~/sections/StartListForm';
import { useUser } from '~/session';
import type { Competitors } from '~/setupRoutes';

/** The teams of a race, their riders and start numbers (flow 1, step 4). */
export function StartListPage() {
  const race = useRouteLoaderData<RaceOutput>(raceRoute);
  const competitors = useLoaderData<Competitors>();
  const user = useUser();
  if (race === undefined) {
    return null;
  }
  if (!canManageRaces(user.role)) {
    return <StartListView race={race} />;
  }
  // Starts again from the saved start list after each save.
  return <StartListForm key={race.version} race={race} competitors={competitors} />;
}

import { useLoaderData, useParams } from 'react-router';
import type { ChangesOutput } from '~shared/apiTypes';
import { ChangeLog } from '~/sections/ChangeLog';

/** Who changed what in one race. */
export function RaceChangesPage() {
  const first = useLoaderData<ChangesOutput>();
  const race = useParams().race ?? '';
  return (
    <ChangeLog
      key={first.changes[0]?.id ?? 0}
      first={first}
      path={`/races/${encodeURIComponent(race)}/changes`}
      showsRace={false}
    />
  );
}

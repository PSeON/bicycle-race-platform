import { useLoaderData } from 'react-router';
import type { RaceListItem } from '~shared/apiTypes';
import { PageDescription } from '~/atoms/PageDescription';
import { PageTitle } from '~/atoms/PageTitle';
import { racesDescription } from '~/pageDescriptions';
import { PageBand } from '~/sections/PageBand';
import { RaceGroups } from '~/sections/RaceGroups';

export function RacesPage() {
  const races = useLoaderData<RaceListItem[]>();
  return (
    <>
      <PageTitle>Races</PageTitle>
      <PageDescription>{racesDescription}</PageDescription>
      <PageBand title="Races" />
      <RaceGroups races={races} />
    </>
  );
}

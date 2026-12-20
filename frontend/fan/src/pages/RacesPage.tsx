import { useLoaderData } from "react-router";
import type { RaceListItem } from "~shared/apiTypes";
import { PageTitle } from "~/atoms/PageTitle";
import { PageBand } from "~/sections/PageBand";
import { RaceGroups } from "~/sections/RaceGroups";

export function RacesPage() {
  const races = useLoaderData<RaceListItem[]>();
  return (
    <>
      <PageTitle>Races</PageTitle>
      <PageBand title="Races" />
      <RaceGroups races={races} />
    </>
  );
}

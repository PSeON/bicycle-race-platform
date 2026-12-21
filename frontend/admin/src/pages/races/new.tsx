import { useLoaderData, useLocation } from "react-router";
import type { SeriesListItem } from "~shared/apiTypes";
import { FormArea } from "~/components/FormArea";
import { FormHeader } from "~/components/FormHeader";
import { RaceDetailsForm } from "~/sections/RaceDetailsForm";

/** A new race: its details first. Stages and the start list follow once it is saved. */
export function NewRacePage() {
  const seriesChoices = useLoaderData<SeriesListItem[]>();
  const { search } = useLocation();
  return (
    <FormArea>
      <title>New race · Administration</title>
      <FormHeader
        listTitle="Races"
        listTo={`/races${search}`}
        title="New race"
      />
      <RaceDetailsForm race={null} seriesChoices={seriesChoices} />
    </FormArea>
  );
}

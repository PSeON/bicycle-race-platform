import { Outlet, useLoaderData, useLocation } from "react-router";
import type { RaceOutput } from "~shared/apiTypes";
import { Button } from "~/atoms/Button";
import { Icon } from "~/atoms/Icon";
import { ProgressLabel } from "~/atoms/ProgressLabel";
import { PublicationLabel } from "~/atoms/PublicationLabel";
import { FormArea } from "~/components/FormArea";
import { FormHeader } from "~/components/FormHeader";
import { TabLink } from "~/components/TabLink";
import { Tabs } from "~/components/Tabs";

/** One race: its name and status, and tabs for its parts. */
export function RaceLayout() {
  const race = useLoaderData<RaceOutput>();
  // The list keeps its filter when the user goes back to it.
  const { search } = useLocation();
  return (
    <FormArea>
      <title>{`${race.name} · Administration`}</title>
      <FormHeader
        listTitle="Races"
        listTo={`/races${search}`}
        title={race.name}
        actions={
          race.isPublished && (
            <Button
              isSmall
              look="quiet"
              to={`/races/${race.slug}`}
              reloadDocument
              target="_blank"
            >
              View on fan site
              <Icon name="external" />
            </Button>
          )
        }
        labels={
          race.isPublished ? (
            <ProgressLabel progress={race.progress} />
          ) : (
            <PublicationLabel state="draft" />
          )
        }
      />
      <Tabs label="Parts of the race">
        <TabLink to={`.${search}`} isEnd>
          Details
        </TabLink>
        <TabLink to={`stages${search}`}>Stages</TabLink>
        <TabLink to={`start-list${search}`}>Start list</TabLink>
        <TabLink to={`results${search}`}>Results</TabLink>
        <TabLink to={`changes${search}`}>Change log</TabLink>
      </Tabs>
      <Outlet />
    </FormArea>
  );
}

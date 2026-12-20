import type { RaceAnswer } from "~shared/apiTypes";
import { LeaderList } from "~/components/LeaderList";
import { Panel } from "~/components/Panel";
import { PanelStack } from "~/components/PanelStack";
import { SectionColumns } from "~/components/SectionColumns";
import { SeriesLinks } from "~/components/SeriesLinks";
import { StageList } from "~/components/StageList";
import { TeamList } from "~/components/TeamList";

type RaceOverviewProps = { readonly answer: RaceAnswer };

/** The stages of a race, next to its leaders and teams. */
export function RaceOverview({ answer }: RaceOverviewProps) {
  const { race, stages, standings, teams, series } = answer;
  const others = standings.filter((preview) => preview.kind !== "general");
  return (
    <SectionColumns isSplit>
      <Panel title="Stages">
        <StageList race={race.slug} stages={stages} />
      </Panel>
      <PanelStack>
        {others.length > 0 && (
          <Panel title="Other leaders">
            <LeaderList race={race.slug} standings={others} />
          </Panel>
        )}
        <Panel title="Teams">
          <TeamList race={race.slug} teams={teams} />
        </Panel>
        {series !== null && (
          <Panel title={series.name}>
            <SeriesLinks series={series} />
          </Panel>
        )}
      </PanelStack>
    </SectionColumns>
  );
}

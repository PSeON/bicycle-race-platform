import type { RaceAnswer } from '~shared/apiTypes';
import { LatestResult } from '~/components/LatestResult';
import { Panel } from '~/components/Panel';
import { SectionColumns } from '~/components/SectionColumns';
import { SeriesLinks } from '~/components/SeriesLinks';
import { TeamList } from '~/components/TeamList';

type ClassicOverviewProps = { readonly answer: RaceAnswer };

/** Everything about a one-day race, which has no stages or classifications to show. */
export function ClassicOverview({ answer }: ClassicOverviewProps) {
  const { race, teams, series } = answer;
  return (
    <SectionColumns isSplit>
      <LatestResult answer={answer} />
      <Panel title="Teams">
        <TeamList race={race.slug} teams={teams} />
      </Panel>
      {series !== null && (
        <Panel title={series.name}>
          <SeriesLinks series={series} />
        </Panel>
      )}
    </SectionColumns>
  );
}

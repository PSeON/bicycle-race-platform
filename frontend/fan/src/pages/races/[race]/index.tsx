import { useLoaderData } from 'react-router';
import type { RaceAnswer } from '~shared/apiTypes';
import { PageDescription } from '~/atoms/PageDescription';
import { PageTitle } from '~/atoms/PageTitle';
import { RaceFacts } from '~/components/RaceFacts';
import { RaceLead } from '~/components/RaceLead';
import { StageFacts } from '~/components/StageFacts';
import { describeRace } from '~/pageDescriptions';
import { ClassicOverview } from '~/sections/ClassicOverview';
import { LiveStage } from '~/sections/LiveStage';
import { PageBand } from '~/sections/PageBand';
import { RaceLatest } from '~/sections/RaceLatest';
import { RaceOverview } from '~/sections/RaceOverview';

export function RacePage() {
  const answer = useLoaderData<RaceAnswer>();
  const { race, stages, standings } = answer;
  const isClassic = race.format === 'classic';
  const firstStage = stages[0];
  const liveStage = stages.find(stage => stage.progress === 'in progress');
  const general = standings.find(preview => preview.kind === 'general');

  return (
    <>
      <PageTitle>{race.name}</PageTitle>
      <PageDescription>{describeRace(answer)}</PageDescription>
      <PageBand title={race.name}>
        <RaceFacts answer={answer} />
        {general && <RaceLead race={race.slug} general={general} />}
        {isClassic && firstStage && <StageFacts stage={firstStage} />}
      </PageBand>
      {liveStage && <LiveStage race={race.slug} stage={liveStage} />}
      {isClassic ? (
        <ClassicOverview answer={answer} />
      ) : (
        <>
          <RaceLatest answer={answer} />
          <RaceOverview answer={answer} />
        </>
      )}
    </>
  );
}

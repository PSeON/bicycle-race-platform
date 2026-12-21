import { useLoaderData } from 'react-router';
import type { StandingsAnswer } from '~shared/apiTypes';
import { PageDescription } from '~/atoms/PageDescription';
import { PageTitle } from '~/atoms/PageTitle';
import { classificationExplanations, classificationNames } from '~/labels';
import { describeStandings } from '~/pageDescriptions';
import { ClassificationStandings } from '~/sections/ClassificationStandings';
import { PageBand } from '~/sections/PageBand';

export function StandingsPage() {
  const answer = useLoaderData<StandingsAnswer>();
  const { race, kind, afterStage } = answer;
  const name = `${classificationNames[kind]} classification`;

  return (
    <>
      <PageTitle>{`${name} after stage ${String(afterStage)}, ${race.name}`}</PageTitle>
      <PageDescription>{describeStandings(answer)}</PageDescription>
      <PageBand title={name} race={race}>
        <p>{classificationExplanations[kind]}</p>
      </PageBand>
      <ClassificationStandings answer={answer} />
    </>
  );
}

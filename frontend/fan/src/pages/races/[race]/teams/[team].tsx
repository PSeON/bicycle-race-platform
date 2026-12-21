import { useLoaderData } from 'react-router';
import type { TeamAnswer } from '~shared/apiTypes';
import { PageDescription } from '~/atoms/PageDescription';
import { PageTitle } from '~/atoms/PageTitle';
import { describeTeam } from '~/pageDescriptions';
import { PageBand } from '~/sections/PageBand';
import { TeamLineup } from '~/sections/TeamLineup';

export function TeamPage() {
  const answer = useLoaderData<TeamAnswer>();
  const { race, team, country, riders } = answer;
  return (
    <>
      <PageTitle>{`${team.name}, ${race.name}`}</PageTitle>
      <PageDescription>{describeTeam(answer)}</PageDescription>
      <PageBand title={team.name} race={race}>
        <p>
          {team.code} · {country} · {riders.length} riders
        </p>
      </PageBand>
      <TeamLineup answer={answer} />
    </>
  );
}

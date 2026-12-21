import { useLoaderData } from 'react-router';
import type { RiderAnswer } from '~shared/apiTypes';
import { PageDescription } from '~/atoms/PageDescription';
import { PageTitle } from '~/atoms/PageTitle';
import { RiderFacts } from '~/components/RiderFacts';
import { describeRider } from '~/pageDescriptions';
import { PageBand } from '~/sections/PageBand';
import { RiderResults } from '~/sections/RiderResults';

export function RiderPage() {
  const answer = useLoaderData<RiderAnswer>();
  const { race, rider, age } = answer;
  return (
    <>
      <PageTitle>{`${rider.name}, ${race.name}`}</PageTitle>
      <PageDescription>{describeRider(answer)}</PageDescription>
      <PageBand title={rider.name} race={race}>
        <RiderFacts race={race.slug} rider={rider} age={age} />
      </PageBand>
      <RiderResults answer={answer} />
    </>
  );
}

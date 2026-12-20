import { useLoaderData } from "react-router";
import type { RiderAnswer } from "~shared/apiTypes";
import { PageTitle } from "~/atoms/PageTitle";
import { RiderFacts } from "~/components/RiderFacts";
import { PageBand } from "~/sections/PageBand";
import { RiderResults } from "~/sections/RiderResults";

export function RiderPage() {
  const answer = useLoaderData<RiderAnswer>();
  const { race, rider, age } = answer;
  return (
    <>
      <PageTitle>{`${rider.name}, ${race.name}`}</PageTitle>
      <PageBand title={rider.name} race={race}>
        <RiderFacts race={race.slug} rider={rider} age={age} />
      </PageBand>
      <RiderResults answer={answer} />
    </>
  );
}

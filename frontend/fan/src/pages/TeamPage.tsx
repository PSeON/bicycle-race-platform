import { useLoaderData } from "react-router";
import type { TeamAnswer } from "~shared/apiTypes";
import { PageTitle } from "~/atoms/PageTitle";
import { PageBand } from "~/sections/PageBand";
import { TeamLineup } from "~/sections/TeamLineup";

export function TeamPage() {
  const answer = useLoaderData<TeamAnswer>();
  const { race, team, country, riders } = answer;
  return (
    <>
      <PageTitle>{`${team.name}, ${race.name}`}</PageTitle>
      <PageBand title={team.name} race={race}>
        <p>
          {team.code} · {country} · {riders.length} riders
        </p>
      </PageBand>
      <TeamLineup answer={answer} />
    </>
  );
}

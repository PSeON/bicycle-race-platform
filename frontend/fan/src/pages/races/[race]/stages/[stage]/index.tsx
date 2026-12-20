import { useLoaderData } from "react-router";
import type { StageAnswer } from "~shared/apiTypes";
import { PageTitle } from "~/atoms/PageTitle";
import { ProgressLabel } from "~/atoms/ProgressLabel";
import { StageFacts } from "~/components/StageFacts";
import { StageNeighbours } from "~/components/StageNeighbours";
import { PageBand } from "~/sections/PageBand";
import { StageResults } from "~/sections/StageResults";

export function StagePage() {
  const answer = useLoaderData<StageAnswer>();
  const { race, stage, stageCount } = answer;
  const isClassic = race.format === "classic";
  const cities = `${stage.startCity} – ${stage.finishCity}`;
  const name = `Stage ${String(stage.number)}`;

  return (
    <>
      <PageTitle>
        {isClassic ? `Result, ${race.name}` : `${name}, ${race.name}`}
      </PageTitle>
      <PageBand title={isClassic ? cities : `${name}: ${cities}`} race={race}>
        <ProgressLabel progress={stage.progress} />
        <StageFacts stage={stage} />
        {!isClassic && (
          <StageNeighbours
            race={race.slug}
            stage={stage.number}
            stageCount={stageCount}
          />
        )}
      </PageBand>
      <StageResults answer={answer} />
    </>
  );
}

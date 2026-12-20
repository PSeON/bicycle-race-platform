import type { TeamAnswer } from "~shared/apiTypes";
import { Panel } from "~/components/Panel";
import { SectionColumns } from "~/components/SectionColumns";
import { StatusNote } from "~/components/StatusNote";
import { TeamRiders } from "~/components/TeamRiders";

type TeamLineupProps = { readonly answer: TeamAnswer };

/** All riders of a team and where they stand. */
export function TeamLineup({ answer }: TeamLineupProps) {
  const { race, riders } = answer;
  const afterStage = answer.standingsAfterStage;
  return (
    <SectionColumns>
      <Panel
        title={
          afterStage === null
            ? "Riders"
            : `Riders after stage ${String(afterStage)}`
        }
        note={
          answer.standingsStatus !== null && (
            <StatusNote status={answer.standingsStatus} />
          )
        }
      >
        <TeamRiders
          race={race.slug}
          kinds={race.classifications}
          riders={riders}
        />
      </Panel>
    </SectionColumns>
  );
}

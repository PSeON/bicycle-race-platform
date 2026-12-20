import type { StageSummary } from "~shared/apiTypes";
import { MoreLink } from "~/atoms/MoreLink";
import { ProgressLabel } from "~/atoms/ProgressLabel";
import { Panel } from "~/components/Panel";
import { SectionColumns } from "~/components/SectionColumns";
import { StageFacts } from "~/components/StageFacts";
import { paths } from "~/paths";

type LiveStageProps = { readonly race: string; readonly stage: StageSummary };

/** The stage that is being ridden now. */
export function LiveStage({ race, stage }: LiveStageProps) {
  return (
    <SectionColumns>
      <Panel
        title={`Stage ${String(stage.number)}: ${stage.startCity} – ${stage.finishCity}`}
        note={<ProgressLabel progress="in progress" />}
      >
        <StageFacts stage={stage} />
        <MoreLink to={paths.stage(race, stage.number)}>
          Follow the stage
        </MoreLink>
      </Panel>
    </SectionColumns>
  );
}

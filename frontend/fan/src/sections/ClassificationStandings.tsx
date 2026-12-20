import type { StandingsAnswer } from "~shared/apiTypes";
import { Notice } from "~/atoms/Notice";
import { ClassificationTabs } from "~/components/ClassificationTabs";
import { Panel } from "~/components/Panel";
import { RankingTable } from "~/components/RankingTable";
import { SectionColumns } from "~/components/SectionColumns";
import { StagePicker } from "~/components/StagePicker";
import { StatusNote } from "~/components/StatusNote";
import { isByTime, toStandingsRows } from "~/components/rankingRows";
import { classificationNames } from "~/labels";

type ClassificationStandingsProps = { readonly answer: StandingsAnswer };

/** One classification, with the choice of another one or an earlier stage. */
export function ClassificationStandings({
  answer,
}: ClassificationStandingsProps) {
  const { race, kind, afterStage, status, rows } = answer;
  const stage = String(afterStage);
  return (
    <SectionColumns>
      <ClassificationTabs
        race={race.slug}
        stage={afterStage}
        kinds={race.classifications}
      />
      <StagePicker
        race={race.slug}
        kind={kind}
        stages={answer.stagesWithStandings}
      />
      <Panel
        title={`After stage ${stage}`}
        note={
          status !== null && (
            <StatusNote status={status} changedAt={answer.lastChangedAt} />
          )
        }
      >
        {rows.length > 0 ? (
          <RankingTable
            race={race.slug}
            caption={`${classificationNames[kind]} classification after stage ${stage}`}
            valueName={isByTime(kind) ? "Time" : "Points"}
            rows={toStandingsRows(kind, rows)}
          />
        ) : (
          <Notice title="No standings after this stage">
            <p>They appear once the finish has been recorded.</p>
          </Notice>
        )}
      </Panel>
    </SectionColumns>
  );
}

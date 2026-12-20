import type { StageAnswer } from "~shared/apiTypes";
import { MoreLink } from "~/atoms/MoreLink";
import { Notice } from "~/atoms/Notice";
import { Panel } from "~/components/Panel";
import { RankingTable } from "~/components/RankingTable";
import { StatusNote } from "~/components/StatusNote";
import { toFinishRows } from "~/components/rankingRows";
import { paths } from "~/paths";

type StageFinishProps = { readonly answer: StageAnswer };

/** The complete finish of a stage, or why there is none. */
export function StageFinish({ answer }: StageFinishProps) {
  const { race, stage, finish, lastChangedAt } = answer;
  const isClassic = race.format === "classic";
  return (
    <Panel
      title={isClassic ? "Result" : "Stage result"}
      note={
        stage.resultStatus !== null && (
          <StatusNote status={stage.resultStatus} changedAt={lastChangedAt} />
        )
      }
    >
      {finish.length > 0 ? (
        <RankingTable
          race={race.slug}
          caption="Finish"
          valueName="Time"
          rows={toFinishRows(finish)}
        />
      ) : stage.progress === "cancelled" ? (
        <Notice title="This stage was cancelled">
          <p>It does not count towards any classification.</p>
        </Notice>
      ) : stage.progress === "upcoming" ? (
        <Notice title="This stage has not started">
          <p>Results appear here after the finish.</p>
        </Notice>
      ) : (
        <Notice title="No finish yet">
          <p>
            Sprints and climbs appear as riders pass them, and the result after
            the finish.
          </p>
        </Notice>
      )}
      {!isClassic && finish.length > 0 && (
        <MoreLink to={paths.standings(race.slug, stage.number, "general")}>
          Standings after this stage
        </MoreLink>
      )}
    </Panel>
  );
}

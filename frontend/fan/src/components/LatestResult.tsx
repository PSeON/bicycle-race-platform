import type { RaceAnswer } from "~shared/apiTypes";
import { MoreLink } from "~/atoms/MoreLink";
import { Notice } from "~/atoms/Notice";
import { Panel } from "~/components/Panel";
import { RankingTable } from "~/components/RankingTable";
import { StatusNote } from "~/components/StatusNote";
import { toFinishRows } from "~/components/rankingRows";
import { paths } from "~/paths";

type LatestResultProps = { readonly answer: RaceAnswer };

/** The first riders of the last finish, or of the only one in a classic. */
export function LatestResult({ answer }: LatestResultProps) {
  const { race, latestResult } = answer;
  const isClassic = race.format === "classic";

  if (latestResult === null) {
    return (
      <Panel title={isClassic ? "Result" : "Latest result"}>
        <Notice title="No results yet">
          <p>They appear here after the first finish.</p>
        </Notice>
        {isClassic && (
          <MoreLink to={paths.stage(race.slug, 1)}>
            Route with sprints and climbs
          </MoreLink>
        )}
      </Panel>
    );
  }
  const { stageNumber, status, rows } = latestResult;
  return (
    <Panel
      title={isClassic ? "Result" : `Stage ${String(stageNumber)} result`}
      note={<StatusNote status={status} />}
    >
      <RankingTable
        race={race.slug}
        caption="First riders at the finish"
        valueName="Time"
        rows={toFinishRows(rows)}
      />
      <MoreLink to={paths.stage(race.slug, stageNumber)}>Full result</MoreLink>
    </Panel>
  );
}

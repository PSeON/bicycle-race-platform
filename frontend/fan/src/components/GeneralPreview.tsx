import type { StandingsPreview } from "~shared/apiTypes";
import { JerseyIcon } from "~/atoms/JerseyIcon";
import { MoreLink } from "~/atoms/MoreLink";
import { Panel } from "~/components/Panel";
import { RankingTable } from "~/components/RankingTable";
import { StatusNote } from "~/components/StatusNote";
import { toStandingsRows } from "~/components/rankingRows";
import { paths } from "~/paths";

type GeneralPreviewProps = {
  readonly race: string;
  readonly general: StandingsPreview;
};

/** The first riders of the general classification. */
export function GeneralPreview({ race, general }: GeneralPreviewProps) {
  return (
    <Panel
      title={
        <>
          <JerseyIcon kind="general" />
          General classification
        </>
      }
      note={<StatusNote status={general.status} />}
    >
      <RankingTable
        race={race}
        caption={`General classification after stage ${String(general.afterStage)}`}
        valueName="Time"
        rows={toStandingsRows("general", general.rows)}
      />
      <MoreLink to={paths.standings(race, general.afterStage, "general")}>
        All standings
      </MoreLink>
    </Panel>
  );
}

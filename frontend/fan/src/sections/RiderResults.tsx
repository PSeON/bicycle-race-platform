import "./RiderResults.scss";
import type { RiderAnswer } from "~shared/apiTypes";
import { Notice } from "~/atoms/Notice";
import { Panel } from "~/components/Panel";
import { RiderStages } from "~/components/RiderStages";
import { RiderStandings } from "~/components/RiderStandings";
import { SectionColumns } from "~/components/SectionColumns";
import { StatusNote } from "~/components/StatusNote";
import { describePenalty, outcomeNames } from "~/labels";

type RiderResultsProps = { readonly answer: RiderAnswer };

/** Where a rider stands, and how every stage went. */
export function RiderResults({ answer }: RiderResultsProps) {
  const { race, departure, stages, penalties } = answer;
  const afterStage = answer.standingsAfterStage;
  return (
    <SectionColumns isSplit>
      {departure !== null && (
        <Notice
          title={`${outcomeNames[departure.outcome]} on stage ${String(departure.stageNumber)}`}
        >
          <p>This rider is no longer in the race or its classifications.</p>
        </Notice>
      )}
      {afterStage !== null && answer.standings.length > 0 && (
        <Panel
          title={`After stage ${String(afterStage)}`}
          note={
            answer.standingsStatus !== null && (
              <StatusNote status={answer.standingsStatus} />
            )
          }
        >
          <RiderStandings
            race={race.slug}
            afterStage={afterStage}
            standings={answer.standings}
          />
        </Panel>
      )}
      <Panel title={race.format === "classic" ? "Result" : "Stage results"}>
        {stages.length > 0 ? (
          <RiderStages race={race.slug} stages={stages} />
        ) : (
          <Notice title="No results yet" />
        )}
      </Panel>
      {penalties.length > 0 && (
        <Panel title="Penalties">
          <ul className="RiderResults-penalties">
            {penalties.map(({ stageNumber, type, amount, reason }) => (
              <li key={`${String(stageNumber)} ${type} ${reason}`}>
                Stage {stageNumber}: {describePenalty(type, amount)}. {reason}.
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </SectionColumns>
  );
}

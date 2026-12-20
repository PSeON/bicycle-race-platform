import "./StageResults.scss";
import type { StageAnswer } from "~shared/apiTypes";
import { Panel } from "~/components/Panel";
import { PanelStack } from "~/components/PanelStack";
import { RiderName } from "~/components/RiderName";
import { SectionColumns } from "~/components/SectionColumns";
import { StageFinish } from "~/components/StageFinish";
import { StageLocations } from "~/components/StageLocations";
import { describePenalty, outcomeNames } from "~/labels";

type StageResultsProps = { readonly answer: StageAnswer };

/** The finish, next to everything else that happened on the stage. */
export function StageResults({ answer }: StageResultsProps) {
  const { race, stage, locations, withdrawals, penalties } = answer;
  return (
    <SectionColumns isSplit>
      <StageFinish answer={answer} />
      <PanelStack>
        {locations.length > 0 && (
          <StageLocations
            race={race.slug}
            distanceKm={stage.distanceKm}
            locations={locations}
          />
        )}
        {withdrawals.length > 0 && (
          <Panel title="Out of the race">
            <ul className="StageResults-riders">
              {withdrawals.map(({ rider, outcome }) => (
                <li key={rider.startNumber}>
                  <RiderName
                    race={race.slug}
                    rider={rider}
                    detail={outcomeNames[outcome]}
                  />
                </li>
              ))}
            </ul>
          </Panel>
        )}
        {penalties.length > 0 && (
          <Panel title="Penalties">
            <ul className="StageResults-riders">
              {penalties.map(({ rider, type, amount, reason }) => (
                <li key={`${String(rider.startNumber)} ${type} ${reason}`}>
                  <RiderName
                    race={race.slug}
                    rider={rider}
                    hasTeam={false}
                    detail={`${describePenalty(type, amount)}: ${reason}`}
                  />
                </li>
              ))}
            </ul>
          </Panel>
        )}
      </PanelStack>
    </SectionColumns>
  );
}

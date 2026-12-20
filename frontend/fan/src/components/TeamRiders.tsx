import "./TeamRiders.scss";
import type { ClassificationKind, TeamRider } from "~shared/apiTypes";
import { classNames } from "~shared/classNames";
import { JerseyIcon } from "~/atoms/JerseyIcon";
import { VisuallyHidden } from "~/atoms/VisuallyHidden";
import { RiderName } from "~/components/RiderName";
import { formatScore } from "~/components/rankingRows";
import { classificationNames, outcomeNames } from "~/labels";

type TeamRidersProps = {
  readonly race: string;
  readonly kinds: readonly ClassificationKind[];
  readonly riders: readonly TeamRider[];
};

/** All riders of a team with their places, including those who left the race. */
export function TeamRiders({ race, kinds, riders }: TeamRidersProps) {
  return (
    <div className="TeamRiders">
      <table>
        <caption>
          <VisuallyHidden>Riders and their places</VisuallyHidden>
        </caption>
        <thead>
          <tr>
            <th className="TeamRiders-heading" scope="col">
              Rider
            </th>
            {kinds.map((kind) => (
              <th
                key={kind}
                className={classNames(
                  "TeamRiders-heading",
                  kind !== "general" && "m-extra",
                )}
                scope="col"
              >
                <span className="TeamRiders-kind">
                  <JerseyIcon kind={kind} />
                  {classificationNames[kind]}
                </span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {riders.map(({ rider, age, departure, standings }) => (
            <tr key={rider.startNumber} className="TeamRiders-row">
              <th className="TeamRiders-cell" scope="row">
                <RiderName
                  race={race}
                  rider={rider}
                  hasTeam={false}
                  detail={
                    departure !== null
                      ? `${outcomeNames[departure.outcome]}, stage ${String(departure.stageNumber)}`
                      : age === null
                        ? undefined
                        : `${String(age)} years old`
                  }
                />
              </th>
              {kinds.map((kind) => {
                const standing = standings.find((item) => item.kind === kind);
                return (
                  <td
                    key={kind}
                    className={classNames(
                      "TeamRiders-cell",
                      kind !== "general" && "m-extra",
                    )}
                  >
                    {standing ? (
                      <>
                        <strong>{standing.rank}</strong>{" "}
                        <span className="TeamRiders-score">
                          {formatScore(kind, standing)}
                        </span>
                      </>
                    ) : (
                      <>
                        <span aria-hidden="true">–</span>
                        <VisuallyHidden>Not ranked</VisuallyHidden>
                      </>
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

import "./LocationPanel.scss";
import type { LocationResult } from "~shared/apiTypes";
import { VisuallyHidden } from "~/atoms/VisuallyHidden";
import { RiderName } from "~/components/RiderName";
import { describeClimb, formatDistance } from "~/labels";

type LocationPanelProps = {
  readonly race: string;
  readonly location: LocationResult;
};

/** A sprint or climb, and who won points there. */
export function LocationPanel({ race, location }: LocationPanelProps) {
  const { kind, name, km, climbCategory, rows } = location;
  const hasBonuses = rows.some((row) => row.bonus > 0);
  return (
    <section className="LocationPanel" aria-label={name}>
      <h3>{name}</h3>
      <p className="LocationPanel-facts">
        {climbCategory === null ? "Sprint" : describeClimb(climbCategory)} ·{" "}
        {formatDistance(km)} from the start
      </p>
      {rows.length === 0 ? (
        <p className="LocationPanel-facts">
          Points for the first {location.points.length} riders. No result yet.
        </p>
      ) : (
        <div className="LocationPanel-table">
          <table>
            <caption>
              <VisuallyHidden>
                Points at the {kind === "climb" ? "climb" : "sprint"} {name}
              </VisuallyHidden>
            </caption>
            <thead>
              <tr>
                <th className="LocationPanel-heading" scope="col">
                  <VisuallyHidden>Place</VisuallyHidden>
                </th>
                <th className="LocationPanel-heading" scope="col">
                  Rider
                </th>
                {hasBonuses && (
                  <th className="LocationPanel-heading m-value" scope="col">
                    Bonus
                  </th>
                )}
                <th className="LocationPanel-heading m-value" scope="col">
                  Points
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.rider.startNumber}>
                  <td className="LocationPanel-cell">{row.place}</td>
                  <th className="LocationPanel-cell m-rider" scope="row">
                    <RiderName race={race} rider={row.rider} hasTeam={false} />
                  </th>
                  {hasBonuses && (
                    <td className="LocationPanel-cell m-value">
                      {row.bonus > 0 && `−${String(row.bonus)} s`}
                    </td>
                  )}
                  <td className="LocationPanel-cell m-value">{row.points}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

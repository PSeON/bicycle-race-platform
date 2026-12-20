import "./RankingTable.scss";
import { MovementLabel } from "~/atoms/MovementLabel";
import { VisuallyHidden } from "~/atoms/VisuallyHidden";
import { RiderName } from "~/components/RiderName";
import type { RankingRow } from "~/components/rankingRows";

type RankingTableProps = {
  readonly race: string;
  /** What the table shows, for screen readers. */
  readonly caption: string;
  readonly valueName: string;
  readonly rows: readonly RankingRow[];
};

/** Riders in order, for finishes and classifications. */
export function RankingTable({
  race,
  caption,
  valueName,
  rows,
}: RankingTableProps) {
  return (
    <div className="RankingTable">
      <table>
        <caption>
          <VisuallyHidden>{caption}</VisuallyHidden>
        </caption>
        <thead>
          <tr>
            <th className="RankingTable-heading m-rank" scope="col">
              <abbr title="Position">Pos.</abbr>
            </th>
            <th className="RankingTable-heading" scope="col">
              Rider
            </th>
            <th className="RankingTable-heading m-value" scope="col">
              {valueName}
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.rider.startNumber} className="RankingTable-row">
              <td className="RankingTable-cell m-rank">
                <span className="RankingTable-rank">
                  {row.rank}
                  {row.movement !== undefined && (
                    <MovementLabel places={row.movement} />
                  )}
                </span>
              </td>
              <th className="RankingTable-cell m-rider" scope="row">
                <RiderName race={race} rider={row.rider} detail={row.detail} />
              </th>
              <td className="RankingTable-cell m-value">{row.value}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

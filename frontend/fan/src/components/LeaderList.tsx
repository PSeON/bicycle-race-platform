import './LeaderList.scss';
import type { StandingsPreview } from '~shared/apiTypes';
import { JerseyIcon } from '~/atoms/JerseyIcon';
import { MoreLink } from '~/atoms/MoreLink';
import { RiderName } from '~/components/RiderName';
import { StatusNote } from '~/components/StatusNote';
import { formatScore, isByTime } from '~/components/rankingRows';
import { classificationNames } from '~/labels';
import { paths } from '~/paths';

type LeaderListProps = {
  readonly race: string;
  readonly standings: readonly StandingsPreview[];
};

/** Who wears the jersey of each classification. */
export function LeaderList({ race, standings }: LeaderListProps) {
  return (
    <ul className="LeaderList">
      {standings.map(({ kind, afterStage, status, rows }) => {
        const leader = rows[0];
        return (
          <li key={kind} className="LeaderList-item">
            <div className="LeaderList-top">
              <h3 className="LeaderList-name">
                <JerseyIcon kind={kind} />
                {classificationNames[kind]}
              </h3>
              <StatusNote status={status} />
            </div>
            {leader ? (
              <div className="LeaderList-leader">
                <RiderName race={race} rider={leader.rider} />
                <strong className="LeaderList-score">
                  {formatScore(kind, leader)}
                  {!isByTime(kind) && ' points'}
                </strong>
              </div>
            ) : (
              <p>Nobody has points yet.</p>
            )}
            <MoreLink to={paths.standings(race, afterStage, kind)}>
              {classificationNames[kind]} classification
            </MoreLink>
          </li>
        );
      })}
    </ul>
  );
}

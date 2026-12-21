import './StageRoute.scss';
import type { LocationResult } from '~shared/apiTypes';

type StageRouteProps = {
  readonly distanceKm: number;
  readonly locations: readonly LocationResult[];
};

/**
 * Where the sprints and climbs are between start and finish. It only repeats the list of
 * locations, so screen readers skip it. Heights are unknown, so the road is drawn flat.
 */
export function StageRoute({ distanceKm, locations }: StageRouteProps) {
  return (
    // Positions are percentages, so signs keep their size on every screen.
    <svg className="StageRoute" aria-hidden="true">
      <line className="StageRoute-road" x1="4%" y1={54} x2="96%" y2={54} />
      <line className="StageRoute-line" x1="4%" y1={54} x2="96%" y2={54} />
      {locations.map(({ kind, km, climbCategory }) => {
        const x = `${String(4 + (km / distanceKm) * 92)}%`;
        return (
          <svg key={km} x={x} className="StageRoute-place">
            <text className="StageRoute-sign" y={16}>
              {kind === 'climb' ? climbCategory : 'S'}
            </text>
            {kind === 'climb' ? (
              <path className="StageRoute-climb" d="M-13 45 0 22l13 23Z" />
            ) : (
              <path className="StageRoute-sprint" d="M-8 45V24H8v21Z" />
            )}
          </svg>
        );
      })}
      <circle className="StageRoute-end" cx="4%" cy={54} r={7} />
      <circle className="StageRoute-end" cx="96%" cy={54} r={7} />
    </svg>
  );
}

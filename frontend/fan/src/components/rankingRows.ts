import type {
  ClassificationKind,
  FinishRow,
  RiderLink,
  StandingsRowOutput,
} from "~shared/apiTypes";
import { formatGap, formatTime } from "~shared/formatting/raceTime";

export type RankingRow = {
  readonly rank: number;
  readonly rider: RiderLink;
  readonly value: string;
  readonly detail?: string;
  readonly movement?: number | null;
};

/** Points count up, while times are compared with the leader's. */
export function isByTime(kind: ClassificationKind): boolean {
  return kind === "general" || kind === "youth";
}

/** The leader shows a total time, everyone else a gap (UI-3). */
export function formatScore(
  kind: ClassificationKind,
  { rank, score, gap }: { rank: number; score: number; gap: number },
): string {
  if (!isByTime(kind)) {
    return String(score);
  }
  return rank === 1 ? formatTime(score) : formatGap(gap);
}

export function toFinishRows(finish: readonly FinishRow[]): RankingRow[] {
  return finish.map((row) => ({
    rank: row.position,
    rider: row.rider,
    value: row.position === 1 ? formatTime(row.time) : formatGap(row.gap),
    ...(row.hundredths === null
      ? {}
      : { detail: formatTime(row.time, row.hundredths) }),
  }));
}

export function toStandingsRows(
  kind: ClassificationKind,
  rows: readonly StandingsRowOutput[],
): RankingRow[] {
  // After the first stage nobody could move yet, so there is nothing to show.
  const hasMovement = rows.some((row) => row.movement !== null);
  return rows.map((row) => ({
    rank: row.rank,
    rider: row.rider,
    value: formatScore(kind, row),
    ...(hasMovement ? { movement: row.movement } : {}),
  }));
}

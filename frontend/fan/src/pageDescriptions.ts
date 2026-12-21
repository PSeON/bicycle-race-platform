import type {
  RaceAnswer,
  RiderAnswer,
  StageAnswer,
  StandingsAnswer,
  TeamAnswer,
} from '~shared/apiTypes';
import { formatDay, formatDays } from '~shared/formatting/dates';
import { classificationExplanations, classificationNames, formatDistance } from '~/labels';

// Built from facts that rarely change, not from results: search engines keep a description
// for days, so it must stay true while a race goes on.

export const racesDescription =
  'Stage results, standings and start lists of bicycle races, from one-day classics to multi-stage tours.';

export function describeRace({
  race,
  startDate,
  endDate,
}: Pick<RaceAnswer, 'race' | 'startDate' | 'endDate'>): string {
  const days = formatDays(startDate, endDate);
  return race.format === 'classic'
    ? `${race.name}, a one-day classic on ${days}: route, result and teams.`
    : `${race.name}, ${days}: results and standings of every stage, route and teams.`;
}

export function describeStage({ race, stage }: Pick<StageAnswer, 'race' | 'stage'>): string {
  const name =
    race.format === 'classic' ? race.name : `Stage ${String(stage.number)} of ${race.name}`;
  const route = `${formatDistance(stage.distanceKm)} from ${stage.startCity} to ${stage.finishCity}`;
  return `${name}, ${formatDay(stage.date)}: ${route}. Route, finish order and time gaps.`;
}

export function describeStandings({
  race,
  kind,
  afterStage,
}: Pick<StandingsAnswer, 'race' | 'kind' | 'afterStage'>): string {
  const moment = race.format === 'classic' ? '' : ` after stage ${String(afterStage)}`;
  return `${classificationNames[kind]} classification of ${race.name}${moment}. ${classificationExplanations[kind]}`;
}

export function describeRider({ race, rider }: Pick<RiderAnswer, 'race' | 'rider'>): string {
  return `${rider.name}, number ${String(rider.startNumber)} for ${rider.team.name} in ${race.name}: results and standings.`;
}

export function describeTeam({ race, team }: Pick<TeamAnswer, 'race' | 'team'>): string {
  return `${team.name} (${team.code}) in ${race.name}: riders and their standings.`;
}

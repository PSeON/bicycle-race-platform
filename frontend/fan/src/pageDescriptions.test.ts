import { expect, test } from 'vitest';
import type { RaceHeader, StageSummary } from '~shared/apiTypes';
import {
  describeRace,
  describeRider,
  describeStage,
  describeStandings,
  describeTeam,
} from '~/pageDescriptions';

const tour: RaceHeader = {
  version: 1,
  slug: 'tour-of-example-2026',
  name: 'Tour of Example 2026',
  format: 'stage race',
  progress: 'in progress',
  classifications: ['general'],
};
const classic: RaceHeader = { ...tour, name: 'Example Classic 2026', format: 'classic' };
const stage: StageSummary = {
  number: 4,
  date: '2026-12-18',
  startTime: '2026-12-18T10:00:00Z',
  startCity: 'Konstanz',
  startCountry: 'GER',
  finishCity: 'Zürich',
  finishCountry: 'SUI',
  distanceKm: 148.6,
  type: 'flat',
  progress: 'finished',
  resultStatus: 'official',
};
const team = { slug: 'polderwind', name: 'Polderwind', code: 'PWD' };

test('a stage is described by its number, date and route', () => {
  expect(describeStage({ race: tour, stage })).toBe(
    'Stage 4 of Tour of Example 2026, 18 December 2026: 148.6 km from Konstanz to Zürich. Route, finish order and time gaps.',
  );
});

test('a classic is described without stages', () => {
  const day = { startDate: '2026-12-18', endDate: '2026-12-18' };
  const descriptions = [
    describeRace({ race: classic, ...day }),
    describeStage({ race: classic, stage }),
    describeStandings({ race: classic, kind: 'general', afterStage: 1 }),
  ];
  expect(descriptions[0]).toContain('a one-day classic on 18 December 2026');
  for (const description of descriptions) {
    expect(description).toContain('Example Classic 2026');
    expect(description).not.toMatch(/stage/i);
  }
});

test('standings name the classification and the stage', () => {
  expect(describeStandings({ race: tour, kind: 'points', afterStage: 4 })).toMatch(
    /^Points classification of Tour of Example 2026 after stage 4\. /,
  );
});

test('riders and teams are described within their race', () => {
  const rider = {
    slug: 'daan-hoekzema',
    name: 'Daan Hoekzema',
    nationality: 'NED',
    startNumber: 61,
    team,
  };
  expect(describeRider({ race: tour, rider })).toBe(
    'Daan Hoekzema, number 61 for Polderwind in Tour of Example 2026: results and standings.',
  );
  expect(describeTeam({ race: tour, team })).toBe(
    'Polderwind (PWD) in Tour of Example 2026: riders and their standings.',
  );
});

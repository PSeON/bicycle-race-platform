import { describe, expect, it } from 'vitest';
import type { StageOutput, UserOutput } from '~shared/apiTypes';
import { canSimulate } from '~/simulation';

const demo: UserOutput = {
  name: 'Conrad Vale',
  role: 'commissaire',
  isDemo: true,
  mustChangePassword: false,
};
const nothing = { version: 0, isSimulationRunning: false };

function build(...progress: StageOutput['progress'][]) {
  const stages = progress.map((state, index): StageOutput => ({
    id: index + 1,
    number: index + 1,
    progress: state,
    date: '2026-07-01',
    startTime: '2026-07-01T10:00:00Z',
    startCity: 'Alphaville',
    startCountry: 'FRA',
    finishCity: 'Betatown',
    finishCountry: 'FRA',
    distanceKm: 100,
    type: 'flat',
    finishPoints: [],
    finishBonuses: [],
    locations: [],
    resultStatus: null,
  }));
  return { isPublished: true, stages };
}

function check(race: ReturnType<typeof build>, number: number, results = nothing, user = demo) {
  const stage = race.stages[number - 1];
  return stage !== undefined && canSimulate(user, race, stage, results);
}

describe('canSimulate', () => {
  it('offers the next stage and one that has started, but no later one', () => {
    const race = build('finished', 'cancelled', 'upcoming', 'upcoming');
    expect([1, 2, 3, 4].map(number => check(race, number))).toEqual([false, false, true, false]);
    expect(check(build('in progress'), 1)).toBe(true);
  });

  it('never replaces results or a running simulation', () => {
    const race = build('in progress');
    expect(check(race, 1, { version: 1, isSimulationRunning: false })).toBe(false);
    expect(check(race, 1, { version: 0, isSimulationRunning: true })).toBe(false);
  });

  it('is only for demo commissaires, and never for drafts', () => {
    const race = build('upcoming');
    expect(check(race, 1, nothing, { ...demo, isDemo: false })).toBe(false);
    expect(check(race, 1, nothing, { ...demo, role: 'organiser' })).toBe(false);
    expect(check({ ...race, isPublished: false }, 1)).toBe(false);
  });
});

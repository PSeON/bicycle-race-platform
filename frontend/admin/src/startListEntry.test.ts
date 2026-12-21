import { describe, expect, it } from 'vitest';
import type { RiderListItem, TeamListItem } from '~shared/apiTypes';
import {
  describeStartList,
  placeStartListErrors,
  startListReducer,
  startListToSave,
  type StartListDraft,
} from '~/startListEntry';

const team = (id: number, name: string): TeamListItem => ({
  id,
  name,
  code: name.slice(0, 3).toUpperCase(),
  country: 'SUI',
  slug: name.toLowerCase(),
  riderCount: 0,
  isInPublishedRace: false,
  canChange: true,
});
const rider = (id: number, name: string): RiderListItem => ({
  id,
  name,
  nationality: 'SUI',
  dateOfBirth: '2000-01-01',
  slug: name.toLowerCase(),
  teamName: null,
  isInPublishedRace: false,
  canChange: true,
});
const teams = new Map([
  [1, team(1, 'Alpenglow')],
  [2, team(2, 'Polderwind')],
]);
const riders = new Map([
  [11, rider(11, 'Luca Ambühler')],
  [12, rider(12, 'Reto Zgraggli')],
]);
const empty: StartListDraft = {
  teams: [],
  nextKey: 0,
  serverErrors: new Map(),
};

function build(): StartListDraft {
  let draft = startListReducer(empty, { type: 'addTeam', teamId: 1 });
  draft = startListReducer(draft, { type: 'addTeam', teamId: 2 });
  draft = startListReducer(draft, { type: 'addRider', teamKey: 0 });
  draft = startListReducer(draft, {
    type: 'changeRider',
    key: 2,
    change: { riderId: '11' },
  });
  draft = startListReducer(draft, { type: 'addRider', teamKey: 1 });
  return startListReducer(draft, {
    type: 'changeRider',
    key: 3,
    change: { riderId: '12' },
  });
}

describe('start list entry', () => {
  it('numbers riders by team: 1 for the first, 11 for the second', () => {
    const draft = build();
    expect(draft.teams.map(entry => entry.riders.map(one => one.startNumber))).toEqual([
      ['1'],
      ['11'],
    ]);
    expect(startListToSave(draft)).toEqual({
      teams: [
        { teamId: 1, riders: [{ riderId: 11, startNumber: 1 }] },
        { teamId: 2, riders: [{ riderId: 12, startNumber: 11 }] },
      ],
    });
  });

  it('finds a number or a rider used twice', () => {
    let draft = startListReducer(build(), {
      type: 'changeRider',
      key: 3,
      change: { startNumber: '1', riderId: '11' },
    });
    const described = describeStartList(draft, teams, riders);
    expect(described.teams[1]?.entries[0]).toMatchObject({
      numberProblem: 'No. 1 is already given to Luca Ambühler.',
      riderProblem: 'This rider is already in Alpenglow.',
    });
    expect(described.hasProblems).toBe(true);
    draft = startListReducer(draft, { type: 'removeTeam', key: 1 });
    expect(describeStartList(draft, teams, riders).hasProblems).toBe(false);
  });

  it("puts the server's messages next to the rider", () => {
    const draft = build();
    const { placed, unplaced } = placeStartListErrors(
      {
        'teams.1.riders.0.startNumber': 'Taken.',
        'teams.0.teamId': 'Gone.',
        other: '?',
      },
      draft,
    );
    expect(placed).toEqual(
      new Map([
        ['3.startNumber', 'Taken.'],
        ['0.teamId', 'Gone.'],
      ]),
    );
    expect(unplaced).toEqual(['?']);
    const shown = startListReducer(draft, {
      type: 'showServerErrors',
      errors: placed,
    });
    expect(describeStartList(shown, teams, riders).teams[1]?.entries[0]?.numberProblem).toBe(
      'Taken.',
    );
  });
});

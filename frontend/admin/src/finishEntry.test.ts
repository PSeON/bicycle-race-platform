import { describe, expect, it } from 'vitest';
import type { ResultsOutput } from '~shared/apiTypes';
import {
  describeFinish,
  draftFromResults,
  finishReducer,
  finishToSave,
  placeServerErrors,
  type FinishDraft,
} from '~/finishEntry';
import type { StageRiders } from '~/startList';

const riders: StageRiders = {
  byNumber: new Map(
    [
      [11, 'Luca Ambühler'],
      [21, 'Callum Thornbury'],
      [31, 'Wyatt Hollinger'],
      [41, 'Mateo Quirama'],
      [51, 'Théo Marchandel'],
      [86, 'Sergio Tabares Gil'],
    ].map(([startNumber, name]) => [
      Number(startNumber),
      { startNumber: Number(startNumber), name: String(name), team: 'Team' },
    ]),
  ),
  inRace: new Set([11, 21, 31, 41, 51]),
};

const empty: FinishDraft = {
  rows: [{ id: 0, number: '', time: '' }],
  nextId: 1,
  leaving: new Map(),
  serverErrors: new Map(),
};

/** Types each row as the commissaire would: number, then time. */
function typeRows(rows: [string, string][], start = empty): FinishDraft {
  let draft = start;
  for (const [number, time] of rows) {
    const id = draft.rows.at(-1)?.id ?? 0;
    draft = finishReducer(draft, { type: 'setNumber', id, text: number });
    draft = finishReducer(draft, { type: 'setTime', id, text: time });
  }
  return draft;
}

const options = { allowHundredths: false, showMissing: false };

describe('finishReducer', () => {
  it('always keeps one empty row ready at the end', () => {
    const draft = typeRows([['11', '5:00:00']]);
    expect(draft.rows.map(row => row.number)).toEqual(['11', '']);
    const cleared = finishReducer(draft, {
      type: 'setNumber',
      id: 0,
      text: '',
    });
    const again = finishReducer(cleared, { type: 'setTime', id: 0, text: '' });
    expect(again.rows).toHaveLength(1);
  });

  it('moves riders but leaves the times in order, never below the empty row', () => {
    const draft = typeRows([
      ['11', '5:00:00'],
      ['21', '+5'],
    ]);
    const moved = finishReducer(draft, { type: 'move', id: 0, step: 1 });
    expect(moved.rows.map(row => row.number)).toEqual(['21', '11', '']);
    expect(moved.rows.map(row => row.time)).toEqual(['5:00:00', '+5', '']);
    const stuck = finishReducer(moved, { type: 'move', id: 1, step: 1 });
    expect(stuck.rows.map(row => row.number)).toEqual(['21', '11', '']);
  });
});

describe('describeFinish', () => {
  it('finds a time before the time of the winner (INT-3)', () => {
    const draft = typeRows([
      ['11', '5:00:10'],
      ['21', '5:00:02'],
    ]);
    const summary = describeFinish(draft, riders, options);
    expect(summary.rows[1]?.timeProblem).toBe('This time is before the time of the winner.');
    expect(summary.hasProblems).toBe(true);
  });

  it('accepts the time of an earlier group for a rider held up near the finish', () => {
    const draft = typeRows([
      ['11', '5:00:00'],
      ['21', '+1:00'],
      ['31', '5:00:00'],
    ]);
    const summary = describeFinish(draft, riders, options);
    expect(summary.rows.map(row => row.gap)).toEqual([0, 60, 0, null]);
    expect(summary.hasProblems).toBe(false);
  });

  it('keeps a time trial in the order of its times, down to the hundredth', () => {
    const draft = typeRows([
      ['11', '30:00.10'],
      ['21', '30:05.40'],
      ['31', '30:05.39'],
    ]);
    const { rows } = describeFinish(draft, riders, { ...options, allowHundredths: true });
    expect(rows.map(row => row.timeProblem)).toEqual([
      null,
      null,
      'This time is before the time of the rider above.',
      null,
    ]);
  });

  it('works out times, gaps and same-time groups', () => {
    const draft = typeRows([
      ['11', '5:00:00'],
      ['21', '='],
      ['31', '=5:00:02'],
      ['51', '+1:00'],
      ['41', '5:01:05'],
    ]);
    const { rows } = describeFinish(draft, riders, options);
    expect(rows.map(row => row.gap)).toEqual([0, 0, 0, 60, 65, null]);
    expect(rows.map(row => row.group)).toEqual(['start', 'middle', 'end', 'none', 'none', 'none']);
    // Wyatt Hollinger keeps his own recorded time but gets the group's.
    expect(rows[2]?.time).toEqual({
      recorded: { seconds: 18002, hundredths: null },
      awarded: 18000,
    });
    expect(rows[0]?.rider?.name).toBe('Luca Ambühler');
  });

  it('explains impossible numbers at once (INT-3)', () => {
    const draft = typeRows([
      ['11', '5:00:00'],
      ['11', '='],
      ['99', '='],
      ['86', '='],
    ]);
    const { rows, hasProblems } = describeFinish(draft, riders, options);
    expect(rows.map(row => row.numberProblem)).toEqual([
      null,
      'No. 11 is already in position 1.',
      'No. 99 is not on the start list.',
      'No. 86, Sergio Tabares Gil, left the race before this stage.',
      null,
    ]);
    expect(hasProblems).toBe(true);
  });

  it("asks for the winner's full time", () => {
    const draft = typeRows([['11', '+3']]);
    expect(describeFinish(draft, riders, options).rows[0]?.timeProblem).toBe(
      'The winner needs a full time, such as 4:12:08.',
    );
  });

  it('marks a missing time only once the user tries to save', () => {
    const draft = finishReducer(empty, {
      type: 'setNumber',
      id: 0,
      text: '11',
    });
    expect(describeFinish(draft, riders, options).rows[0]?.timeProblem).toBeNull();
    expect(
      describeFinish(draft, riders, { ...options, showMissing: true }).rows[0]?.timeProblem,
    ).toBe('Type a time, a gap such as +33, or = for the same time.');
  });

  it('lists the riders who still need an outcome', () => {
    let draft = typeRows([
      ['11', '5:00:00'],
      ['21', '='],
    ]);
    draft = finishReducer(draft, {
      type: 'setLeaving',
      startNumber: 41,
      outcome: 'abandoned',
    });
    const summary = describeFinish(draft, riders, options);
    expect(summary.others.map(other => other.rider.startNumber)).toEqual([31, 41, 51]);
    expect(summary.withoutOutcome.map(rider => rider.startNumber)).toEqual([31, 51]);
  });
});

describe('finishToSave', () => {
  it('sends positions, both times and the other outcomes', () => {
    let draft = typeRows([
      ['11', '5:00:00'],
      ['21', '=5:00:01'],
      ['31', '+5'],
    ]);
    draft = finishReducer(draft, {
      type: 'setLeaving',
      startNumber: 41,
      outcome: 'abandoned',
    });
    draft = finishReducer(draft, {
      type: 'setLeaving',
      startNumber: 51,
      outcome: 'outside time limit',
    });
    const save = finishToSave(describeFinish(draft, riders, options), false);
    expect(save?.outcomes).toEqual([
      {
        startNumber: 11,
        outcome: 'finished',
        position: 1,
        recordedTime: 18000,
        awardedTime: 18000,
        hundredths: null,
      },
      {
        startNumber: 21,
        outcome: 'finished',
        position: 2,
        recordedTime: 18001,
        awardedTime: 18000,
        hundredths: null,
      },
      {
        startNumber: 31,
        outcome: 'finished',
        position: 3,
        recordedTime: 18005,
        awardedTime: 18005,
        hundredths: null,
      },
      { startNumber: 41, outcome: 'abandoned' },
      { startNumber: 51, outcome: 'outside time limit' },
    ]);
  });

  it('sends nothing while a rider has no outcome', () => {
    const draft = typeRows([['11', '5:00:00']]);
    expect(finishToSave(describeFinish(draft, riders, options), false)).toBeNull();
  });

  it('keeps hundredths only in time trials', () => {
    let draft = typeRows([['11', '28:14.36']]);
    for (const startNumber of [21, 31, 41, 51]) {
      draft = finishReducer(draft, {
        type: 'setLeaving',
        startNumber,
        outcome: 'did not start',
      });
    }
    const timeTrial = { allowHundredths: true, showMissing: false };
    expect(finishToSave(describeFinish(draft, riders, timeTrial), true)?.outcomes[0]).toMatchObject(
      {
        recordedTime: 1694,
        hundredths: 36,
      },
    );
  });
});

describe('saved results', () => {
  it('show again as they were typed', () => {
    const results: ResultsOutput = {
      version: 3,
      isSimulationRunning: false,
      status: 'provisional',
      lastChangedAt: null,
      isFinishRecorded: true,
      ridersInRace: [11, 21, 31, 41],
      outcomes: [
        {
          startNumber: 21,
          outcome: 'finished',
          position: 2,
          recordedTime: 18000,
          awardedTime: 18000,
        },
        {
          startNumber: 11,
          outcome: 'finished',
          position: 1,
          recordedTime: 18000,
          awardedTime: 18000,
        },
        {
          startNumber: 31,
          outcome: 'finished',
          position: 3,
          recordedTime: 18003,
          awardedTime: 18000,
        },
        { startNumber: 41, outcome: 'abandoned' },
      ],
      passages: [],
      penalties: [],
    };
    const draft = draftFromResults(results);
    expect(draft.rows.map(row => [row.number, row.time])).toEqual([
      ['11', '5:00:00'],
      ['21', '='],
      ['31', '=5:00:03'],
      ['', ''],
    ]);
    expect(draft.leaving.get(41)).toBe('abandoned');
  });
});

describe('placeServerErrors', () => {
  it('puts each message next to its row or rider', () => {
    const { placed, unplaced } = placeServerErrors(
      {
        'outcomes.0.startNumber': 'Already used.',
        'outcomes.1.outcome': 'Placed at a sprint.',
        outcomes: 'Something else.',
      },
      [
        { kind: 'row', id: 4 },
        { kind: 'rider', startNumber: 41 },
      ],
    );
    expect([...placed]).toEqual([
      ['row-4', 'Already used.'],
      ['rider-41', 'Placed at a sprint.'],
    ]);
    expect(unplaced).toEqual(['Something else.']);
  });
});

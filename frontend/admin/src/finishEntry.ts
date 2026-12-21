import type { OutcomeMessage, ResultsOutput } from '~shared/apiTypes';
import { formatTime } from '~shared/formatting/raceTime';
import {
  keepOneEmptyRow,
  moveRow,
  readErrorPath,
  removeRow,
  updateRow,
  type Rows,
} from '~/entryRows';
import { parseTimeEntry, type ClockTime } from '~/raceTimes';
import { checkStartNumber, type StageRiders, type StartListRider } from '~/startList';

/** How a rider who is not in the finish order left the race. */
export type LeavingOutcome = Exclude<OutcomeMessage['outcome'], 'finished'>;

export type FinishRow = {
  readonly id: number;
  readonly number: string;
  readonly time: string;
};

export type FinishDraft = Rows<FinishRow> & {
  /** Outcomes of riders who are not in the finish order, by start number. */
  readonly leaving: ReadonlyMap<number, LeavingOutcome>;
  /** Messages from the server, by row id or start number, until the row is changed. */
  readonly serverErrors: ReadonlyMap<string, string>;
};

export type FinishAction =
  | { readonly type: 'setNumber'; readonly id: number; readonly text: string }
  | { readonly type: 'setTime'; readonly id: number; readonly text: string }
  | { readonly type: 'remove'; readonly id: number }
  | { readonly type: 'move'; readonly id: number; readonly step: -1 | 1 }
  | {
      readonly type: 'setLeaving';
      readonly startNumber: number;
      readonly outcome: LeavingOutcome | null;
    }
  | {
      readonly type: 'showServerErrors';
      readonly errors: ReadonlyMap<string, string>;
    }
  | { readonly type: 'reset'; readonly draft: FinishDraft };

const isEmpty = (row: FinishRow) => row.number.trim() === '' && row.time.trim() === '';
const makeEmpty = (id: number): FinishRow => ({ id, number: '', time: '' });

export function finishReducer(draft: FinishDraft, action: FinishAction): FinishDraft {
  switch (action.type) {
    case 'setNumber':
    case 'setTime': {
      const change = action.type === 'setNumber' ? { number: action.text } : { time: action.text };
      const serverErrors = new Map(draft.serverErrors);
      serverErrors.delete(`row-${String(action.id)}`);
      return {
        ...draft,
        ...keepOneEmptyRow(
          {
            rows: updateRow(draft.rows, action.id, change),
            nextId: draft.nextId,
          },
          isEmpty,
          makeEmpty,
        ),
        serverErrors,
      };
    }
    case 'remove':
      return {
        ...draft,
        ...keepOneEmptyRow(
          { rows: removeRow(draft.rows, action.id), nextId: draft.nextId },
          isEmpty,
          makeEmpty,
        ),
      };
    case 'move': {
      // Times are typed in the order of the line, so only the riders change places.
      const moved = moveRow(draft.rows, action.id, action.step);
      const rows = draft.rows.map((row, index) => {
        const number = moved[index]?.number ?? row.number;
        return number === row.number ? row : { ...row, number };
      });
      return { ...draft, rows };
    }
    case 'setLeaving': {
      const leaving = new Map(draft.leaving);
      if (action.outcome === null) {
        leaving.delete(action.startNumber);
      } else {
        leaving.set(action.startNumber, action.outcome);
      }
      const serverErrors = new Map(draft.serverErrors);
      serverErrors.delete(`rider-${String(action.startNumber)}`);
      return { ...draft, leaving, serverErrors };
    }
    case 'showServerErrors':
      return { ...draft, serverErrors: action.errors };
    case 'reset':
      return action.draft;
    default: {
      const unknown: never = action;
      throw new Error(`Unknown action ${JSON.stringify(unknown)}`);
    }
  }
}

/** The form as the saved results are: the finish order with times, and the others' outcomes. */
export function draftFromResults(results: ResultsOutput): FinishDraft {
  const finished = results.outcomes
    .filter(outcome => outcome.outcome === 'finished')
    .sort((a, b) => (a.position ?? 0) - (b.position ?? 0));
  const rows: FinishRow[] = finished.map((outcome, index) => ({
    id: index,
    number: String(outcome.startNumber),
    time: describeSavedTime(outcome, finished[index - 1]),
  }));
  const leaving = new Map<number, LeavingOutcome>();
  for (const outcome of results.outcomes) {
    if (outcome.outcome !== 'finished') {
      leaving.set(outcome.startNumber, outcome.outcome);
    }
  }
  return {
    ...keepOneEmptyRow({ rows, nextId: rows.length }, isEmpty, makeEmpty),
    leaving,
    serverErrors: new Map(),
  };
}

function describeSavedTime(outcome: OutcomeMessage, above: OutcomeMessage | undefined): string {
  const recorded = outcome.recordedTime ?? outcome.awardedTime ?? 0;
  const own = formatTime(recorded, outcome.hundredths);
  if (above === undefined || outcome.awardedTime !== above.awardedTime) {
    return own;
  }
  const aboveRecorded = above.recordedTime ?? above.awardedTime ?? 0;
  const isSameRecorded =
    recorded === aboveRecorded && (outcome.hundredths ?? null) === (above.hundredths ?? null);
  return isSameRecorded ? '=' : `=${own}`;
}

/** Where a row sits in a same-time group, for the bracket beside it. */
export type GroupPlace = 'none' | 'start' | 'middle' | 'end';

export type DescribedRow = {
  readonly row: FinishRow;
  readonly position: number;
  readonly rider: StartListRider | null;
  readonly numberProblem: string | null;
  readonly timeProblem: string | null;
  readonly time: {
    readonly recorded: ClockTime;
    readonly awarded: number;
  } | null;
  /** Behind the winner, by awarded time. */
  readonly gap: number | null;
  readonly group: GroupPlace;
};

export type FinishSummary = {
  readonly rows: readonly DescribedRow[];
  /** Riders still in the race who are not in the finish order, with their outcome if chosen. */
  readonly others: readonly {
    readonly rider: StartListRider;
    readonly outcome: LeavingOutcome | null;
    readonly problem: string | null;
  }[];
  readonly withoutOutcome: readonly StartListRider[];
  readonly hasProblems: boolean;
};

/**
 * Works out positions, times, gaps, groups and problems from what was typed. Missing times are
 * problems only once the user tried to save, so a row being typed is not marked as wrong.
 */
export function describeFinish(
  draft: FinishDraft,
  riders: StageRiders,
  { allowHundredths, showMissing }: { allowHundredths: boolean; showMissing: boolean },
): FinishSummary {
  const seen = new Map<number, number>();
  const described: DescribedRow[] = [];
  let winner: number | null = null;
  draft.rows.forEach((row, index) => {
    const position = index + 1;
    const isLast = index === draft.rows.length - 1;
    const check = checkStartNumber(row.number, riders);
    let numberProblem: string | null = null;
    let rider: StartListRider | null = null;
    if (check.kind === 'problem') {
      numberProblem = check.message;
    } else if (check.kind === 'rider') {
      const earlier = seen.get(check.rider.startNumber);
      if (earlier === undefined) {
        seen.set(check.rider.startNumber, position);
        rider = check.rider;
      } else {
        numberProblem = `No. ${String(check.rider.startNumber)} is already in position ${String(earlier)}.`;
      }
    } else if (!isLast && (showMissing || row.time.trim() !== '')) {
      numberProblem = 'Type the start number of this position.';
    }

    const above = described.at(-1);
    const entry = parseTimeEntry(row.time, allowHundredths);
    let timeProblem: string | null = null;
    let time: DescribedRow['time'] = null;
    switch (entry.kind) {
      case 'empty':
        if (showMissing && check.kind !== 'empty') {
          timeProblem = 'Type a time, a gap such as +33, or = for the same time.';
        }
        break;
      case 'invalid':
        timeProblem = entry.message;
        break;
      case 'time':
        time = { recorded: entry.time, awarded: entry.time.seconds };
        break;
      case 'gap':
        if (index === 0) {
          timeProblem = 'The winner needs a full time, such as 4:12:08.';
        } else if (winner !== null) {
          const seconds = winner + entry.seconds;
          time = { recorded: { seconds, hundredths: null }, awarded: seconds };
        }
        break;
      case 'same':
        if (index === 0) {
          timeProblem = 'The winner needs a full time, such as 4:12:08.';
        } else if (above?.time) {
          time = {
            recorded: entry.time ?? above.time.recorded,
            awarded: above.time.awarded,
          };
        }
        break;
      default: {
        const unknown: never = entry;
        throw new Error(`Unknown time ${JSON.stringify(unknown)}`);
      }
    }
    if (index === 0 && time !== null) {
      winner = time.awarded;
    }
    // In a time trial the times decide the order. On other stages a rider held up near the finish
    // can get the time of an earlier group, but nobody is faster than the winner.
    const ahead = allowHundredths ? above?.time : described[0]?.time;
    if (timeProblem === null && time !== null && ahead && isFaster(time, ahead)) {
      timeProblem = allowHundredths
        ? 'This time is before the time of the rider above.'
        : 'This time is before the time of the winner.';
    }
    const serverProblem = draft.serverErrors.get(`row-${String(row.id)}`) ?? null;
    described.push({
      row,
      position,
      rider,
      numberProblem: numberProblem ?? (timeProblem === null ? serverProblem : null),
      timeProblem,
      time,
      gap: time !== null && winner !== null ? time.awarded - winner : null,
      group: 'none',
    });
  });

  // A row typed with "=" joins the group of the row above.
  const isSame = described.map(
    item => parseTimeEntry(item.row.time, allowHundredths).kind === 'same',
  );
  const rows = described.map((item, index): DescribedRow => {
    const joinsAbove = isSame[index] === true;
    const joinedBelow = isSame[index + 1] === true;
    const group: GroupPlace =
      joinsAbove && joinedBelow ? 'middle' : joinsAbove ? 'end' : joinedBelow ? 'start' : 'none';
    return { ...item, group };
  });

  const others = [...riders.inRace]
    .filter(startNumber => !seen.has(startNumber))
    .sort((a, b) => a - b)
    .flatMap(startNumber => {
      const rider = riders.byNumber.get(startNumber);
      return rider === undefined
        ? []
        : [
            {
              rider,
              outcome: draft.leaving.get(startNumber) ?? null,
              problem: draft.serverErrors.get(`rider-${String(startNumber)}`) ?? null,
            },
          ];
    });
  const withoutOutcome = others.filter(other => other.outcome === null).map(other => other.rider);
  const hasProblems =
    rows.some(item => item.numberProblem !== null || item.timeProblem !== null) ||
    others.some(other => other.problem !== null);
  return { rows, others, withoutOutcome, hasProblems };
}

type FinishTime = NonNullable<DescribedRow['time']>;

function isFaster(time: FinishTime, other: FinishTime): boolean {
  if (time.awarded !== other.awarded) {
    return time.awarded < other.awarded;
  }
  const { hundredths } = time.recorded;
  const otherHundredths = other.recorded.hundredths;
  return hundredths !== null && otherHundredths !== null && hundredths < otherHundredths;
}

/** Where each outcome of a save came from, to put the server's messages in place. */
export type OutcomeSource =
  | { readonly kind: 'row'; readonly id: number }
  | { readonly kind: 'rider'; readonly startNumber: number };

/** The finish to send, or null while something must still be fixed. */
export function finishToSave(
  summary: FinishSummary,
  allowHundredths: boolean,
): {
  readonly outcomes: OutcomeMessage[];
  readonly sources: OutcomeSource[];
} | null {
  if (summary.hasProblems || summary.withoutOutcome.length > 0) {
    return null;
  }
  const outcomes: OutcomeMessage[] = [];
  const sources: OutcomeSource[] = [];
  for (const item of summary.rows) {
    if (item.rider === null) {
      continue;
    }
    if (item.time === null) {
      return null;
    }
    outcomes.push({
      startNumber: item.rider.startNumber,
      outcome: 'finished',
      position: outcomes.length + 1,
      recordedTime: item.time.recorded.seconds,
      awardedTime: item.time.awarded,
      hundredths: allowHundredths ? item.time.recorded.hundredths : null,
    });
    sources.push({ kind: 'row', id: item.row.id });
  }
  for (const other of summary.others) {
    if (other.outcome !== null) {
      outcomes.push({
        startNumber: other.rider.startNumber,
        outcome: other.outcome,
      });
      sources.push({ kind: 'rider', startNumber: other.rider.startNumber });
    }
  }
  return { outcomes, sources };
}

/** Puts the server's messages next to the rows they concern. Returns those that fit nowhere. */
export function placeServerErrors(
  fields: Readonly<Record<string, string>>,
  sources: readonly OutcomeSource[],
): { readonly placed: Map<string, string>; readonly unplaced: string[] } {
  const placed = new Map<string, string>();
  const unplaced: string[] = [];
  for (const [path, message] of Object.entries(fields)) {
    const location = readErrorPath(path, 'outcomes');
    const source = location === null ? undefined : sources[location.index];
    if (source === undefined) {
      unplaced.push(message);
    } else if (source.kind === 'row') {
      placed.set(`row-${String(source.id)}`, message);
    } else {
      placed.set(`rider-${String(source.startNumber)}`, message);
    }
  }
  return { placed, unplaced };
}

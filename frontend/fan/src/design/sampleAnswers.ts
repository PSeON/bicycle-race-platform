import type {
  ClassificationKind,
  ClimbCategory,
  FinishRow,
  LocationResult,
  Outcome,
  PenaltyRow,
  RaceAnswer,
  RaceListItem,
  ResultStatus,
  RiderAnswer,
  StageAnswer,
  StandingsAnswer,
  StandingsRowOutput,
  TeamAnswer,
} from '~shared/apiTypes';
import { getSampleRider } from '~/design/sampleRiders';
import { NotFoundError } from '~/notFoundError';

// Taken from the seed data, shortened to the first riders of each list.

type SampleStage = {
  /** Start number, time in seconds and, in a time trial, hundredths. */
  readonly finish: readonly (readonly [number, number, number?])[];
  /** Start numbers in order, for each sprint and climb. */
  readonly winners: readonly (readonly number[])[];
  readonly withdrawals: readonly (readonly [number, Outcome])[];
  readonly penalties: readonly (Omit<PenaltyRow, 'rider'> & {
    readonly rider: number;
  })[];
  readonly changedAt: string;
};

const races: RaceListItem[] = [
  {
    slug: 'tour-of-the-three-lakes-2026',
    name: 'Tour of the Three Lakes 2026',
    startDate: '2026-12-15',
    endDate: '2026-12-23',
    progress: 'in progress',
    format: 'stage race',
    countries: ['GER', 'SUI', 'ITA'],
    leader: { name: 'Daan Hoekzema', afterStage: 5, status: 'provisional' },
  },
  {
    slug: 'harbour-classic-2027',
    name: 'Harbour Classic 2027',
    startDate: '2027-11-07',
    endDate: '2027-11-07',
    progress: 'upcoming',
    format: 'classic',
    countries: ['BEL', 'NED'],
    leader: null,
  },
  {
    slug: 'harbour-classic-2026',
    name: 'Harbour Classic 2026',
    startDate: '2026-11-08',
    endDate: '2026-11-08',
    progress: 'finished',
    format: 'classic',
    countries: ['BEL', 'NED'],
    leader: { name: 'Lars Roelandtse', afterStage: 1, status: 'official' },
  },
];

const tour: Omit<RaceAnswer, 'standings' | 'latestResult'> = {
  race: {
    version: 46,
    slug: 'tour-of-the-three-lakes-2026',
    name: 'Tour of the Three Lakes 2026',
    format: 'stage race',
    progress: 'in progress',
    classifications: ['general', 'points', 'mountains', 'youth'],
  },
  startDate: '2026-12-15',
  endDate: '2026-12-23',
  countries: ['GER', 'SUI', 'ITA'],
  series: null,
  stages: [
    {
      number: 1,
      date: '2026-12-15',
      startTime: '2026-12-15T10:00:00Z',
      startCity: 'Konstanz',
      startCountry: 'GER',
      finishCity: 'Zürich',
      finishCountry: 'SUI',
      distanceKm: 148.6,
      type: 'flat',
      progress: 'finished',
      resultStatus: 'official',
    },
    {
      number: 2,
      date: '2026-12-16',
      startTime: '2026-12-16T10:00:00Z',
      startCity: 'Zürich',
      startCountry: 'SUI',
      finishCity: 'Luzern',
      finishCountry: 'SUI',
      distanceKm: 162.3,
      type: 'hilly',
      progress: 'finished',
      resultStatus: 'official, corrected',
    },
    {
      number: 3,
      date: '2026-12-17',
      startTime: '2026-12-17T10:00:00Z',
      startCity: 'Luzern',
      startCountry: 'SUI',
      finishCity: 'Stans',
      finishCountry: 'SUI',
      distanceKm: 24.5,
      type: 'individual time trial',
      progress: 'finished',
      resultStatus: 'official',
    },
    {
      number: 4,
      date: '2026-12-18',
      startTime: '2026-12-18T10:00:00Z',
      startCity: 'Stans',
      startCountry: 'SUI',
      finishCity: 'Bern',
      finishCountry: 'SUI',
      distanceKm: 171.8,
      type: 'flat',
      progress: 'finished',
      resultStatus: 'official',
    },
    {
      number: 5,
      date: '2026-12-19',
      startTime: '2026-12-19T10:00:00Z',
      startCity: 'Interlaken',
      startCountry: 'SUI',
      finishCity: 'Brig',
      finishCountry: 'SUI',
      distanceKm: 132.4,
      type: 'mountain',
      progress: 'finished',
      resultStatus: 'provisional',
    },
    {
      number: 6,
      date: '2026-12-21',
      startTime: '2026-12-21T10:00:00Z',
      startCity: 'Locarno',
      startCountry: 'SUI',
      finishCity: 'Como',
      finishCountry: 'ITA',
      distanceKm: 139.2,
      type: 'hilly',
      progress: 'upcoming',
      resultStatus: null,
    },
    {
      number: 7,
      date: '2026-12-22',
      startTime: '2026-12-22T10:00:00Z',
      startCity: 'Como',
      startCountry: 'ITA',
      finishCity: 'Livigno',
      finishCountry: 'ITA',
      distanceKm: 178.2,
      type: 'mountain',
      progress: 'upcoming',
      resultStatus: null,
    },
    {
      number: 8,
      date: '2026-12-23',
      startTime: '2026-12-23T10:00:00Z',
      startCity: 'Lecco',
      startCountry: 'ITA',
      finishCity: 'Milano',
      finishCountry: 'ITA',
      distanceKm: 143.7,
      type: 'flat',
      progress: 'upcoming',
      resultStatus: null,
    },
  ],
  currentStage: 5,
  teams: [
    {
      slug: 'alpenglow-cycling',
      name: 'Alpenglow Cycling',
      code: 'ALP',
      country: 'SUI',
      riderCount: 7,
    },
    {
      slug: 'andes-unidos',
      name: 'Andes Unidos',
      code: 'AND',
      country: 'COL',
      riderCount: 7,
    },
    {
      slug: 'bluewater-racing',
      name: 'Bluewater Racing',
      code: 'BWR',
      country: 'GBR',
      riderCount: 7,
    },
    {
      slug: 'cascade-collective',
      name: 'Cascade Collective',
      code: 'CAS',
      country: 'USA',
      riderCount: 7,
    },
    {
      slug: 'cordillera-pro',
      name: 'Cordillera Pro',
      code: 'COR',
      country: 'ESP',
      riderCount: 7,
    },
    {
      slug: 'kestrel-arden',
      name: 'Kestrel Arden',
      code: 'KES',
      country: 'BEL',
      riderCount: 7,
    },
    {
      slug: 'nordlys-cycling',
      name: 'Nordlys Cycling',
      code: 'NOR',
      country: 'NOR',
      riderCount: 7,
    },
    {
      slug: 'polderwind',
      name: 'Polderwind',
      code: 'PLD',
      country: 'NED',
      riderCount: 7,
    },
    {
      slug: 'redgum-cycling',
      name: 'Redgum Cycling',
      code: 'RGM',
      country: 'AUS',
      riderCount: 7,
    },
    {
      slug: 'team-falkenstein',
      name: 'Team Falkenstein',
      code: 'FAL',
      country: 'GER',
      riderCount: 7,
    },
    {
      slug: 'valmora',
      name: 'Valmora',
      code: 'VAL',
      country: 'ITA',
      riderCount: 7,
    },
    {
      slug: 'equipe-rocheverte',
      name: 'Équipe Rocheverte',
      code: 'RVT',
      country: 'FRA',
      riderCount: 7,
    },
  ],
};

const classic: Omit<RaceAnswer, 'latestResult'> = {
  race: {
    version: 15,
    slug: 'harbour-classic-2026',
    name: 'Harbour Classic 2026',
    format: 'classic',
    progress: 'finished',
    classifications: [],
  },
  startDate: '2026-11-08',
  endDate: '2026-11-08',
  countries: ['BEL', 'NED'],
  series: {
    name: 'Harbour Classic',
    description: 'A one-day race along the North Sea coast, held every year on a Sunday.',
    otherRaces: [
      {
        slug: 'harbour-classic-2027',
        name: 'Harbour Classic 2027',
        startDate: '2027-11-07',
        endDate: '2027-11-07',
        progress: 'upcoming',
      },
    ],
  },
  stages: [
    {
      number: 1,
      date: '2026-11-08',
      startTime: '2026-11-08T10:00:00Z',
      startCity: 'Oostende',
      startCountry: 'BEL',
      finishCity: 'Vlissingen',
      finishCountry: 'NED',
      distanceKm: 214.6,
      type: 'hilly',
      progress: 'finished',
      resultStatus: 'official',
    },
  ],
  currentStage: 1,
  standings: [],
  teams: [
    {
      slug: 'alpenglow-cycling',
      name: 'Alpenglow Cycling',
      code: 'ALP',
      country: 'SUI',
      riderCount: 7,
    },
    {
      slug: 'andes-unidos',
      name: 'Andes Unidos',
      code: 'AND',
      country: 'COL',
      riderCount: 7,
    },
    {
      slug: 'bluewater-racing',
      name: 'Bluewater Racing',
      code: 'BWR',
      country: 'GBR',
      riderCount: 7,
    },
    {
      slug: 'cascade-collective',
      name: 'Cascade Collective',
      code: 'CAS',
      country: 'USA',
      riderCount: 7,
    },
    {
      slug: 'cordillera-pro',
      name: 'Cordillera Pro',
      code: 'COR',
      country: 'ESP',
      riderCount: 7,
    },
    {
      slug: 'kestrel-arden',
      name: 'Kestrel Arden',
      code: 'KES',
      country: 'BEL',
      riderCount: 7,
    },
    {
      slug: 'nordlys-cycling',
      name: 'Nordlys Cycling',
      code: 'NOR',
      country: 'NOR',
      riderCount: 7,
    },
    {
      slug: 'polderwind',
      name: 'Polderwind',
      code: 'PLD',
      country: 'NED',
      riderCount: 7,
    },
    {
      slug: 'redgum-cycling',
      name: 'Redgum Cycling',
      code: 'RGM',
      country: 'AUS',
      riderCount: 7,
    },
    {
      slug: 'equipe-rocheverte',
      name: 'Équipe Rocheverte',
      code: 'RVT',
      country: 'FRA',
      riderCount: 7,
    },
  ],
};

const upcomingClassic: RaceAnswer = {
  race: {
    version: 5,
    slug: 'harbour-classic-2027',
    name: 'Harbour Classic 2027',
    format: 'classic',
    progress: 'upcoming',
    classifications: [],
  },
  startDate: '2027-11-07',
  endDate: '2027-11-07',
  countries: ['BEL', 'NED'],
  series: {
    name: 'Harbour Classic',
    description: 'A one-day race along the North Sea coast, held every year on a Sunday.',
    otherRaces: [
      {
        slug: 'harbour-classic-2026',
        name: 'Harbour Classic 2026',
        startDate: '2026-11-08',
        endDate: '2026-11-08',
        progress: 'finished',
      },
    ],
  },
  stages: [
    {
      number: 1,
      date: '2027-11-07',
      startTime: '2027-11-07T10:00:00Z',
      startCity: 'Oostende',
      startCountry: 'BEL',
      finishCity: 'Vlissingen',
      finishCountry: 'NED',
      distanceKm: 214.6,
      type: 'hilly',
      progress: 'upcoming',
      resultStatus: null,
    },
  ],
  currentStage: null,
  latestResult: null,
  standings: [],
  teams: [
    {
      slug: 'alpenglow-cycling',
      name: 'Alpenglow Cycling',
      code: 'ALP',
      country: 'SUI',
      riderCount: 7,
    },
    {
      slug: 'andes-unidos',
      name: 'Andes Unidos',
      code: 'AND',
      country: 'COL',
      riderCount: 7,
    },
    {
      slug: 'bluewater-racing',
      name: 'Bluewater Racing',
      code: 'BWR',
      country: 'GBR',
      riderCount: 7,
    },
    {
      slug: 'cascade-collective',
      name: 'Cascade Collective',
      code: 'CAS',
      country: 'USA',
      riderCount: 7,
    },
    {
      slug: 'cordillera-pro',
      name: 'Cordillera Pro',
      code: 'COR',
      country: 'ESP',
      riderCount: 7,
    },
    {
      slug: 'equipe-rocheverte',
      name: 'Équipe Rocheverte',
      code: 'RVT',
      country: 'FRA',
      riderCount: 7,
    },
  ],
};

const stageResults: Record<number, SampleStage> = {
  2: {
    finish: [
      [105, 14181],
      [15, 14181],
      [95, 14181],
      [125, 14181],
      [11, 14181],
      [41, 14181],
      [51, 14181],
      [91, 14181],
      [115, 14181],
      [65, 14181],
      [85, 14181],
      [52, 14181],
    ],
    winners: [
      [122, 72],
      [13, 73, 103, 83, 33],
      [92, 121, 22, 61],
      [52, 122],
    ],
    withdrawals: [
      [57, 'disqualified'],
      [86, 'abandoned'],
    ],
    penalties: [],
    changedAt: '2026-12-16T19:15:00Z',
  },
  3: {
    finish: [
      [24, 1753, 62],
      [94, 1758, 63],
      [31, 1759, 70],
      [61, 1762, 39],
      [74, 1770, 5],
      [34, 1771, 50],
      [41, 1772, 10],
      [121, 1772, 39],
      [114, 1772, 80],
      [71, 1779, 79],
      [64, 1781, 29],
      [21, 1782, 53],
    ],
    winners: [],
    withdrawals: [],
    penalties: [],
    changedAt: '2026-12-17T15:40:00Z',
  },
  4: {
    finish: [
      [103, 13867],
      [43, 13867],
      [113, 13867],
      [13, 13867],
      [73, 13867],
      [83, 13867],
      [123, 13867],
      [53, 13867],
      [23, 13867],
      [63, 13867],
      [93, 13867],
      [115, 13867],
    ],
    winners: [
      [73, 113, 43, 123, 63],
      [41, 111],
      [103, 83, 73, 123, 13],
    ],
    withdrawals: [[47, 'did not start']],
    penalties: [
      { rider: 33, type: 'points', amount: 10, reason: 'Irregular sprint' },
      {
        rider: 45,
        type: 'time',
        amount: 20,
        reason: 'Sheltering behind a team car',
      },
    ],
    changedAt: '2026-12-18T16:05:00Z',
  },
  5: {
    finish: [
      [61, 13094],
      [91, 13111],
      [12, 13162],
      [52, 13175],
      [41, 13217],
      [21, 13217],
      [62, 13221],
      [22, 13227],
      [122, 13233],
      [92, 13246],
      [51, 13249],
      [111, 13257],
    ],
    winners: [
      [52, 62, 31, 61],
      [103, 123, 63, 83, 73],
      [61, 22, 42, 112, 51],
    ],
    withdrawals: [
      [13, 'outside time limit'],
      [96, 'abandoned'],
      [113, 'outside time limit'],
    ],
    penalties: [],
    changedAt: '2026-12-19T15:40:00Z',
  },
};

/** Name, distance from the start, and category of a climb. */
const stageLocations: Record<number, readonly (readonly [string, number, ClimbCategory | null])[]> =
  {
    2: [
      ['Albis Pass', 21.4, '3'],
      ['Zug', 58.7, null],
      ['Raten Pass', 89.2, '2'],
      ['Michaelskreuz', 143.1, '3'],
    ],
    4: [
      ['Wolhusen', 43.6, null],
      ['Schallenberg', 98.2, '3'],
      ['Konolfingen', 139.5, null],
    ],
    5: [
      ['Brünig Pass', 31.8, '2'],
      ['Meiringen', 44.7, null],
      ['Grimsel Pass', 78.3, 'HC'],
    ],
    6: [
      ['Monte Ceneri', 22.3, '3'],
      ['Lugano', 46.8, null],
      ['Intelvi Pass', 87.5, '2'],
      ['Menaggio', 101.6, null],
    ],
  };

const sprintPoints = [20, 17, 15, 13, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1];
const climbPoints: Record<ClimbCategory, number[]> = {
  1: [10, 8, 6, 4, 2, 1],
  2: [5, 3, 2, 1],
  3: [2, 1],
  4: [1],
  HC: [20, 15, 12, 10, 8, 6, 4, 2],
};

/** Start number, time or points, and places gained. */
const standings: Record<ClassificationKind, readonly (readonly [number, number, number | null])[]> =
  {
    general: [
      [91, 54931, 5],
      [61, 55002, 31],
      [41, 55031, -1],
      [21, 55041, 1],
      [52, 55048, 10],
      [121, 55076, -3],
      [12, 55080, 29],
      [51, 55086, 2],
      [111, 55088, -1],
      [62, 55089, 3],
      [11, 55112, -4],
      [22, 55120, 12],
    ],
    points: [
      [103, 156, 0],
      [43, 139, 0],
      [123, 127, 0],
      [83, 105, 2],
      [73, 104, 0],
      [53, 76, 2],
      [63, 64, 3],
      [93, 57, 1],
      [23, 42, 2],
      [41, 35, 7],
      [125, 34, 1],
      [61, 33, 15],
    ],
    mountains: [
      [61, 22, 8],
      [22, 17, 4],
      [52, 12, -1],
      [42, 12, null],
      [112, 10, null],
      [41, 8, -1],
      [51, 8, null],
      [92, 7, -7],
      [122, 3, -6],
      [121, 3, -6],
      [62, 3, null],
      [31, 2, null],
    ],
    youth: [
      [61, 55002, 12],
      [121, 55076, -1],
      [12, 55080, 11],
      [22, 55120, 4],
      [92, 55133, 1],
      [81, 55181, -4],
      [72, 55264, -4],
      [112, 55284, 3],
      [15, 55344, -4],
      [102, 55368, 6],
      [115, 55380, -2],
      [32, 55382, 6],
    ],
  };

function createFinish(stage: number): FinishRow[] {
  const finish = stageResults[stage]?.finish ?? [];
  const winningTime = finish[0]?.[1] ?? 0;
  return finish.map(([rider, time, hundredths], index) => ({
    position: index + 1,
    rider: getSampleRider(rider),
    time,
    gap: time - winningTime,
    hundredths: hundredths ?? null,
  }));
}

function createStandings(kind: ClassificationKind): StandingsRowOutput[] {
  const leader = standings[kind][0]?.[1] ?? 0;
  return standings[kind].map(([rider, score, movement], index) => ({
    rank: index + 1,
    rider: getSampleRider(rider),
    score,
    gap: Math.abs(score - leader),
    movement,
  }));
}

function createLocations(stage: number, winners: readonly (readonly number[])[]): LocationResult[] {
  return (stageLocations[stage] ?? []).map(([name, km, category], index) => {
    const points = category === null ? sprintPoints : climbPoints[category];
    const bonuses = category === null ? [3, 2, 1] : [];
    return {
      kind: category === null ? 'sprint' : 'climb',
      name,
      km,
      climbCategory: category,
      points,
      bonuses,
      rows: (winners[index] ?? []).map((rider, place) => ({
        place: place + 1,
        rider: getSampleRider(rider),
        points: points[place] ?? 0,
        bonus: bonuses[place] ?? 0,
      })),
    };
  });
}

function createStage(number: number): StageAnswer {
  const stage = tour.stages.find(item => item.number === number);
  if (stage === undefined) {
    throw new NotFoundError();
  }
  const result = stageResults[number];
  return {
    race: tour.race,
    stage,
    stageCount: tour.stages.length,
    lastChangedAt: result?.changedAt ?? null,
    finishPoints: [],
    finishBonuses: [],
    finish: createFinish(number),
    withdrawals: (result?.withdrawals ?? []).map(([rider, outcome]) => ({
      rider: getSampleRider(rider),
      outcome,
    })),
    locations: createLocations(number, result?.winners ?? []),
    penalties: (result?.penalties ?? []).map(penalty => ({
      ...penalty,
      rider: getSampleRider(penalty.rider),
    })),
  };
}

function createStandingsPage(stage: number, kind: ClassificationKind): StandingsAnswer {
  const status: ResultStatus = 'provisional';
  return {
    race: tour.race,
    kind,
    afterStage: stage,
    status,
    lastChangedAt: '2026-12-19T15:40:00Z',
    stagesWithStandings: [1, 2, 3, 4, 5],
    rows: createStandings(kind),
  };
}

const kinds = Object.keys(standings) as ClassificationKind[];

const tourAnswer: RaceAnswer = {
  ...tour,
  latestResult: {
    stageNumber: 5,
    status: 'provisional',
    rows: createFinish(5).slice(0, 3),
  },
  standings: kinds.map(kind => ({
    kind,
    afterStage: 5,
    status: 'provisional',
    rows: createStandings(kind).slice(0, 3),
  })),
};

const classicAnswer: RaceAnswer = {
  ...classic,
  latestResult: {
    stageNumber: 1,
    status: 'official',
    rows: [75, 101, 65].map((rider, index) => ({
      position: index + 1,
      rider: getSampleRider(rider),
      time: 18751,
      gap: 0,
      hundredths: null,
    })),
  },
};

function createClassicStage(race: RaceAnswer): StageAnswer {
  const [stage] = race.stages;
  if (stage === undefined) {
    throw new NotFoundError();
  }
  return {
    ...createStage(6),
    race: race.race,
    stage,
    stageCount: 1,
    locations: [],
    finish: race.latestResult?.rows ?? [],
  };
}

const leadingRider: RiderAnswer = {
  race: tour.race,
  rider: getSampleRider(91),
  age: 26,
  departure: null,
  standingsAfterStage: 5,
  standingsStatus: 'provisional',
  standings: [
    { kind: 'general', rank: 1, score: 54931, gap: 0, movement: 5 },
    { kind: 'points', rank: 14, score: 31, gap: 125, movement: 10 },
  ],
  stages: [
    {
      stage: {
        number: 1,
        date: '2026-12-15',
        startTime: '2026-12-15T10:00:00Z',
        startCity: 'Konstanz',
        startCountry: 'GER',
        finishCity: 'Zürich',
        finishCountry: 'SUI',
        distanceKm: 148.6,
        type: 'flat',
        progress: 'finished',
        resultStatus: 'official',
      },
      outcome: 'finished',
      position: 72,
      time: 11994,
      gap: 0,
    },
    {
      stage: {
        number: 2,
        date: '2026-12-16',
        startTime: '2026-12-16T10:00:00Z',
        startCity: 'Zürich',
        startCountry: 'SUI',
        finishCity: 'Luzern',
        finishCountry: 'SUI',
        distanceKm: 162.3,
        type: 'hilly',
        progress: 'finished',
        resultStatus: 'official, corrected',
      },
      outcome: 'finished',
      position: 8,
      time: 14181,
      gap: 0,
    },
    {
      stage: {
        number: 3,
        date: '2026-12-17',
        startTime: '2026-12-17T10:00:00Z',
        startCity: 'Luzern',
        startCountry: 'SUI',
        finishCity: 'Stans',
        finishCountry: 'SUI',
        distanceKm: 24.5,
        type: 'individual time trial',
        progress: 'finished',
        resultStatus: 'official',
      },
      outcome: 'finished',
      position: 13,
      time: 1784,
      gap: 31,
    },
    {
      stage: {
        number: 4,
        date: '2026-12-18',
        startTime: '2026-12-18T10:00:00Z',
        startCity: 'Stans',
        startCountry: 'SUI',
        finishCity: 'Bern',
        finishCountry: 'SUI',
        distanceKm: 171.8,
        type: 'flat',
        progress: 'finished',
        resultStatus: 'official',
      },
      outcome: 'finished',
      position: 21,
      time: 13867,
      gap: 0,
    },
    {
      stage: {
        number: 5,
        date: '2026-12-19',
        startTime: '2026-12-19T10:00:00Z',
        startCity: 'Interlaken',
        startCountry: 'SUI',
        finishCity: 'Brig',
        finishCountry: 'SUI',
        distanceKm: 132.4,
        type: 'mountain',
        progress: 'finished',
        resultStatus: 'provisional',
      },
      outcome: 'finished',
      position: 2,
      time: 13111,
      gap: 17,
    },
  ],
  penalties: [],
};

const penalisedRider: RiderAnswer = {
  race: tour.race,
  rider: getSampleRider(33),
  age: 27,
  departure: null,
  standingsAfterStage: 5,
  standingsStatus: 'provisional',
  standings: [
    { kind: 'general', rank: 74, score: 56177, gap: 1246, movement: -17 },
    { kind: 'points', rank: 13, score: 32, gap: 124, movement: 3 },
  ],
  stages: [
    {
      stage: {
        number: 1,
        date: '2026-12-15',
        startTime: '2026-12-15T10:00:00Z',
        startCity: 'Konstanz',
        startCountry: 'GER',
        finishCity: 'Zürich',
        finishCountry: 'SUI',
        distanceKm: 148.6,
        type: 'flat',
        progress: 'finished',
        resultStatus: 'official',
      },
      outcome: 'finished',
      position: 8,
      time: 11994,
      gap: 0,
    },
    {
      stage: {
        number: 2,
        date: '2026-12-16',
        startTime: '2026-12-16T10:00:00Z',
        startCity: 'Zürich',
        startCountry: 'SUI',
        finishCity: 'Luzern',
        finishCountry: 'SUI',
        distanceKm: 162.3,
        type: 'hilly',
        progress: 'finished',
        resultStatus: 'official, corrected',
      },
      outcome: 'finished',
      position: 52,
      time: 14289,
      gap: 108,
    },
    {
      stage: {
        number: 3,
        date: '2026-12-17',
        startTime: '2026-12-17T10:00:00Z',
        startCity: 'Luzern',
        startCountry: 'SUI',
        finishCity: 'Stans',
        finishCountry: 'SUI',
        distanceKm: 24.5,
        type: 'individual time trial',
        progress: 'finished',
        resultStatus: 'official',
      },
      outcome: 'finished',
      position: 71,
      time: 1881,
      gap: 128,
    },
    {
      stage: {
        number: 4,
        date: '2026-12-18',
        startTime: '2026-12-18T10:00:00Z',
        startCity: 'Stans',
        startCountry: 'SUI',
        finishCity: 'Bern',
        finishCountry: 'SUI',
        distanceKm: 171.8,
        type: 'flat',
        progress: 'finished',
        resultStatus: 'official',
      },
      outcome: 'finished',
      position: 16,
      time: 13867,
      gap: 0,
    },
    {
      stage: {
        number: 5,
        date: '2026-12-19',
        startTime: '2026-12-19T10:00:00Z',
        startCity: 'Interlaken',
        startCountry: 'SUI',
        finishCity: 'Brig',
        finishCountry: 'SUI',
        distanceKm: 132.4,
        type: 'mountain',
        progress: 'finished',
        resultStatus: 'provisional',
      },
      outcome: 'finished',
      position: 73,
      time: 14146,
      gap: 1052,
    },
  ],
  penalties: [{ stageNumber: 4, type: 'points', amount: 10, reason: 'Irregular sprint' }],
};

const abandonedRider: RiderAnswer = {
  ...leadingRider,
  rider: getSampleRider(96),
  departure: { stageNumber: 5, outcome: 'abandoned' },
  standings: [],
  stages: leadingRider.stages.map(result =>
    result.stage.number === 5
      ? {
          ...result,
          outcome: 'abandoned',
          position: null,
          time: null,
          gap: null,
        }
      : result,
  ),
};

const team: TeamAnswer = {
  race: tour.race,
  team: getSampleRider(91).team,
  country: 'NED',
  standingsAfterStage: 5,
  standingsStatus: 'provisional',
  riders: [
    {
      rider: getSampleRider(91),
      age: 26,
      departure: null,
      standings: [
        { kind: 'general', rank: 1, score: 54931, gap: 0, movement: 5 },
        { kind: 'points', rank: 14, score: 31, gap: 125, movement: 10 },
      ],
    },
    {
      rider: getSampleRider(92),
      age: 24,
      departure: null,
      standings: [
        { kind: 'general', rank: 14, score: 55133, gap: 202, movement: 6 },
        { kind: 'points', rank: 40, score: 6, gap: 150, movement: null },
        { kind: 'mountains', rank: 8, score: 7, gap: 15, movement: -7 },
        { kind: 'youth', rank: 5, score: 55133, gap: 131, movement: 1 },
      ],
    },
    {
      rider: getSampleRider(93),
      age: 30,
      departure: null,
      standings: [
        { kind: 'general', rank: 75, score: 56203, gap: 1272, movement: -27 },
        { kind: 'points', rank: 8, score: 57, gap: 99, movement: 1 },
      ],
    },
    {
      rider: getSampleRider(94),
      age: 27,
      departure: null,
      standings: [
        { kind: 'general', rank: 46, score: 55658, gap: 727, movement: -19 },
        { kind: 'points', rank: 25, score: 17, gap: 139, movement: -3 },
      ],
    },
    {
      rider: getSampleRider(95),
      age: 29,
      departure: null,
      standings: [
        { kind: 'general', rank: 38, score: 55538, gap: 607, movement: -12 },
        { kind: 'points', rank: 20, score: 22, gap: 134, movement: -2 },
      ],
    },
    {
      rider: getSampleRider(96),
      age: 22,
      departure: { stageNumber: 5, outcome: 'abandoned' },
      standings: [],
    },
    {
      rider: getSampleRider(97),
      age: 33,
      departure: null,
      standings: [{ kind: 'general', rank: 65, score: 55947, gap: 1016, movement: 1 }],
    },
  ],
};

/** Stage 6 while it is being ridden: one climb and one sprint are recorded. */
export function createLiveStage(): StageAnswer {
  const answer = createStage(6);
  return {
    ...answer,
    stage: {
      ...answer.stage,
      progress: 'in progress',
      resultStatus: 'provisional',
    },
    lastChangedAt: '2026-12-21T11:42:00Z',
    locations: createLocations(6, [
      [62, 92],
      [103, 123, 63, 43, 83],
    ]),
  };
}

/** The tour while stage 6 is being ridden. */
export function createLiveRace(): RaceAnswer {
  const { stage } = createLiveStage();
  return {
    ...tourAnswer,
    currentStage: stage.number,
    stages: tourAnswer.stages.map(item => (item.number === stage.number ? stage : item)),
  };
}

const answers: Record<string, () => unknown> = {
  '/races': () => races,
  [`/races/${tour.race.slug}`]: () => tourAnswer,
  [`/races/${classic.race.slug}`]: () => classicAnswer,
  [`/races/${classic.race.slug}/stages/1`]: () => createClassicStage(classicAnswer),
  [`/races/${upcomingClassic.race.slug}`]: () => upcomingClassic,
  [`/races/${upcomingClassic.race.slug}/stages/1`]: () => createClassicStage(upcomingClassic),
};

/** Answers like the API. Every rider and team without a sample shows the same one. */
export function loadSample(address: string): Promise<unknown> {
  const answer = answers[address];
  if (answer !== undefined) {
    return Promise.resolve(answer());
  }
  const [, , , section, name = '', , kind] = address.split('/');
  switch (section) {
    case 'stages':
      return Promise.resolve(
        kind === undefined
          ? createStage(Number(name))
          : createStandingsPage(Number(name), kind as ClassificationKind),
      );
    case 'riders':
      return Promise.resolve(
        [penalisedRider, abandonedRider].find(answer => answer.rider.slug === name) ?? leadingRider,
      );
    case 'teams':
      return Promise.resolve(team);
    case 'version': {
      const race = [tour, classic, upcomingClassic].find(
        answer => `/races/${answer.race.slug}/version` === address,
      );
      return race === undefined
        ? Promise.reject(new NotFoundError(address))
        : Promise.resolve({ version: race.race.version });
    }
    case undefined:
    default:
      return Promise.reject(new NotFoundError(address));
  }
}

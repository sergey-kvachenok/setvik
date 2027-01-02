import { describe, expect, it } from 'vitest';

import { setsAsRecorded } from '../exercise/exercise-form';
import type { Recording } from '../exercise/exercise-type';
import { EMPTY_SET_VALUES } from '../exercise/set-editor';
import { cardioFlagsOf } from '../model/cardio-fields';
import type { CardSettings, Workout } from '../model/workout';
import {
  createMemoryModel,
  makeExercise,
  makeHistory,
  makeSettings,
  type PastCard,
  testIsoAt,
  testUuid,
} from '../testing';
import { START_FROM, startSets } from './entry';
import {
  lastDaysOf,
  NO_PAST_TIMES,
  type PastTime,
  pastTimesInProgram,
  pastTimesOf,
  setsInPlaces,
} from './past-times';

// «Прошлый раз» and «Лучший раз» of requirements 3.2, over the rows of a history.

const BENCH: Recording = { type: 'weight_reps', ...cardioFlagsOf([]) };
const KEY = 'bench-press';

type Sets = PastCard['sets'];
const kg = (...sets: readonly (readonly [number, number])[]): Sets =>
  sets.map(([weight, reps]) => ({ weight, reps }));

type Time = {
  readonly day: string;
  readonly sets: Sets;
  readonly settings?: Partial<CardSettings>;
  readonly workout?: Partial<Workout>;
};
const time = (day: string, sets: Sets, settings: Partial<CardSettings> = {}): Time => ({
  day,
  sets,
  settings,
});

const timesOf = (exercise: Recording, ...times: readonly Time[]) => {
  const past = times.map(({ day, sets, settings = {}, workout = {} }) => ({
    workout: { localDay: day, ...workout },
    cards: [{ key: KEY, sets, settings: { ...exercise, ...settings } }],
  }));
  return pastTimesOf(exercise, createMemoryModel(makeHistory(past)).getPastSets([KEY]));
};
/** The day of a time and its numbers: «100×5». */
const said = (past: PastTime | null) =>
  past && [
    past.localDay,
    ...past.sets.map(
      ({ weight, distance, reps }) => `${String(weight ?? distance)}×${String(reps)}`,
    ),
  ];

it('the last day of each workout of a program is the latest one, however they are listed', () => {
  const [A, B] = [testUuid(701), testUuid(702)];
  const days = [
    { programWorkoutId: A, localDay: '2025-12-31' },
    { programWorkoutId: B, localDay: '2026-01-09' },
    { programWorkoutId: A, localDay: '2026-01-10' },
    { programWorkoutId: A, localDay: '2026-01-02' },
  ];
  const last = new Map([
    [A, '2026-01-10'],
    [B, '2026-01-09'],
  ]);
  expect([lastDaysOf(days), lastDaysOf([...days].reverse())]).toEqual([last, last]);
});

describe('the best time', () => {
  it('has the strongest set by the estimated maximum, whatever is done after it', () => {
    // 112.5 against 111.7: the heavier set of fewer repetitions.
    const times = timesOf(
      BENCH,
      time('2026-01-01', kg([80, 5], [100, 5], [60, 10])),
      time('2026-01-03', kg([90, 8], [90, 8])),
    );
    expect(said(times.best)).toEqual(['2026-01-01', '80×5', '100×5', '60×10']);
    expect(said(times.last)).toEqual(['2026-01-03', '90×8', '90×8']);
  });

  it('takes a set with the sides apart by the weaker one, and shows it as it was done', () => {
    const apart = { weight: 20, reps: null, repsLeft: 10, repsRight: 8 };
    const times = timesOf(
      BENCH,
      time('2026-01-01', kg([20, 9])),
      time('2026-01-02', [apart], { sides: 'apart' }),
    );
    expect(times.best?.localDay).toBe('2026-01-01');
    expect(times.last?.sets).toMatchObject([apart]);
    const asStrong = timesOf(BENCH, time('2026-01-01', kg([20, 8])), time('2026-01-02', [apart]));
    expect(asStrong.best?.localDay).toBe('2026-01-02');
  });

  it('is the later one of two that are as strong, also on one day', () => {
    const day = '2026-01-01';
    const later = { ...time(day, kg([100, 6], [60, 5])), workout: { startedAt: testIsoAt(60) } };
    const best = [day, '100×6', '60×5'];
    expect(said(timesOf(BENCH, later, time(day, kg([100, 6]))).best)).toEqual(best);
    const days = [time('2026-01-02', kg([100, 6])), time('2026-01-01', kg([100, 6], [60, 5]))];
    expect(said(timesOf(BENCH, ...days).best)).toEqual(['2026-01-02', '100×6']);
  });

  it('is the earlier one of two with the same maximum when it has more repetitions', () => {
    const days = [time('2026-01-01', kg([70, 15])), time('2026-01-02', kg([70, 12]))];
    expect(said(timesOf(BENCH, ...days).best)).toEqual(['2026-01-01', '70×15']);
  });

  it('compares pounds and kilograms with nothing rounded', () => {
    const pounds = { weightUnit: 'lb' } as const;
    // 225 lb are 102.06 kg, and 226 lb are 102.51 kg.
    const with225 = [time('2026-01-01', kg([102.5, 5])), time('2026-01-02', kg([225, 5]), pounds)];
    const with226 = [time('2026-01-01', kg([102.5, 5])), time('2026-01-02', kg([226, 5]), pounds)];
    expect(said(timesOf(BENCH, ...with225).best)?.[0]).toBe('2026-01-01');
    expect(said(timesOf(BENCH, ...with226).best)?.[0]).toBe('2026-01-02');
  });

  it('counts no set without a number of the measure, and none that was not done', () => {
    const times = timesOf(
      BENCH,
      time('2026-01-01', [{ weight: 60, reps: 5 }]),
      time('2026-01-02', [{ weight: 200, reps: null }]),
      time('2026-01-03', [
        { weight: 50, reps: 5 },
        { weight: 200, reps: 5, doneAt: null },
      ]),
    );
    expect(said(times.best)).toEqual(['2026-01-01', '60×5']);
    expect(said(times.last)).toEqual(['2026-01-03', '50×5']);
  });

  it('of the body is by the repetitions, whatever weight was added or none', () => {
    const body: Recording = { ...BENCH, type: 'bodyweight' };
    const times = timesOf(
      body,
      time('2026-01-01', [{ weight: null, reps: 12 }]),
      time('2026-01-02', kg([20, 11], [0, 9])),
    );
    expect(said(times.best)).toEqual(['2026-01-01', 'null×12']);
  });

  it('of the body is one without help, though in another workout there were more with it', () => {
    const body: Recording = { ...BENCH, type: 'bodyweight' };
    const helped = [time('2026-01-01', kg([-20, 12])), time('2026-01-03', kg([-20, 10]))];
    const alone = time('2026-01-02', kg([0, 5]));
    expect(said(timesOf(body, ...helped).best)).toEqual(['2026-01-01', '-20×12']);
    expect(said(timesOf(body, ...helped, alone).best)).toEqual(['2026-01-02', '0×5']);
  });
});

describe('the last time', () => {
  it('is of the latest day of the workouts, not of the latest start', () => {
    // The phone was far to the east for the first: its day is later, though it began earlier.
    const east = { ...time('2026-01-06', kg([60, 5])), workout: { startedAt: testIsoAt(0) } };
    const home = { ...time('2026-01-05', kg([70, 5])), workout: { startedAt: testIsoAt(3600) } };
    expect(said(timesOf(BENCH, east, home).last)).toEqual(['2026-01-06', '60×5']);
  });

  it('is there without a best one: cardio with no distance', () => {
    const run: Recording = { type: 'cardio', ...cardioFlagsOf(['distance', 'reps']) };
    const both = { distance: 5, reps: 40 };
    const times = timesOf(
      run,
      time('2026-01-01', [{ distance: null, reps: 30 }]),
      time('2026-01-02', [{ distance: null, reps: 40 }]),
    );
    expect(times.best).toBeNull();
    expect(said(times.last)).toEqual(['2026-01-02', 'null×40']);
    // The fields changed since: what was recorded says nothing now, or not of the distance.
    const onlyDistance: Recording = { type: 'cardio', ...cardioFlagsOf(['distance']) };
    const onlyReps = { ...run, ...cardioFlagsOf(['reps']) };
    const changed = timesOf(onlyDistance, time('2026-01-01', [{ distance: null, reps: 30 }]));
    expect(changed).toEqual(NO_PAST_TIMES);
    const without = timesOf(onlyReps, time('2026-01-01', [both]));
    expect(without.best).toBeNull();
    expect(said(without.last)).toEqual(['2026-01-01', '5×40']);
  });

  it('is the first card of the exercise when the last workout had it twice', () => {
    const cards = [kg([50, 5]), kg([70, 5])].map((sets) => ({ key: KEY, sets, settings: BENCH }));
    const model = createMemoryModel(makeHistory([{ cards }]));
    const { best, last } = pastTimesOf(BENCH, model.getPastSets([KEY]));
    expect(last?.sets.map(({ weight }) => weight)).toEqual([50]);
    expect(best?.sets.map(({ weight }) => weight)).toEqual([70]);
  });
});

it('a time under another type is neither, and no time at all gives none', () => {
  const other = time('2026-01-02', kg([20, 8]), { type: 'bodyweight' });
  const times = timesOf(BENCH, time('2026-01-01', kg([60, 5])), other);
  expect([said(times.best), said(times.last)]).toEqual([
    ['2026-01-01', '60×5'],
    ['2026-01-01', '60×5'],
  ]);
  expect(timesOf(BENCH, other)).toEqual(NO_PAST_TIMES);
  expect(timesOf(BENCH)).toEqual(NO_PAST_TIMES);
});

describe('the times of an exercise of a program', () => {
  const [LEGS, UPPER] = [testUuid(700), testUuid(701)];
  const [ROW, TWIN, GONE] = [testUuid(710), testUuid(711), testUuid(712)];
  type Card = readonly [rowId: string | null, sets: Sets, key?: string, more?: object];
  /** A workout on a day, started from the one of `from`, with its cards. */
  const day = (localDay: string, from: string | null, ...cards: readonly Card[]) => ({
    workout: {
      localDay,
      programWorkoutId: from,
      name: from && 'Ноги А',
      programName: from && 'Мой сплит',
    },
    cards: cards.map(([programExerciseId, sets, key = KEY, more = {}]) => ({
      key,
      sets,
      settings: { ...BENCH, programExerciseId, ...more },
    })),
  });
  type Day = ReturnType<typeof day>;
  const timesAs =
    (exercise: Recording) =>
    (from: string, rowId: string, ...past: readonly Day[]) => {
      const { best, last } = pastTimesInProgram(
        KEY,
        exercise,
        { rowId, rowIds: [ROW, TWIN] },
        createMemoryModel(makeHistory(past)).getPastSetsOfProgramWorkout(from),
      );
      return [said(last), said(best)];
    };
  const timesIn = timesAs(BENCH);

  it('are only those of this workout of the program, by its id', () => {
    const past = [
      day('2026-12-01', LEGS, [ROW, kg([100, 5])]),
      day('2026-12-02', UPPER, [testUuid(720), kg([60, 12])]),
      day('2026-12-03', null, [null, kg([140, 1])]),
      day('2026-12-04', LEGS, [ROW, kg([90, 5])]),
    ];
    expect(timesIn(LEGS, ROW, ...past)).toEqual([
      ['2026-12-04', '90×5'],
      ['2026-12-01', '100×5'],
    ]);
    expect(timesIn(UPPER, testUuid(720), ...past)[0]).toEqual(['2026-12-02', '60×12']);
  });

  it('go back past a workout where the exercise was left out, or no set of it was done', () => {
    const past = [
      day('2026-12-01', LEGS, [ROW, kg([100, 5])]),
      day('2026-12-04', LEGS, [testUuid(730), kg([20, 5]), 'other']),
      day('2026-12-08', LEGS, [ROW, [{ weight: 120, reps: 5, doneAt: null }]]),
    ];
    expect(timesIn(LEGS, ROW, ...past)[0]).toEqual(['2026-12-01', '100×5']);
  });

  it('of one that stands there twice are each its own', () => {
    const twice = day('2026-12-01', LEGS, [ROW, kg([100, 5])], [TWIN, kg([60, 12])]);
    expect(timesIn(LEGS, ROW, twice)).toEqual([
      ['2026-12-01', '100×5'],
      ['2026-12-01', '100×5'],
    ]);
    expect(timesIn(LEGS, TWIN, twice)[0]).toEqual(['2026-12-01', '60×12']);
    // Only the first was done: that is no time of the second.
    const first = day('2026-12-03', LEGS, [ROW, kg([102.5, 5])]);
    expect(timesIn(LEGS, TWIN, twice, first)[0]).toEqual(['2026-12-01', '60×12']);
  });

  it('are of the card made of its row, before one put in by hand, whichever stands first', () => {
    const both = day('2026-12-01', LEGS, [null, kg([140, 1])], [ROW, kg([100, 5])]);
    expect(timesIn(LEGS, ROW, both)).toEqual([
      ['2026-12-01', '100×5'],
      ['2026-12-01', '100×5'],
    ]);
  });

  it('are of the first of the others when its row was made anew, or it was put in by hand', () => {
    const anew = day('2026-12-01', LEGS, [GONE, kg([80, 5])], [null, kg([70, 5])]);
    expect(timesIn(LEGS, ROW, anew)[0]).toEqual(['2026-12-01', '80×5']);
  });

  it('are none under another type', () => {
    const body = day('2026-12-04', LEGS, [ROW, kg([20, 8]), KEY, { type: 'bodyweight' }]);
    expect(timesIn(LEGS, ROW, body)).toEqual([null, null]);
    const before = day('2026-12-01', LEGS, [ROW, kg([100, 5])]);
    expect(timesIn(LEGS, ROW, before, body)[0]).toEqual(['2026-12-01', '100×5']);
  });

  it('of the body with help count where all are with it, though another workout has some without', () => {
    const body: Recording = { ...BENCH, type: 'bodyweight' };
    const PULL = testUuid(720);
    const past = [
      day('2026-12-01', LEGS, [ROW, kg([-20, 12]), KEY, body]),
      day('2026-12-02', UPPER, [PULL, kg([0, 5]), KEY, body]),
      day('2026-12-03', LEGS, [ROW, kg([-20, 15]), KEY, body]),
    ];
    expect(timesAs(body)(LEGS, ROW, ...past)[1]).toEqual(['2026-12-03', '-20×15']);
    expect(timesAs(body)(UPPER, PULL, ...past)[1]).toEqual(['2026-12-02', '0×5']);
  });
});

describe('the warm-up of today', () => {
  /** Done and not done warm-ups at their places, then the working sets. */
  const warm = (weights: readonly (number | null)[], working: Sets): Sets => [
    ...weights.map((weight, position) => ({
      isWarmUp: true,
      position,
      weight: weight ?? 1,
      reps: 10,
      ...(weight === null && { doneAt: null }),
    })),
    ...working.map((set, position) => ({ ...set, position })),
  ];
  const warmUpOf = ({ warmUp }: { readonly warmUp: PastTime['sets'] }) =>
    warmUp.map(
      ({ weight, weightUnit, reps }) => `${String(weight)}${String(weightUnit)}×${String(reps)}`,
    );
  const NOT_DONE: Sets = [{ weight: 100, reps: 5, doneAt: null }];
  const HUNDRED = kg([100, 5]);

  it('is what was done of it the last time: one of two, and none once it was skipped', () => {
    const one = time('2026-01-01', warm([null, 75], HUNDRED));
    expect(warmUpOf(timesOf(BENCH, one))).toEqual(['75kg×10']);
    expect(warmUpOf(timesOf(BENCH, one, time('2026-01-03', HUNDRED)))).toEqual([]);
  });

  it('alone it is no time for the numbers, which come from an earlier one, but it is today’s', () => {
    const times = timesOf(
      BENCH,
      time('2026-01-01', warm([40], HUNDRED)),
      time('2026-01-03', warm([300, 50], NOT_DONE)),
    );
    expect([said(times.last), said(times.best)]).toEqual([
      ['2026-01-01', '100×5'],
      ['2026-01-01', '100×5'],
    ]);
    expect(warmUpOf(times)).toEqual(['300kg×10', '50kg×10']);
  });

  describe('in a program', () => {
    const [FROM, ROW, TWIN] = [testUuid(700), testUuid(710), testUuid(711)];
    type Card = readonly [rowId: string | null, sets: Sets, key?: string];
    const inProgram = (...days: readonly (readonly [day: string, ...cards: Card[]])[]) => {
      const past = days.map(([localDay, ...cards]) => ({
        workout: {
          localDay,
          programWorkoutId: FROM,
          name: 'Ноги А',
          programName: 'Мой сплит',
        },
        cards: cards.map(([programExerciseId, sets, key = KEY]) => ({
          key,
          sets,
          settings: { ...BENCH, programExerciseId },
        })),
      }));
      const rows = createMemoryModel(makeHistory(past)).getPastSetsOfProgramWorkout(FROM);
      const times = pastTimesInProgram(KEY, BENCH, { rowId: ROW, rowIds: [ROW, TWIN] }, rows);
      return [said(times.last), warmUpOf(times)];
    };
    const FIRST = ['2026-01-01', [ROW, warm([50, 75], HUNDRED)]] as const;

    it('is that of the last workout, with its numbers', () => {
      expect(inProgram(FIRST)).toEqual([
        ['2026-01-01', '100×5'],
        ['50kg×10', '75kg×10'],
      ]);
    });

    it('is none when the exercise was left out the last time, though the numbers go back past it', () => {
      const without = ['2026-01-05', [null, HUNDRED, 'other']] as const;
      expect(inProgram(FIRST, without)).toEqual([['2026-01-01', '100×5'], []]);
      const undone = ['2026-01-05', [ROW, NOT_DONE], [null, HUNDRED, 'other']] as const;
      expect(inProgram(FIRST, undone)).toEqual([['2026-01-01', '100×5'], []]);
    });

    it('is of the card that is meant there, and never of another row of the program', () => {
      const twice = [
        '2026-01-05',
        [TWIN, warm([20], HUNDRED)],
        [null, warm([30], HUNDRED)],
        [ROW, warm([40], NOT_DONE)],
      ] as const;
      // Its own card has a warm-up alone: the numbers are of the one put in by hand.
      expect(inProgram(FIRST, twice)).toEqual([['2026-01-05', '100×5'], ['40kg×10']]);
    });
  });
});

describe('what a card starts with', () => {
  const LIBRARY = [{ weight: 40, reps: 12 }];
  let next = 0;
  const start = (past: ReturnType<typeof timesOf>) =>
    startSets(
      {
        past,
        library: LIBRARY.map((set) => ({ ...EMPTY_SET_VALUES, ...set, weightUnit: 'kg' as const })),
      },
      () => testUuid((next += 1)),
    );
  const numbers = ({ numbersFrom, sets }: ReturnType<typeof startSets>) => [
    numbersFrom,
    ...sets.map(({ weight, weightUnit, reps }) => [weight, weightUnit, reps]),
  ];

  it('is the done sets of the best time in their order, then of the last, then the library', () => {
    const strong = time('2026-01-01', [
      { weight: 80, reps: 5 },
      { weight: 999, reps: 5, doneAt: null },
      { weight: 100, reps: 5 },
    ]);
    expect(numbers(start(timesOf(BENCH, strong, time('2026-01-03', kg([90, 8])))))).toEqual([
      'best',
      [80, 'kg', 5],
      [100, 'kg', 5],
    ]);
    const { last } = timesOf(BENCH, time('2026-01-03', kg([90, 8])));
    expect(numbers(start({ ...NO_PAST_TIMES, last }))).toEqual(['last', [90, 'kg', 8]]);
    expect(numbers(start(timesOf(BENCH)))).toEqual([null, [40, 'kg', 12]]);
  });

  // Requirements 3.2 «Повторить тренировку»: the workout that is repeated says nothing of the numbers.
  describe('in a repeated workout', () => {
    const SQUATS = time('2025-12-01', [
      { weight: 40, reps: 10, isWarmUp: true },
      ...kg([100, 5], [100, 5], [100, 5]),
    ]);
    const repeated = (exercise: Recording, ...times: readonly Time[]) => {
      const library = [{ ...EMPTY_SET_VALUES, weight: 40, weightUnit: 'kg' as const, reps: 12 }];
      const sources = { past: timesOf(exercise, ...times), library };
      return startSets(sources, () => testUuid((next += 1)), START_FROM.Repeated);
    };

    it('is the last time, whichever workout that was: its sets, as many as there were, and its warm-up', () => {
      const since = time('2025-12-20', [
        { weight: 35, reps: 8, isWarmUp: true },
        { weight: 95, reps: 6 },
        { weight: 95, reps: 6, doneAt: null },
        { weight: 90, reps: 8 },
      ]);
      const start = repeated(BENCH, SQUATS, since);
      expect(numbers(start)).toEqual(['last', [95, 'kg', 6], [90, 'kg', 8]]);
      expect(start.warmUp).toMatchObject([{ weight: 35, reps: 8 }]);
    });

    it('has no warm-up when the last time had none, though the repeated workout did', () => {
      expect(repeated(BENCH, SQUATS).warmUp).toHaveLength(1);
      expect(repeated(BENCH, SQUATS, time('2025-12-20', kg([95, 6]))).warmUp).toEqual([]);
    });

    it('is in the unit of the last time, and with its sides apart', () => {
      const pounds = time('2025-12-20', kg([225, 5]), { weightUnit: 'lb' });
      expect(numbers(repeated(BENCH, SQUATS, pounds))).toEqual(['last', [225, 'lb', 5]]);
      const apart = time('2025-12-22', [{ weight: 30, repsLeft: 12, repsRight: 8 }], {
        sides: 'apart',
      });
      expect(repeated(BENCH, SQUATS, apart).sets).toMatchObject([
        { weight: 30, reps: null, repsLeft: 12, repsRight: 8 },
      ]);
    });

    it('of an exercise of another type by now is the last time of that type, and without one the library', () => {
      const bodyweight: Recording = { ...BENCH, type: 'bodyweight' };
      const before = { ...SQUATS, settings: { type: 'weight_reps' as const } };
      const start = repeated(bodyweight, before);
      expect([start.numbersFrom, start.sets.length, start.warmUp]).toEqual([null, 1, []]);
      const since = time('2025-12-20', kg([0, 12], [0, 9]));
      expect(numbers(repeated(bodyweight, before, since))).toEqual([
        'last',
        [0, 'kg', 12],
        [0, 'kg', 9],
      ]);
    });
  });

  it('is read in the units of the exercise and rounded once, to its step', () => {
    const past = timesOf(BENCH, time('2026-01-01', kg([100, 5], [102.5, 5], [101.3, 5])));
    const inUnit = (settings: Parameters<typeof makeExercise>[0]) =>
      setsAsRecorded(makeExercise(settings), start(past).sets, makeSettings()).map(
        ({ weight }) => weight,
      );
    // The examples of requirements 3.2 «Единицы»: a step of 5 lb.
    expect(inUnit({ weightUnit: 'lb', equipment: 'barbell' })).toEqual([220, 225, 225]);
    // In its own unit a number stays as it was recorded, whatever the step is now.
    expect(inUnit({ weightUnit: 'kg', equipment: 'barbell' })).toEqual([100, 102.5, 101.3]);
  });
});

it('the sets stand at their places, with none where one was not done', () => {
  const { last } = timesOf(BENCH, {
    day: '2026-01-01',
    sets: [
      { weight: 1, reps: 1, doneAt: null },
      { weight: 80, reps: 5 },
      null,
      { weight: 90, reps: 5 },
      { weight: 1, reps: 1, doneAt: null },
    ],
  });
  expect(setsInPlaces(last?.sets ?? []).map((set) => set?.weight ?? null)).toEqual([
    null,
    80,
    null,
    90,
  ]);
  expect(setsInPlaces([])).toEqual([]);
});

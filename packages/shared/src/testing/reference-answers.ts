import type { WeightUnit } from '../model/constants';
import type { SetNumbers } from '../model/exercise';
import type { REFERENCE_PROGRAM, ReferenceExercise } from './reference-history';

// What the reference history (reference-history.ts) comes to, worked out by hand from requirements 7.3, 3.2, «5.2а» and
// «5.2б», never with the code. Every number is exact and not as a screen rounds it: weights in kilograms, a distance in
// kilometres, a time in seconds. 1 lb = 0.45359237 kg, 1 mi = 1.609344 km. A set is given as it was recorded.
//
// Left out: the numbers of «Итоги» (requirements «7.3а»).

/** What of an exercise one workout comes to; a number is absent where its type has no such measure. */
type DayAnswer = {
  readonly day: string;
  /**
   * The main measure: the estimated maximum, the most repetitions in a set, the longest set or the distance; null: the
   * workout has none, and no point on the graph.
   */
  readonly measure: number | null;
  /** «Свой вес»: every set was with help, which counts for nothing, as the exercise has sets without it (7.3). */
  readonly isHelpLeftOut?: true;
  /**
   * The mark of requirements 7.1: higher than at any time before, by the measure those times had then (7.3), so a set
   * without help done since takes no mark away; or the first time without help after times with help alone, with fewer
   * repetitions too (7.3). The very first time has none.
   */
  readonly isRecord: boolean;
  /** «Вес × повторы»: the heaviest weight, and the sum of weight × repetitions. */
  readonly heaviestKg?: number;
  readonly volumeKg?: number;
  /** «Свой вес»: all the repetitions of the workout, those with help too (as the prototype sums them). */
  readonly reps?: number;
  /** «Время»: the time of all the sets. Cardio: of the one set it has. */
  readonly timeSec?: number;
};

type SetAnswer = {
  readonly day: string;
  readonly set: Partial<SetNumbers> & { readonly weightUnit?: WeightUnit };
};

type ExerciseAnswer = {
  /** Every workout it was done in, the earliest first. */
  readonly days: readonly DayAnswer[];
  /** The day of «Лучший раз» with its strongest set, and that of «Прошлый раз», in the whole history. */
  readonly best: SetAnswer;
  readonly last: string;
  /** The days of the same two in the workout of the program it stands in. */
  readonly inProgram?: {
    readonly workout: keyof typeof REFERENCE_PROGRAM;
    readonly best: string;
    readonly last: string;
  };
  readonly heaviest?: SetAnswer;
  readonly biggestVolumeOn?: string;
  /** «Лучший вес на повторы»: the heaviest set of at least so many repetitions. */
  readonly bestForReps?: Readonly<Record<1 | 3 | 5 | 8 | 10, SetAnswer>>;
  /** «Самый большой довесок»; null: nothing was ever added. */
  readonly mostAdded?: SetAnswer | null;
  /** «Дольше всего» of cardio, with a distance or without one. */
  readonly longestOn?: string;
};

const BENCH_225 = { day: '2026-01-01', set: { weight: 225, weightUnit: 'lb', reps: 5 } } as const;
const BENCH_245 = { day: '2026-01-01', set: { weight: 245, weightUnit: 'lb', reps: 1 } } as const;
const ROW_32 = { day: '2025-12-22', set: { weight: 32.5, repsLeft: 7, repsRight: 7 } } as const;
const PRESS_80 = { day: '2025-12-17', set: { weight: 80, reps: 5 } } as const;
const PRESS_67 = { day: '2025-12-10', set: { weight: 67.5, reps: 12 } } as const;

export const REFERENCE_ANSWERS: Readonly<Record<ReferenceExercise, ExerciseAnswer>> = {
  Bench: {
    days: [
      {
        day: '2025-12-08',
        // 90×5: 90 × 36 / 32 = 101.25. 100×2: 100 × 36 / 35 = 102.857…
        measure: 720 / 7,
        isRecord: false,
        heaviestKg: 100,
        // 90×5 + 100×2 = 450 + 200.
        volumeKg: 650,
      },
      {
        day: '2025-12-15',
        // 105×1: the weight itself. 70×12 as 70×10: 70 × 36 / 27 = 93.333…
        measure: 105,
        isRecord: true,
        heaviestKg: 105,
        // 105×1 + 70×12 = 105 + 840: the volume has no limit of repetitions.
        volumeKg: 945,
      },
      {
        day: '2025-12-22',
        // 95×3: 95 × 36 / 34 = 100.588… Neither the warm-up 110×3 (116.47…) nor 120×5, which was not done.
        measure: 1710 / 17,
        isRecord: false,
        heaviestKg: 95,
        // 95×3.
        volumeKg: 285,
      },
      {
        day: '2026-01-01',
        // 225 lb×5: 225 × 36 / 32 = 253.125 lb, × 0.45359237. 245 lb×1: 245 lb.
        measure: 114.81556865625,
        isRecord: true,
        // 245 lb.
        heaviestKg: 111.13013065,
        // 225×5 + 245×1 = 1125 + 245 = 1370 lb.
        volumeKg: 621.4215469,
      },
      {
        day: '2026-01-04',
        // 185 lb×8: 185 × 36 / 29 = 6660 / 29 = 229.655… lb, × 0.45359237.
        measure: 3020.9251842 / 29,
        isRecord: false,
        // 185 lb.
        heaviestKg: 83.91458845,
        // 185×8 = 1480 lb.
        volumeKg: 671.3167076,
      },
    ],
    best: BENCH_225,
    last: '2026-01-04',
    // 102.857… on 8 December against 100.588… on the 22nd.
    inProgram: { workout: 'Upper', best: '2025-12-08', last: '2025-12-22' },
    heaviest: BENCH_245,
    biggestVolumeOn: '2025-12-15',
    bestForReps: {
      1: BENCH_245,
      // 225 lb are 102.06 kg, over 95×3.
      3: BENCH_225,
      5: BENCH_225,
      // 185 lb are 83.91 kg, over 70×12.
      8: { day: '2026-01-04', set: { weight: 185, weightUnit: 'lb', reps: 8 } },
      10: { day: '2025-12-15', set: { weight: 70, weightUnit: 'kg', reps: 12 } },
    },
  },
  Row: {
    days: [
      {
        day: '2025-12-08',
        // 30×12/8 as 30×8: 30 × 36 / 29 = 37.241… 30×8/7 as 30×7: 36.
        measure: 1080 / 29,
        isRecord: false,
        heaviestKg: 30,
        // 30×8 + 30×7 = 240 + 210.
        volumeKg: 450,
      },
      {
        day: '2025-12-22',
        // 32.5×7/7: 32.5 × 36 / 30 = 39. 25×14/11 as 25×11, which counts as 25×10: 25 × 36 / 27 = 33.333…
        measure: 39,
        isRecord: true,
        heaviestKg: 32.5,
        // 32.5×7 + 25×11 = 227.5 + 275.
        volumeKg: 502.5,
      },
    ],
    best: ROW_32,
    last: '2025-12-22',
    inProgram: { workout: 'Upper', best: '2025-12-22', last: '2025-12-22' },
    heaviest: ROW_32,
    biggestVolumeOn: '2025-12-22',
    bestForReps: {
      1: ROW_32,
      3: ROW_32,
      5: ROW_32,
      8: { day: '2025-12-08', set: { weight: 30, repsLeft: 12, repsRight: 8 } },
      // The weaker side did 11.
      10: { day: '2025-12-22', set: { weight: 25, repsLeft: 14, repsRight: 11 } },
    },
  },
  LegPress: {
    days: [
      {
        day: '2025-12-10',
        // 67.5×12 as 67.5×10: 67.5 × 36 / 27 = 90. 60×10: 80.
        measure: 90,
        isRecord: false,
        heaviestKg: 67.5,
        // 67.5×12 + 60×10 = 810 + 600.
        volumeKg: 1410,
      },
      {
        day: '2025-12-17',
        // 80×5: 80 × 36 / 32 = 90. 75×5: 84.375. As much as before is no record.
        measure: 90,
        isRecord: false,
        heaviestKg: 80,
        // 80×5 + 75×5 = 400 + 375.
        volumeKg: 775,
      },
    ],
    // Both are 90, and 12 repetitions are more than 5.
    best: PRESS_67,
    last: '2025-12-17',
    inProgram: { workout: 'Lower', best: '2025-12-10', last: '2025-12-17' },
    heaviest: PRESS_80,
    biggestVolumeOn: '2025-12-10',
    bestForReps: { 1: PRESS_80, 3: PRESS_80, 5: PRESS_80, 8: PRESS_67, 10: PRESS_67 },
  },
  PullUp: {
    days: [
      // 12 repetitions were with 20 kg of help, and 8 without. 12 + 8.
      { day: '2025-12-10', measure: 8, isRecord: false, reps: 20 },
      // 6 with 10 kg added, 9 without. 6 + 9.
      { day: '2025-12-17', measure: 9, isRecord: true, reps: 15 },
      // 12 with help alone, after days without it: no measure, no point and no record.
      { day: '2025-12-27', measure: null, isHelpLeftOut: true, isRecord: false, reps: 12 },
      // 7 + 6.
      { day: '2026-01-04', measure: 7, isRecord: false, reps: 13 },
    ],
    best: { day: '2025-12-17', set: { weight: 0, reps: 9 } },
    last: '2026-01-04',
    inProgram: { workout: 'Lower', best: '2025-12-17', last: '2026-01-04' },
    // +10×7 over +10×6.
    mostAdded: { day: '2026-01-04', set: { weight: 10, reps: 7 } },
  },
  AssistedPullUp: {
    // It was never done without help, so the sets with it count.
    days: [
      { day: '2025-12-15', measure: 8, isRecord: false, reps: 8 },
      { day: '2025-12-27', measure: 10, isRecord: true, reps: 10 },
    ],
    best: { day: '2025-12-27', set: { weight: -15, reps: 10 } },
    last: '2025-12-27',
    mostAdded: null,
  },
  AssistedDip: {
    days: [
      { day: '2025-12-15', measure: null, isHelpLeftOut: true, isRecord: false, reps: 8 },
      // 10 over 8, when every set was with help.
      { day: '2025-12-27', measure: null, isHelpLeftOut: true, isRecord: true, reps: 10 },
      // The first without help: a record though 6 is fewer than 10, and it leaves the two days before without a measure.
      { day: '2026-01-01', measure: 6, isRecord: true, reps: 6 },
    ],
    best: { day: '2026-01-01', set: { weight: 0, reps: 6 } },
    last: '2026-01-01',
    mostAdded: null,
  },
  Plank: {
    days: [
      // 60 + 90 + 45.
      { day: '2025-12-10', measure: 90, isRecord: false, timeSec: 195 },
      // 80 + 80 + 80.
      { day: '2025-12-17', measure: 80, isRecord: false, timeSec: 240 },
    ],
    best: { day: '2025-12-10', set: { timeSec: 90 } },
    last: '2025-12-17',
    inProgram: { workout: 'Lower', best: '2025-12-10', last: '2025-12-17' },
  },
  Run: {
    days: [
      { day: '2025-12-27', measure: 5, isRecord: false, timeSec: 1500 },
      // 3.5 mi × 1.609344.
      { day: '2026-01-01', measure: 5.632704, isRecord: true, timeSec: 1900 },
      // Without a distance.
      { day: '2026-01-04', measure: null, isRecord: false, timeSec: 3600 },
    ],
    best: { day: '2026-01-01', set: { distance: 3.5, timeSec: 1900 } },
    last: '2026-01-04',
    longestOn: '2026-01-04',
  },
  Dips: {
    days: [
      // 60×20 were «Вес × повторы»: no time of «Свой вес».
      { day: '2025-12-10', measure: null, isRecord: false },
      { day: '2025-12-17', measure: 12, isRecord: false, reps: 12 },
      { day: '2026-01-04', measure: 13, isRecord: true, reps: 13 },
    ],
    best: { day: '2026-01-04', set: { weight: 0, reps: 13 } },
    last: '2026-01-04',
    inProgram: { workout: 'Lower', best: '2026-01-04', last: '2026-01-04' },
    mostAdded: null,
  },
};

type WorkoutAnswer = {
  readonly day: string;
  /** The workout of the program it was started from; null: of none. */
  readonly name: string | null;
  /** Every one began at ten and ended at eleven, without a pause. */
  readonly minutes: 60;
  /** Its done working sets: neither a warm-up nor a set that was not done. */
  readonly sets: number;
  readonly exercises: readonly ReferenceExercise[];
};

/** What «История» says of each workout (requirements 7.1), the latest first. */
export const REFERENCE_WORKOUTS: readonly WorkoutAnswer[] = [
  // 2 + 1 + 1 + 1.
  {
    day: '2026-01-04',
    name: 'Низ',
    minutes: 60,
    sets: 5,
    exercises: ['PullUp', 'Dips', 'Bench', 'Run'],
  },
  // 2 + 1 + 1.
  {
    day: '2026-01-01',
    name: null,
    minutes: 60,
    sets: 4,
    exercises: ['Bench', 'Run', 'AssistedDip'],
  },
  // 1 + 1 + 1 + 1.
  {
    day: '2025-12-27',
    name: null,
    minutes: 60,
    sets: 4,
    exercises: ['Run', 'AssistedPullUp', 'AssistedDip', 'PullUp'],
  },
  // The bench press has 95×3 alone: 110×3 was a warm-up, and 120×5 was not done. 1 + 2.
  { day: '2025-12-22', name: 'Верх', minutes: 60, sets: 3, exercises: ['Bench', 'Row'] },
  // 2 + 2 + 3 + 1.
  {
    day: '2025-12-17',
    name: 'Низ',
    minutes: 60,
    sets: 8,
    exercises: ['LegPress', 'PullUp', 'Plank', 'Dips'],
  },
  // 2 + 1 + 1.
  {
    day: '2025-12-15',
    name: null,
    minutes: 60,
    sets: 4,
    exercises: ['Bench', 'AssistedPullUp', 'AssistedDip'],
  },
  // 2 + 2 + 3 + 1.
  {
    day: '2025-12-10',
    name: 'Низ',
    minutes: 60,
    sets: 8,
    exercises: ['LegPress', 'PullUp', 'Plank', 'Dips'],
  },
  // 2 + 2, each of the second in two numbers.
  { day: '2025-12-08', name: 'Верх', minutes: 60, sets: 4, exercises: ['Bench', 'Row'] },
];

import { DEFAULT_CARDIO_FIELDS } from '../exercise/exercise-type';
import { cardioFlagsOf } from '../model/cardio-fields';
import { DISTANCE_UNIT, WEIGHT_UNIT } from '../model/constants';
import type { Exercise } from '../model/exercise';
import { EXERCISE_TYPE, MUSCLE_GROUP, SIDES } from '../model/exercise-constants';
import type { CatalogEdits } from '../model/exercise-edits';
import { testUuid } from './ids';

// Whom the long history is of (long-history.ts): the exercises, how their numbers grow over all the years, and the
// two programs. What a catalog exercise is and records, the catalog says.

/** From the first day of the history to its last one. */
type Growth = readonly [from: number, to: number];

/** An exercise and the numbers of its sets, each it records: a weight in kg and a distance in km, whatever its units. */
export type Trained = {
  /** Its id in the library (namedExerciseOf). */
  readonly key: string;
  /** What an own one is; a catalog one has none. */
  readonly own?: Partial<Exercise>;
  readonly kg?: Growth;
  readonly km?: Growth;
  readonly timeSec?: Growth;
  readonly reps?: number;
  readonly isWarmedUp?: boolean;
  /** What the user set of a catalog one in the middle of the history; before that it is as the catalog has it. */
  readonly later?: Partial<CatalogEdits>;
};

const BENCH: Trained = { key: 'barbell-bench-press', kg: [50, 110], reps: 6, isWarmedUp: true };
const SQUAT: Trained = { key: 'back-squat', kg: [60, 150], reps: 6, isWarmedUp: true };
const DEADLIFT: Trained = { key: 'deadlift', kg: [80, 190], reps: 5, isWarmedUp: true };
const OVERHEAD: Trained = { key: 'overhead-press', kg: [30, 70], reps: 6, isWarmedUp: true };
const BARBELL_ROW: Trained = { key: 'barbell-row', kg: [40, 95], reps: 8 };
const LEG_PRESS: Trained = { key: 'leg-press', kg: [100, 280], reps: 12 };
const PULLDOWN: Trained = { key: 'lat-pulldown', kg: [40, 85], reps: 10 };
const LEG_CURL: Trained = { key: 'lying-leg-curl', kg: [25, 65], reps: 12 };
const CALF: Trained = { key: 'standing-calf-raise', kg: [40, 120], reps: 15 };
const LATERAL: Trained = { key: 'lateral-raise', kg: [6, 16], reps: 15 };
const CURL: Trained = { key: 'barbell-curl', kg: [20, 45], reps: 10 };
const PUSHDOWN: Trained = { key: 'triceps-pushdown', kg: [15, 45], reps: 12 };

const INCLINE: Trained = {
  key: 'incline-dumbbell-bench-press',
  kg: [16, 40],
  reps: 10,
  later: { weightUnit: WEIGHT_UNIT.Lb },
};
const DUMBBELL_ROW: Trained = {
  key: 'dumbbell-row',
  kg: [16, 44],
  reps: 10,
  later: { sides: SIDES.Apart },
};
const SPLIT_SQUAT: Trained = {
  key: 'bulgarian-split-squat',
  kg: [8, 30],
  reps: 10,
  later: { sides: SIDES.Apart },
};

const PULL_UP: Trained = { key: 'pull-up', kg: [0, 30], reps: 8 };
/** With less and less help. */
const ASSISTED_DIP: Trained = { key: 'assisted-dip', kg: [-40, -5], reps: 10 };
const LEG_RAISE: Trained = { key: 'hanging-leg-raise', kg: [0, 10], reps: 12 };

const PLANK: Trained = { key: 'plank', timeSec: [40, 180] };
const DEAD_HANG: Trained = { key: 'dead-hang', timeSec: [20, 90] };

const RUN: Trained = {
  key: 'running',
  km: [1, 3],
  timeSec: [420, 840],
  later: { distanceUnit: DISTANCE_UNIT.Mi },
};
const ROWER: Trained = { key: 'rowing-machine', km: [0.5, 2], timeSec: [180, 480] };
const JUMP_ROPE: Trained = { key: 'jump-rope', timeSec: [60, 240], reps: 100 };

/** Below the ids of a history (makeHistory) and over those that tests give by hand. */
const FIRST_OWN_ID = 7_000_000;
/** Of the rows of the library and of the programs that nothing here names. */
export const FIRST_LIBRARY_ID = FIRST_OWN_ID + 1_000;

const SMITH: Trained = {
  key: testUuid(FIRST_OWN_ID),
  own: { name: 'Жим в Смите', muscleGroup: MUSCLE_GROUP.Chest },
  kg: [40, 100],
  reps: 8,
};
const RUCK: Trained = {
  key: testUuid(FIRST_OWN_ID + 1),
  own: {
    name: 'Ходьба с рюкзаком',
    type: EXERCISE_TYPE.Cardio,
    ...cardioFlagsOf(DEFAULT_CARDIO_FIELDS),
  },
  km: [0.5, 1.5],
  timeSec: [420, 900],
};
/** Done in the first program only. */
export const ARCHIVED: Trained = {
  key: testUuid(FIRST_OWN_ID + 2),
  own: { name: 'Рычажный жим у окна', muscleGroup: MUSCLE_GROUP.Shoulders },
  kg: [20, 80],
  reps: 10,
};

/** An exercise of a workout of a program, with how many working sets. */
type Planned = readonly [exercise: Trained, sets: number, isWithPrevious?: true];
/** In a superset with the exercise above it. Neither is warmed up, so all their sets go in rounds. */
const WITH_PREVIOUS = true;
export type PlannedProgram = {
  readonly name: string;
  readonly workouts: readonly { readonly name: string; readonly exercises: readonly Planned[] }[];
};

/** Six to eight exercises each, so that a workout with one skipped still has five. */
export const FIRST_PROGRAM: PlannedProgram = {
  name: 'Верх и низ',
  workouts: [
    {
      name: 'Верх А',
      exercises: [
        [BENCH, 5],
        [BARBELL_ROW, 4],
        [ARCHIVED, 4],
        [PULLDOWN, 4],
        [CURL, 3],
        [PLANK, 3],
      ],
    },
    {
      name: 'Низ А',
      exercises: [
        [SQUAT, 5],
        [LEG_PRESS, 4],
        [LEG_CURL, 4],
        [CALF, 4],
        [LEG_RAISE, 4],
        [RUN, 3],
      ],
    },
    {
      name: 'Верх Б',
      exercises: [
        [OVERHEAD, 5],
        [PULL_UP, 4],
        [INCLINE, 4],
        [DUMBBELL_ROW, 4],
        [LATERAL, 4],
        [PUSHDOWN, 3, WITH_PREVIOUS],
        [DEAD_HANG, 3],
      ],
    },
    {
      name: 'Низ Б',
      exercises: [
        [DEADLIFT, 5],
        [SPLIT_SQUAT, 4],
        [LEG_CURL, 4],
        [CALF, 4],
        [LEG_RAISE, 3],
        [PLANK, 3],
        [ROWER, 3],
      ],
    },
  ],
};
export const SECOND_PROGRAM: PlannedProgram = {
  name: 'Мой сплит',
  workouts: [
    {
      name: 'Грудь и плечи',
      exercises: [
        [BENCH, 5],
        [OVERHEAD, 4],
        [INCLINE, 4],
        [SMITH, 4],
        [ASSISTED_DIP, 3],
        [LATERAL, 4],
        [PUSHDOWN, 4, WITH_PREVIOUS],
      ],
    },
    {
      name: 'Ноги',
      exercises: [
        [SQUAT, 5],
        [SPLIT_SQUAT, 4],
        [LEG_PRESS, 4],
        [LEG_CURL, 4],
        [CALF, 4],
        [RUCK, 3],
      ],
    },
    {
      name: 'Спина',
      exercises: [
        [DEADLIFT, 5],
        [PULL_UP, 4],
        [DUMBBELL_ROW, 4],
        [PULLDOWN, 4],
        [CURL, 4],
        [DEAD_HANG, 3],
        [ROWER, 3],
      ],
    },
    {
      name: 'Всё тело',
      exercises: [
        [SQUAT, 4],
        [BENCH, 4],
        [BARBELL_ROW, 4],
        [LEG_RAISE, 3],
        [CURL, 3],
        [PLANK, 3],
        [JUMP_ROPE, 3],
        [RUN, 3],
      ],
    },
  ],
};

/** Every exercise that is not in the archive: those a workout without a program is made of. */
export const TRAINED: readonly Trained[] = [
  ...new Set(
    [FIRST_PROGRAM, SECOND_PROGRAM].flatMap(({ workouts }) =>
      workouts.flatMap(({ exercises }) => exercises.map(([exercise]) => exercise)),
    ),
  ),
].filter((exercise) => exercise !== ARCHIVED);

import type { Recording } from '../exercise/exercise-type';
import { cardioFlagsOf } from '../model/cardio-fields';
import { DISTANCE_UNIT, WEIGHT_UNIT } from '../model/constants';
import type { SetNumbers } from '../model/exercise';
import { CARDIO_FIELD, EXERCISE_TYPE, type ExerciseType, SIDES } from '../model/exercise-constants';
import { STARTED_FROM_NONE } from '../model/program';
import { TABLE_NAME } from '../model/row-change-tables';
import type { WorkoutExercise, WorkoutSet } from '../model/workout';
import { makeHistory, type PastCard, type PastWorkout } from './history';
import { TEST_ID, testUuid } from './ids';
import type { MemorySeed } from './memory-store';
import { makeExercise } from './rows';

// A small history that a person can check with a pencil; what it comes to is worked out by hand beside it
// (reference-answers.ts). A change here is a change there.

type Exercise = {
  /** Its id in the library (exerciseKeyOf). */
  readonly key: string;
  /** What it records now. */
  readonly records: Recording;
};

const inCatalog = (key: string, type: ExerciseType): Exercise => ({
  key,
  records: { ...cardioFlagsOf([]), type },
});

export const REFERENCE_EXERCISE = {
  Bench: inCatalog('barbell-bench-press', EXERCISE_TYPE.WeightReps),
  Row: inCatalog('dumbbell-row', EXERCISE_TYPE.WeightReps),
  LegPress: inCatalog('leg-press', EXERCISE_TYPE.WeightReps),
  PullUp: inCatalog('pull-up', EXERCISE_TYPE.Bodyweight),
  AssistedPullUp: inCatalog('assisted-pull-up', EXERCISE_TYPE.Bodyweight),
  AssistedDip: inCatalog('assisted-dip', EXERCISE_TYPE.Bodyweight),
  Plank: inCatalog('plank', EXERCISE_TYPE.Time),
  Run: {
    key: 'running',
    records: {
      ...cardioFlagsOf([CARDIO_FIELD.Distance, CARDIO_FIELD.Time]),
      type: EXERCISE_TYPE.Cardio,
    },
  },
  /** The user's own one: «Вес × повторы» until the middle of December, «Свой вес» since. */
  Dips: {
    key: TEST_ID.Exercise,
    records: { ...cardioFlagsOf([]), type: EXERCISE_TYPE.Bodyweight },
  },
} as const satisfies Readonly<Record<string, Exercise>>;
export type ReferenceExercise = keyof typeof REFERENCE_EXERCISE;

const DIPS = makeExercise({ id: TEST_ID.Exercise, name: 'Брусья', type: EXERCISE_TYPE.Bodyweight });

/** The two workouts of a program, and their exercises there by the rows of the program. */
export const REFERENCE_PROGRAM = {
  Upper: {
    id: testUuid(800),
    name: 'Верх',
    rows: { Bench: testUuid(810), Row: testUuid(811) },
  },
  Lower: {
    id: testUuid(801),
    name: 'Низ',
    rows: {
      LegPress: testUuid(820),
      PullUp: testUuid(821),
      Plank: testUuid(822),
      Dips: testUuid(823),
    },
  },
} as const;
type ProgramWorkout = {
  readonly id: string;
  readonly name: string;
  readonly rows: Readonly<Partial<Record<ReferenceExercise, string>>>;
};

type Numbers = Partial<SetNumbers> & Partial<Pick<WorkoutSet, 'isWarmUp' | 'isDone' | 'doneAt'>>;
const lifted = (weight: number, reps: number): Numbers => ({ weight, reps });
const apart = (weight: number, repsLeft: number, repsRight: number): Numbers => ({
  weight,
  repsLeft,
  repsRight,
});
const held = (timeSec: number): Numbers => ({ timeSec });
const ran = (distance: number | null, timeSec: number): Numbers => ({ distance, timeSec });
const warmUp = (set: Numbers): Numbers => ({ ...set, isWarmUp: true });
const notDone = (set: Numbers): Numbers => ({ ...set, doneAt: null });
/** Done, and nobody knows when: added to the workout in the history. */
const doneSometime = (set: Numbers): Numbers => ({ ...set, isDone: true, doneAt: null });

type Done = {
  readonly exercise: ReferenceExercise;
  readonly sets: readonly Numbers[];
  readonly settings: Partial<WorkoutExercise>;
};
const did = (
  exercise: ReferenceExercise,
  sets: readonly Numbers[],
  settings: Partial<WorkoutExercise> = {},
): Done => ({ exercise, sets, settings });

/** Its sets were done at half past ten; a place is among the sets of the same kind. */
const cardOf = (
  day: string,
  from: ProgramWorkout | null,
  { exercise, sets, settings }: Done,
): PastCard => {
  const { key, records } = REFERENCE_EXERCISE[exercise];
  const warmUps = sets.filter(({ isWarmUp }) => isWarmUp).length;
  return {
    key,
    isOwn: key === DIPS.id,
    settings: { ...records, programExerciseId: from?.rows[exercise] ?? null, ...settings },
    sets: sets.map((set, at) => ({
      doneAt: `${day}T10:30:00.000Z`,
      position: set.isWarmUp ? at : at - warmUps,
      ...set,
    })),
  };
};

/** A workout from ten to eleven. */
const workoutOn = (
  localDay: string,
  from: ProgramWorkout | null,
  ...done: readonly Done[]
): PastWorkout => ({
  workout: {
    localDay,
    startedAt: `${localDay}T10:00:00.000Z`,
    finishedAt: `${localDay}T11:00:00.000Z`,
    ...(from === null
      ? STARTED_FROM_NONE
      : { programWorkoutId: from.id, programWorkoutName: from.name, programName: 'Верх / Низ' }),
  },
  cards: done.map((one) => cardOf(localDay, from, one)),
});

const SIDES_APART = { sides: SIDES.Apart };
const POUNDS = { weightUnit: WEIGHT_UNIT.Lb };
const MILES = { distanceUnit: DISTANCE_UNIT.Mi };
const { Upper, Lower } = REFERENCE_PROGRAM;

const PAST: readonly PastWorkout[] = [
  workoutOn(
    '2025-12-08',
    Upper,
    did('Bench', [lifted(90, 5), lifted(100, 2)]),
    did('Row', [apart(30, 12, 8), apart(30, 8, 7)], SIDES_APART),
  ),
  workoutOn(
    '2025-12-10',
    Lower,
    did('LegPress', [doneSometime(lifted(67.5, 12)), lifted(60, 10)]),
    did('PullUp', [lifted(-20, 12), lifted(0, 8)]),
    did('Plank', [held(60), held(90), held(45)]),
    did('Dips', [lifted(60, 20)], { type: EXERCISE_TYPE.WeightReps }),
  ),
  workoutOn(
    '2025-12-15',
    null,
    did('Bench', [lifted(105, 1), lifted(70, 12)]),
    did('AssistedPullUp', [lifted(-20, 8)]),
    did('AssistedDip', [lifted(-20, 8)]),
  ),
  workoutOn(
    '2025-12-17',
    Lower,
    did('LegPress', [lifted(80, 5), lifted(75, 5)]),
    did('PullUp', [lifted(10, 6), lifted(0, 9)]),
    did('Plank', [held(80), held(80), held(80)]),
    did('Dips', [lifted(0, 12)]),
  ),
  workoutOn(
    '2025-12-22',
    Upper,
    did('Bench', [warmUp(lifted(110, 3)), lifted(95, 3), notDone(lifted(120, 5))]),
    did('Row', [apart(32.5, 7, 7), apart(25, 14, 11)], SIDES_APART),
  ),
  workoutOn(
    '2025-12-27',
    null,
    did('Run', [doneSometime(ran(5, 1500))]),
    did('AssistedPullUp', [lifted(-15, 10)]),
    did('AssistedDip', [lifted(-15, 10)]),
    did('PullUp', [lifted(-20, 12)]),
  ),
  workoutOn(
    '2026-01-01',
    null,
    did('Bench', [lifted(225, 5), lifted(245, 1)], POUNDS),
    did('Run', [ran(3.5, 1900)], MILES),
    did('AssistedDip', [lifted(0, 6)]),
  ),
  workoutOn(
    '2026-01-04',
    Lower,
    did('PullUp', [lifted(10, 7), lifted(0, 6)]),
    did('Dips', [lifted(0, 13)]),
    // Put in by hand: they are no exercises of that workout of the program.
    did('Bench', [lifted(185, 8)], POUNDS),
    did('Run', [ran(null, 3600)], MILES),
  ),
];

/** The rows of it, with the own exercise; the catalog as it ships has to be there. */
export const REFERENCE_HISTORY: MemorySeed = {
  [TABLE_NAME.Exercises]: [DIPS],
  ...makeHistory(PAST),
};

import { cardSettingsOf, localDayOf, MS_PER_DAY, restAfter } from '@setvik/shared/workout';
import {
  EXERCISE_SETS_MAX,
  EXERCISE_TYPE,
  MS_PER_SECOND,
  namedExerciseOf,
  REPS_MAX,
  SET_TIMER_MODE,
  type SideReps,
  SIDES,
  TABLE_NAME,
  WEIGHT_MAX,
  WEIGHT_UNIT,
  type WorkoutExercise,
} from '@setvik/shared/model';
import {
  makeExercise,
  makeHistory,
  makeSettings,
  makeSetTimer,
  makeWorkout,
  makeWorkoutExercise,
  makeWorkoutSet,
  type MemorySeed,
  testUuid,
} from '@setvik/shared/testing';

import { systemZone } from '../runtime/system-clock';
import {
  PREVIEW_CATALOG,
  PREVIEW_EXERCISE,
  PREVIEW_LONGEST_NAMED,
  PREVIEW_WORKOUT,
  type PreviewWorkout,
} from './preview-query';

/** How long the workout of a preview runs when it opens, or ran until it was paused. */
const RUNS_FOR_MS = (12 * 60 + 34) * MS_PER_SECOND;

/** How long ago something was last done in a paused workout: any time past the pause. */
const HOUR_SEC = 60 * 60;
const IDLE_FOR_SEC: Partial<Record<PreviewWorkout, number>> = {
  [PREVIEW_WORKOUT.Paused]: HOUR_SEC,
  [PREVIEW_WORKOUT.PausedUndone]: HOUR_SEC,
  [PREVIEW_WORKOUT.PausedRunning]: HOUR_SEC,
  [PREVIEW_WORKOUT.PausedDays]: (3 * MS_PER_DAY) / MS_PER_SECOND,
};

type Card = {
  /** Its id in the library (namedExerciseOf). */
  readonly exercise: string;
  readonly isOwn?: boolean;
  /** The weight and the repetitions of each set. */
  readonly sets: readonly (readonly [number | null, number | null])[];
  /** The repetitions of the first sets for the left and the right side, in place of the one number of its `sets`. */
  readonly sides?: readonly SideReps[];
  /** What it records, when the library says something else or it has a time. */
  readonly recording?: Partial<WorkoutExercise>;
  /** What it records and the time of each of its sets, of an exercise with a time. */
  readonly timed?: { readonly recording: Partial<WorkoutExercise>; readonly timeSec: number };
  /** How many of them are done. */
  readonly done: number;
  /** In one superset with the exercise before it. */
  readonly isWithPrevious?: boolean;
};

const SQUAT = PREVIEW_CATALOG.Squat;
const EIGHT = [80, 8] as const;
const HEAVY = [102.5, 5] as const;
const LIGHT = [90, 8] as const;
const TWENTY = [20, null] as const;
const DEADLIFT = PREVIEW_CATALOG.Untouched;

/** An exercise with a set done, and one that waits for the rest after it. */
const WITH_REST: readonly Card[] = [
  { exercise: SQUAT, sets: [EIGHT, EIGHT, EIGHT, EIGHT, EIGHT], done: 1 },
  {
    exercise: DEADLIFT,
    sets: [
      [100, 5],
      [100, 5],
      [100, 5],
    ],
    done: 0,
  },
];

/** The rest of a preview that has one: how long ago the set before it was done, in seconds. */
const RESTS_FOR_SEC: Partial<Record<PreviewWorkout, number>> = {
  [PREVIEW_WORKOUT.Resting]: 30,
  [PREVIEW_WORKOUT.RestOver]: 102,
  [PREVIEW_WORKOUT.TimedResting]: 30,
};

/** The set of a preview that runs, the second of the first exercise: how long ago its time began, in seconds. */
const RUNS_SET_FOR_SEC: Partial<Record<PreviewWorkout, number>> = {
  [PREVIEW_WORKOUT.TimedRunning]: 5,
  [PREVIEW_WORKOUT.TimedOver]: 31,
  [PREVIEW_WORKOUT.PausedRunning]: HOUR_SEC,
};

const NOTHING = [null, null] as const;

/** 20×10, 20×10 and 20×10/8. */
const SIDED: Omit<Card, 'done'> = {
  exercise: PREVIEW_CATALOG.Sided,
  recording: { sides: SIDES.Apart },
  sets: [TWENTY, TWENTY, TWENTY],
  sides: [
    { repsLeft: 10, repsRight: 10 },
    { repsLeft: 10, repsRight: 10 },
    { repsLeft: 10, repsRight: 8 },
  ],
};

/** Three sets of 0:25, the first of them done. */
const PLANK: Card = {
  exercise: PREVIEW_CATALOG.Timed,
  timed: { recording: { type: EXERCISE_TYPE.Time }, timeSec: 25 },
  sets: [NOTHING, NOTHING, NOTHING],
  done: 1,
};
const PLANK_UNTIL_STOPPED: Card = {
  ...PLANK,
  timed: {
    recording: { type: EXERCISE_TYPE.Time, timerMode: SET_TIMER_MODE.UntilStopped },
    timeSec: 25,
  },
};
/** As many sets as an exercise may have, each with the largest numbers it may have. */
const LONGEST: Card = {
  exercise: PREVIEW_CATALOG.LongName,
  recording: { type: EXERCISE_TYPE.WeightReps },
  sets: Array.from(
    { length: EXERCISE_SETS_MAX },
    () => [WEIGHT_MAX[WEIGHT_UNIT.Kg], REPS_MAX] as const,
  ),
  done: 20,
};
const LONGEST_WORDS: Omit<Card, 'done'> = {
  exercise: PREVIEW_LONGEST_NAMED.Words,
  isOwn: true,
  sets: [EIGHT, EIGHT, EIGHT, EIGHT, EIGHT],
};
const LONGEST_WORD: Omit<Card, 'done'> = {
  ...LONGEST_WORDS,
  exercise: PREVIEW_LONGEST_NAMED.OneWord,
};
const WAITING: Card = { exercise: SQUAT, sets: [EIGHT, EIGHT, EIGHT], done: 0 };

const CARDS: Readonly<Record<PreviewWorkout, readonly Card[]>> = {
  [PREVIEW_WORKOUT.None]: [],
  [PREVIEW_WORKOUT.Empty]: [],
  [PREVIEW_WORKOUT.First]: [
    { exercise: SQUAT, sets: [EIGHT, EIGHT, EIGHT, EIGHT, EIGHT], done: 0 },
  ],
  [PREVIEW_WORKOUT.Middle]: [
    { exercise: SQUAT, sets: [EIGHT, EIGHT, EIGHT, EIGHT, EIGHT], done: 2 },
  ],
  [PREVIEW_WORKOUT.Last]: [{ exercise: SQUAT, sets: [EIGHT, EIGHT, EIGHT, EIGHT, EIGHT], done: 4 }],
  [PREVIEW_WORKOUT.Unfilled]: [{ exercise: SQUAT, sets: [[null, null]], done: 0 }],
  [PREVIEW_WORKOUT.Past]: [{ exercise: SQUAT, sets: [EIGHT, EIGHT, EIGHT], done: 1 }],
  [PREVIEW_WORKOUT.Sides]: [
    {
      ...SIDED,
      sides: [
        { repsLeft: 10, repsRight: 8 },
        { repsLeft: 10, repsRight: 10 },
        { repsLeft: 10, repsRight: 8 },
      ],
      done: 1,
    },
  ],
  [PREVIEW_WORKOUT.BothKinds]: [
    {
      exercise: SQUAT,
      sets: [TWENTY, [20, 5], [20, 5], [20, 5]],
      sides: [{ repsLeft: 5, repsRight: 5 }],
      done: 2,
    },
    { ...SIDED, done: 0 },
  ],
  [PREVIEW_WORKOUT.Own]: [
    { exercise: PREVIEW_EXERCISE.InGroup, isOwn: true, sets: [EIGHT, EIGHT, EIGHT], done: 2 },
  ],
  [PREVIEW_WORKOUT.Resting]: WITH_REST,
  [PREVIEW_WORKOUT.RestOver]: WITH_REST,
  [PREVIEW_WORKOUT.Timed]: [PLANK],
  [PREVIEW_WORKOUT.TimedRunning]: [PLANK, WAITING],
  [PREVIEW_WORKOUT.TimedOver]: [PLANK_UNTIL_STOPPED, WAITING],
  [PREVIEW_WORKOUT.TimedResting]: [PLANK, WAITING],
  [PREVIEW_WORKOUT.TimedCardio]: [
    {
      exercise: PREVIEW_CATALOG.TimedCardio,
      timed: {
        recording: { type: EXERCISE_TYPE.Cardio, recordsDistance: true, recordsTime: true },
        timeSec: 600,
      },
      sets: [NOTHING, NOTHING],
      done: 1,
    },
  ],
  // «А3 Б2» are done next, with a rest after them.
  [PREVIEW_WORKOUT.Superset]: [
    { exercise: SQUAT, sets: [EIGHT, EIGHT, EIGHT, EIGHT, EIGHT], done: 1 },
    {
      exercise: DEADLIFT,
      sets: [LIGHT, LIGHT, LIGHT, LIGHT, LIGHT],
      done: 1,
      isWithPrevious: true,
    },
    { exercise: PREVIEW_CATALOG.Edited, sets: [EIGHT, EIGHT, EIGHT], done: 0 },
  ],
  [PREVIEW_WORKOUT.SupersetToBegin]: [
    WAITING,
    { exercise: DEADLIFT, sets: [LIGHT, LIGHT, LIGHT], done: 0, isWithPrevious: true },
    { exercise: PREVIEW_CATALOG.Edited, sets: [EIGHT, EIGHT, EIGHT], done: 0 },
  ],
  [PREVIEW_WORKOUT.SupersetTimed]: [
    { ...PLANK, sets: Array.from({ length: 12 }, () => NOTHING), done: 9 },
    {
      exercise: PREVIEW_CATALOG.LongName,
      recording: { type: EXERCISE_TYPE.WeightReps },
      sets: [EIGHT, EIGHT, EIGHT, EIGHT, EIGHT, EIGHT],
      done: 1,
      isWithPrevious: true,
    },
    { exercise: SQUAT, sets: [EIGHT, EIGHT, EIGHT], done: 0 },
  ],
  [PREVIEW_WORKOUT.Limits]: [LONGEST, LONGEST, { ...LONGEST, isWithPrevious: true }],
  // One of them begun, the superset in the middle of a round.
  [PREVIEW_WORKOUT.LongestNames]: [
    { ...LONGEST_WORDS, done: 1 },
    { ...LONGEST_WORD, done: 0 },
    { ...LONGEST_WORDS, done: 0, isWithPrevious: true },
    { ...LONGEST_WORD, done: 0 },
  ],
  [PREVIEW_WORKOUT.Paused]: [{ ...WAITING, done: 1 }],
  [PREVIEW_WORKOUT.PausedUndone]: [WAITING],
  [PREVIEW_WORKOUT.PausedDays]: [{ ...WAITING, done: 1 }],
  [PREVIEW_WORKOUT.PausedRunning]: [PLANK_UNTIL_STOPPED],
  [PREVIEW_WORKOUT.Several]: [
    { exercise: SQUAT, sets: [EIGHT, EIGHT, EIGHT], done: 3 },
    {
      exercise: DEADLIFT,
      sets: [
        [100, 5],
        [100, 5],
        [100, 5],
      ],
      done: 1,
    },
    {
      exercise: PREVIEW_CATALOG.Edited,
      sets: [
        [80, 5],
        [90, 5],
      ],
      done: 0,
    },
  ],
};

const SETTINGS = cardSettingsOf(makeExercise({ weightUnit: WEIGHT_UNIT.Kg }), makeSettings());

/** The finished workouts of a preview that has any, the last first: how long ago each was, and its sets. */
const PAST: readonly { readonly daysAgo: number; readonly cards: readonly Omit<Card, 'done'>[] }[] =
  [
    {
      daysAgo: 4,
      cards: [
        { exercise: SQUAT, sets: [HEAVY, HEAVY, [100, 5]] },
        { exercise: DEADLIFT, sets: [LIGHT, LIGHT, LIGHT] },
      ],
    },
    {
      daysAgo: 9,
      cards: [
        { exercise: SQUAT, sets: [[100, 5]] },
        // Its best time: 100×5 is stronger than 90×8.
        {
          exercise: DEADLIFT,
          sets: [
            [95, 5],
            [100, 5],
          ],
        },
      ],
    },
    { daysAgo: 400, cards: [{ exercise: DEADLIFT, sets: [[80, 5]] }] },
  ];

/** The local day of a workout of a preview that was that many days ago. */
export const dayBefore = (now: Date, daysAgo: number): string =>
  localDayOf(new Date(now.getTime() - daysAgo * MS_PER_DAY), systemZone);

const PAST_OF: Partial<Record<PreviewWorkout, typeof PAST>> = {
  [PREVIEW_WORKOUT.Past]: PAST,
  [PREVIEW_WORKOUT.Sides]: [{ daysAgo: 4, cards: [SIDED] }],
};

const historyBefore = (now: Date, past: typeof PAST): MemorySeed =>
  makeHistory(
    past.map(({ daysAgo, cards }) => ({
      workout: { localDay: dayBefore(now, daysAgo) },
      cards: cards.map(({ exercise, recording, sets, sides }) => ({
        key: exercise,
        settings: { ...SETTINGS, ...recording },
        sets: sets.map(([weight, reps], at) => ({ weight, reps, ...sides?.[at] })),
      })),
    })),
  );

const FIRST_CARD_ID = 300;
const FIRST_SET_ID = 320;
const setIdOf = (place: number, position: number): string =>
  testUuid(FIRST_SET_ID + place * EXERCISE_SETS_MAX + position);

/** The rows of the running workout of a preview, which began a while before `now`, and of those before it. */
export const previewWorkoutSeed = (workout: PreviewWorkout, now: Date): MemorySeed => {
  if (workout === PREVIEW_WORKOUT.None) return {};
  const cards = CARDS[workout].map((card, position) => ({
    ...card,
    position,
    id: testUuid(FIRST_CARD_ID + position),
  }));
  const lastActionAt = new Date(now.getTime() - (IDLE_FOR_SEC[workout] ?? 0) * MS_PER_SECOND);
  const startedAt = new Date(lastActionAt.getTime() - RUNS_FOR_MS);
  const restsFor = RESTS_FOR_SEC[workout];
  const doneAt = new Date(now.getTime() - (restsFor ?? 0) * MS_PER_SECOND).toISOString();
  const rest = restsFor === undefined ? null : restAfter(setIdOf(0, 0), doneAt, SETTINGS.restSec);
  // After a set that its timer ended the next one begins by itself.
  const goesOn = workout === PREVIEW_WORKOUT.TimedResting;
  const runsFor = RUNS_SET_FOR_SEC[workout];
  const timer =
    runsFor === undefined
      ? rest && { ...rest, goesOn }
      : makeSetTimer({
          setId: setIdOf(0, 1),
          setStartsAt: new Date(now.getTime() - runsFor * MS_PER_SECOND).toISOString(),
        });
  const past = historyBefore(now, PAST_OF[workout] ?? []);
  return {
    [TABLE_NAME.Workouts]: [
      ...(past.workouts ?? []),
      makeWorkout({
        startedAt: startedAt.toISOString(),
        lastActionAt: lastActionAt.toISOString(),
        localDay: localDayOf(startedAt, systemZone),
      }),
    ],
    [TABLE_NAME.WorkoutExercises]: [
      ...(past.workout_exercises ?? []),
      ...cards.map(
        ({ id, position, exercise, isOwn = false, isWithPrevious = false, recording, timed }) =>
          makeWorkoutExercise({
            id,
            position,
            isWithPrevious,
            ...namedExerciseOf(exercise, isOwn),
            ...SETTINGS,
            ...(timed?.recording ?? recording),
          }),
      ),
    ],
    [TABLE_NAME.WorkoutSets]: [
      ...(past.workout_sets ?? []),
      ...cards.flatMap(({ id, position: place, sets, sides, done, timed }) =>
        sets.map(([weight, reps], position) =>
          makeWorkoutSet({
            id: setIdOf(place, position),
            workoutExerciseId: id,
            position,
            weight,
            reps,
            ...sides?.[position],
            timeSec: timed?.timeSec ?? null,
            doneAt: position < done ? doneAt : null,
          }),
        ),
      ),
    ],
    [TABLE_NAME.CurrentTimer]: timer === null ? [] : [timer],
  };
};

import { TABLE_NAME } from '../model/row-change-tables';
import type { Workout } from '../model/workout';
import { HISTORY_ORDER, laterInHistoryFirst } from './history-order';
import { durationSecondsOf, minutesIn, wholeMinutes } from './running-time';

// «Длительность» (requirements 7.1): how long each of the finished workouts of some days took, and the average of them. The
// average is of the exact seconds; it is rounded once, where it is shown (wholeMinutes).

/** What is read of a workout for it. */
export const TIMED_WORKOUT = {
  table: TABLE_NAME.Workouts,
  fields: [...HISTORY_ORDER, 'finishedAt', 'pausedSec'],
} as const satisfies { readonly table: string; readonly fields: readonly (keyof Workout)[] };
export type TimedWorkout = Pick<Workout, (typeof TIMED_WORKOUT.fields)[number]>;

export type WorkoutDuration = Pick<Workout, 'id' | 'localDay'> & {
  /** As they are shown (durationMinutesOf). */
  readonly minutes: number;
};

export type Durations = {
  /** The workouts it is known of how long they took, the earliest first. */
  readonly workouts: readonly WorkoutDuration[];
  /** Their average in exact minutes; null: there is none. */
  readonly average: number | null;
};

export const durationsOf = (workouts: readonly TimedWorkout[]): Durations => {
  const known = workouts
    .flatMap((workout) => {
      const seconds = durationSecondsOf(workout);
      return seconds === null ? [] : [{ workout, seconds }];
    })
    .sort((one, other) => laterInHistoryFirst(other.workout, one.workout));
  const sum = known.reduce((total, { seconds }) => total + seconds, 0);
  return {
    workouts: known.map(({ workout: { id, localDay }, seconds }) => ({
      id,
      localDay,
      minutes: wholeMinutes(minutesIn(seconds)),
    })),
    average: known.length === 0 ? null : minutesIn(sum / known.length),
  };
};

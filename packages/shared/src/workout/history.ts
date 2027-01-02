import { inPlaceOrder } from '../exercise/place-order';
import { NAMED_EXERCISE_FIELDS, type NamedExercise } from '../model/named-exercise';
import { TABLE_NAME } from '../model/row-change-tables';
import type { Workout, WorkoutExercise } from '../model/workout';
import type { HistoryPlace } from './history-order';
import { durationMinutesOf } from './running-time';

// What «История» says of a finished workout where it stands among others: in the calendar, the sheet of a day and the
// list (requirements 7.1).

const WORKOUT_FIELDS = [
  'id',
  'localDay',
  'startedAt',
  'finishedAt',
  'pausedSec',
  'name',
  'programName',
] as const satisfies readonly (keyof Workout)[];
const CARD_FIELDS = [
  'id',
  'workoutId',
  'position',
  ...NAMED_EXERCISE_FIELDS,
] as const satisfies readonly (keyof WorkoutExercise)[];

/** What is read of it: the tables and their fields. How many sets of a card are done is counted there. */
export const WORKOUT_SUMMARY = {
  workout: { table: TABLE_NAME.Workouts, fields: WORKOUT_FIELDS },
  card: { table: TABLE_NAME.WorkoutExercises, fields: CARD_FIELDS },
} as const;

export type SummaryWorkout = Pick<Workout, (typeof WORKOUT_FIELDS)[number]>;
export type SummaryCard = Pick<WorkoutExercise, (typeof CARD_FIELDS)[number]> & {
  /** How many of its working sets are done. */
  readonly doneSets: number;
};

export type WorkoutSummary = HistoryPlace & {
  /** Null: it has none. */
  readonly name: string | null;
  readonly programName: string | null;
  /** Null: it is not known how long it took. */
  readonly minutes: number | null;
  /** Its done working sets. */
  readonly sets: number;
  /** In the order they stand in it, one that stands there twice too. */
  readonly exercises: readonly NamedExercise[];
};

export const workoutSummaryOf = (
  workout: SummaryWorkout,
  cards: readonly SummaryCard[],
): WorkoutSummary => ({
  id: workout.id,
  localDay: workout.localDay,
  startedAt: workout.startedAt,
  name: workout.name,
  programName: workout.programName,
  minutes: durationMinutesOf(workout),
  sets: cards.reduce((sum, { doneSets }) => sum + doneSets, 0),
  exercises: [...cards]
    .sort(inPlaceOrder)
    .map(({ exerciseSlug, exerciseId }) => ({ exerciseSlug, exerciseId })),
});

/** How far the history goes back, and how long it is. */
export type HistorySpan = {
  readonly count: number;
  /** The day of the earliest workout; null: there is none. */
  readonly firstDay: string | null;
};

/** The year of a day (YYYY-MM-DD) or of a month (YYYY-MM). */
export const yearOf = (date: string): number => Number(date.slice(0, 'YYYY'.length));

/** The month of a day (YYYY-MM-DD): YYYY-MM. */
export const monthOf = (localDay: string): string => localDay.slice(0, 'YYYY-MM'.length);

/** Of the workouts of a month, the later first, those of a day by the start (requirements 7.1, the sheet of a day). */
export const workoutsOfDay = (
  month: readonly WorkoutSummary[],
  localDay: string,
): readonly WorkoutSummary[] => month.filter((workout) => workout.localDay === localDay).reverse();

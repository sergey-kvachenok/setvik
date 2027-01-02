import type { StandingCard, Workout, WorkoutExercise, WorkoutSet } from '@setvik/shared/model';
import { isFinished, isStanding } from '@setvik/shared/model';
import { daysBeforePeriod, daysOfPeriod, durationsOf, firstDayOf } from '@setvik/shared/workout';
import type {
  Durations,
  HistoryPlace,
  HistorySpan,
  Period,
  WorkoutSummary,
} from '@setvik/shared/workout';

import { historyNow, toldOfHistory } from './history-reader';

// What the screens of «История» read (requirements 7.1), each time from the database and nothing kept here: a screen reads
// when it opens, and again when useHistoryVersion gives another number.

/** What was read; not ok: it could not be, which is reported, and the screen says so. */
export type HistoryAnswer<T> = { readonly ok: true; readonly value: T } | { readonly ok: false };

/** How many workouts of the list are read at a time. */
export const HISTORY_PAGE = 30;

/** A workout of the history whole, as it was recorded. */
export type PastWorkout = {
  readonly workout: Workout;
  /** In their order, each with its sets in theirs: the warm-ups first. */
  readonly cards: readonly {
    readonly card: WorkoutExercise;
    readonly sets: readonly WorkoutSet[];
  }[];
};

const answer = <T>(read: () => T): HistoryAnswer<T> => {
  try {
    return { ok: true, value: read() };
  } catch (error) {
    toldOfHistory('the workouts of the history', error);
    return { ok: false };
  }
};

/** How many workouts there are, for the heading of the list, and the first day, where ‹ of the calendar ends. */
export const readHistorySpan = (): HistoryAnswer<HistorySpan> =>
  answer(() => historyNow().getHistorySpan());

/** The workouts of a month (YYYY-MM), the later first; those of one day of it: workoutsOfDay. */
export const readHistoryMonth = (month: string): HistoryAnswer<readonly WorkoutSummary[]> =>
  // Days compare as texts, and none of a shorter month is after its 31st.
  answer(() => historyNow().getWorkoutsOfDays(firstDayOf(month), `${month}-31`));

/** The next workouts of the list, the later first: after the last one that is shown, or the first ones; fewer: no more. */
export const readHistoryPage = (
  after: HistoryPlace | null,
  count: number = HISTORY_PAGE,
): HistoryAnswer<readonly WorkoutSummary[]> =>
  answer(() => historyNow().getWorkoutsAfter(after, count));

/** How long the workouts of a period took, and those of the same period just before it; null: there is none before. */
export type PeriodDurations = { readonly now: Durations; readonly before: Durations | null };

export const readDurations = (period: Period, today: string): HistoryAnswer<PeriodDurations> =>
  answer(() => {
    const reader = historyNow();
    const before = daysBeforePeriod(period, today);
    return {
      now: durationsOf(reader.getTimedWorkouts(daysOfPeriod(period, today))),
      before: before === null ? null : durationsOf(reader.getTimedWorkouts(before)),
    };
  });

/** The exercises of one, in their order; it throws when they cannot be read, for a gesture that must not begin without them. */
export const readPastCards = (id: string): readonly StandingCard[] =>
  historyNow().getWorkoutExercises(id).filter(isStanding);

/** One workout whole; null: the history has it no more. */
export const readPastWorkout = (id: string): HistoryAnswer<PastWorkout | null> =>
  answer(() => {
    const reader = historyNow();
    const workout = reader.getWorkout(id);
    if (workout === null || !isFinished(workout)) return null;
    const cards = reader.getWorkoutExercises(id);
    const sets = reader.getWorkoutSets(cards.map((card) => card.id));
    return {
      workout,
      cards: cards.map((card) => ({
        card,
        sets: sets.filter(({ workoutExerciseId }) => workoutExerciseId === card.id),
      })),
    };
  });

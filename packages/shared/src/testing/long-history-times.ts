import { NOT_DONE, type WorkoutSet } from '../model/workout';
import { restBefore } from '../workout/rest';
import { movedBy } from '../workout/stored-times';
import type { PickBelow, UntimedSet } from './long-history-sets';

// When each set of a workout of the long history was done, and when the workout ended.

const SEC_PER_MIN = 60;
/** How long a set of repetitions takes; one with a time takes its time. */
const SET_SEC = 30;
/** A rest is longer than the planned one by less than this. */
const REST_OVER_SEC = 30;
/** One workout in so many was paused before its end. */
const PAUSED_ONE_IN = 10;
const PAUSE_SEC = 15 * SEC_PER_MIN;
/** From the last set to «Завершить», less than this. */
const END_WITHIN_SEC = 5 * SEC_PER_MIN;

type OfCard<S> = { readonly restSec: number; readonly sets: readonly S[] };
type TimedWorkout = {
  /** The sets of each card, as they were given. */
  readonly sets: readonly (readonly Partial<WorkoutSet>[])[];
  readonly finishedAt: string;
  readonly pausedSec: number;
};

/** The sets are done one after another with the rest of their card before each, the first one too. */
export const timesOf = (
  startedAt: string,
  cards: readonly OfCard<UntimedSet>[],
  pick: PickBelow,
): TimedWorkout => {
  let lastDoneAt = startedAt;
  const sets = cards.map(({ restSec, sets: ofCard }) =>
    ofCard.map(({ isDone, ...set }): Partial<WorkoutSet> => {
      if (!isDone) return { ...set, ...NOT_DONE };
      const beganAt = lastDoneAt;
      const restEndedAt = movedBy(beganAt, restSec + pick(REST_OVER_SEC));
      const doneAt = movedBy(restEndedAt, set.timeSec ?? SET_SEC);
      lastDoneAt = doneAt;
      // «Старт» ends a rest exactly; without one it is counted up to «Готово». Before the first set there is none.
      const rest = restBefore(set.timeSec === null ? null : restEndedAt, beganAt, doneAt);
      return { ...set, ...NOT_DONE, doneAt, ...(beganAt === startedAt ? {} : rest) };
    }),
  );
  const pausedSec = pick(PAUSED_ONE_IN) === 0 ? PAUSE_SEC : 0;
  return { sets, pausedSec, finishedAt: movedBy(lastDoneAt, pausedSec + pick(END_WITHIN_SEC)) };
};

import { NOT_DONE, type WorkoutSet } from '../model/workout';
import { restBefore } from '../workout/rest';
import { movedBy } from '../workout/stored-times';
import { blocksOf, roundsOf } from '../workout/superset';
import type { PickBelow, UntimedSet } from './long-history-sets';

// When each set of a workout of the long history was done, and when the workout ended.

const SEC_PER_MIN = 60;
/** How long a set of repetitions takes; one with a time takes its time. */
const SET_SEC = 30;
/** A rest is longer than the planned one by less than this, and so long is the way to the next exercise of a round. */
const REST_OVER_SEC = 30;
/** One workout in so many was paused before its end. */
const PAUSED_ONE_IN = 10;
const PAUSE_SEC = 15 * SEC_PER_MIN;
/** From the last set to «Завершить», less than this. */
const END_WITHIN_SEC = 5 * SEC_PER_MIN;

type OfCard = {
  readonly restSec: number;
  readonly isWithPrevious: boolean;
  readonly sets: readonly UntimedSet[];
};
type TimedWorkout = {
  /** The sets of each card, as they were given. */
  readonly sets: readonly (readonly Partial<WorkoutSet>[])[];
  readonly finishedAt: string;
  readonly pausedSec: number;
};
/** A set in its turn; `restSec`: the planned rest before it, null: none, as it goes on with the round. */
type Turn = { readonly set: UntimedSet; readonly restSec: number | null };

/** The done sets in the order they were done: card by card, those of a superset in rounds with a rest before each. */
const turnsOf = (cards: readonly OfCard[]): readonly Turn[] =>
  blocksOf(cards).flatMap((block) => {
    const rounds = roundsOf(block.map(({ sets }) => sets.length));
    return Array.from({ length: rounds }, (_, round) =>
      block
        .flatMap(({ sets }) => sets[round] ?? [])
        .filter(({ isDone }) => isDone)
        .map((set, at) => ({ set, restSec: at === 0 ? (block[0]?.restSec ?? null) : null })),
    ).flat();
  });

/** The sets are done one after another, the first one of a card or of a round after a rest, also in the beginning. */
export const timesOf = (
  startedAt: string,
  cards: readonly OfCard[],
  pick: PickBelow,
): TimedWorkout => {
  let lastDoneAt = startedAt;
  const times = new Map<UntimedSet, Partial<WorkoutSet>>();
  for (const { set, restSec } of turnsOf(cards)) {
    const beganAt = lastDoneAt;
    const readyAt = movedBy(beganAt, (restSec ?? 0) + pick(REST_OVER_SEC));
    const doneAt = movedBy(readyAt, set.timeSec ?? SET_SEC);
    lastDoneAt = doneAt;
    // «Старт» ends a rest exactly; without one it is counted up to «Готово». Before the first set there is none.
    const isRested = restSec !== null && beganAt !== startedAt;
    const rest = isRested && restBefore(set.timeSec === null ? null : readyAt, beganAt, doneAt);
    times.set(set, { doneAt, ...rest });
  }
  const sets = cards.map((card) =>
    card.sets.map((set): Partial<WorkoutSet> => {
      const { isDone, ...row } = set;
      return { ...row, ...NOT_DONE, isDone, ...(isDone ? times.get(set) : {}) };
    }),
  );
  const pausedSec = pick(PAUSED_ONE_IN) === 0 ? PAUSE_SEC : 0;
  return { sets, pausedSec, finishedAt: movedBy(lastDoneAt, pausedSec + pick(END_WITHIN_SEC)) };
};

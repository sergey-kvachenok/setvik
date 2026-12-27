import { type CurrentTimer, isSetTimer } from '../model/current-timer';
import type { WorkoutExercise, WorkoutSet } from '../model/workout';
import { blocksOf, blockWith } from './superset';

// Whose timer runs, and what is only to be looked at meanwhile (requirements 5.2). The screen and the commands
// ask the same predicates.

/** Finds a set by its id. */
export type SetOf<F extends keyof WorkoutSet> = (
  id: string,
) => Pick<WorkoutSet, F> | null | undefined;

/** The card whose timer it is, of its rest or of its set; null: none runs. */
export const cardOfTimer = (
  timer: Pick<CurrentTimer, 'setId'> | null,
  setOf: SetOf<'workoutExerciseId'>,
): string | null => (timer === null ? null : (setOf(timer.setId)?.workoutExerciseId ?? null));

/** Which exercises go together, as the lock asks it. */
type InBlocks = Pick<WorkoutExercise, 'id' | 'isWithPrevious'>;

/** The set that runs; null: none does. */
export const runningSetIdOf = (timer: CurrentTimer | null): string | null =>
  isSetTimer(timer) ? timer.setId : null;

/**
 * Whether a card is only to be looked at: the timer of another card runs, and that one is not of its superset.
 * `cards` are those that stand in the workout, in their order.
 */
export const isCardLocked = (
  cards: readonly InBlocks[],
  cardId: string,
  timedCardId: string | null,
): boolean =>
  timedCardId !== null &&
  timedCardId !== cardId &&
  !blockWith(blocksOf(cards), timedCardId).some(({ id }) => id === cardId);

type SetInCard = Pick<WorkoutSet, 'id' | 'workoutExerciseId'>;

/** Whether a set is only to be looked at: another one of its card runs. A rest locks none of its card. */
export const isSetLocked = (set: SetInCard, running: SetInCard | null | undefined): boolean =>
  set.workoutExerciseId === running?.workoutExerciseId && set.id !== running.id;

/**
 * Whether a set cannot be done or started now, though its numbers may change: another one runs, of its card or of
 * another one of the superset. One runs at a time.
 */
export const isSetHeldUp = (setId: string, runningSetId: string | null): boolean =>
  runningSetId !== null && runningSetId !== setId;

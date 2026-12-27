import type { CurrentTimer } from '../model/current-timer';
import type { WorkoutSet } from '../model/workout';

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

/** Whether a card is locked by a timer: the one of another card runs. */
export const isCardLocked = (cardId: string, timedCardId: string | null): boolean =>
  timedCardId !== null && timedCardId !== cardId;

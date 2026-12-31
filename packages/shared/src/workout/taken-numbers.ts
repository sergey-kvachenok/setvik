import type { GivenValues } from '../model/exercise';
import { NOT_DONE, type WorkoutExercise, type WorkoutSet } from '../model/workout';
import { isDone, setNumbersOf, takenInCard } from './card-sets';

/**
 * The working `sets` of a card, at their places, after its numbers are taken from a time in the history
 * (requirements 3.2 «Откуда брать значения»). A done set stays as it is and where it is among them; one that
 * is not takes the numbers at its place, or goes when that time had none there; the missing ones, with the ids
 * of the `given`, are added at the end.
 */
export const setsTaking = (
  card: WorkoutExercise,
  sets: readonly WorkoutSet[],
  given: readonly (GivenValues & { readonly id: string })[],
): readonly WorkoutSet[] => {
  const numbers = takenInCard(card, given);
  const left = sets.flatMap((set, at) => {
    const taken = numbers[at];
    if (isDone(set)) return [set];
    return taken === undefined ? [] : [{ ...set, ...setNumbersOf(taken) }];
  });
  const added = numbers.slice(sets.length).map((set) => ({
    id: set.id,
    workoutExerciseId: card.id,
    isWarmUp: false,
    ...setNumbersOf(set),
    ...NOT_DONE,
  }));
  return [...left, ...added].map((set, position) => ({ ...set, position }));
};

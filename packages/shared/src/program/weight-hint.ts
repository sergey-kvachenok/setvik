import { withoutTail } from '../exercise/convert-measure';
import { stepInUse } from '../exercise/exercise-settings';
import { countedReps } from '../exercise/sides';
import { EXERCISE_TYPE } from '../model/exercise-constants';
import type { WorkoutExercise, WorkoutSet } from '../model/workout';
import { hasDoneWorkingSet, isDone, mayHold } from '../workout/card-sets';
import { type PastTime, setsInPlaces } from '../workout/past-times';
import { workingSetsOf } from '../workout/set-kinds';
import { programSets, type SetsOfEach } from './planned-sets';

// «В прошлый раз все повторы сделаны» (requirements 5.2 «Подсказка прогрессии»): when more weight is offered on the card
// of an exercise of the program, and what the sets hold once it is taken.

/** A set with the weight it had and the one it gets. */
type Raised = { readonly set: WorkoutSet; readonly had: number; readonly weight: number };

/**
 * The sets that get the step of the card: the working ones that are not done and have a weight. None when one of them may not hold
 * it: a weight is never made to fit.
 */
export const raisedSets = (
  card: WorkoutExercise,
  sets: readonly WorkoutSet[],
): readonly Raised[] => {
  const step = stepInUse(card);
  const raised = workingSetsOf(sets).flatMap((set) =>
    isDone(set) || set.weight === null
      ? []
      : [{ set, had: set.weight, weight: withoutTail(set.weight + step) }],
  );
  return raised.every(({ set, weight }) => mayHold(card, { ...set, weight })) ? raised : [];
};

/** Whether more weight may be taken on a card at all: of weight and repetitions, of the program, and not answered. */
export const mayBeRaised = (card: WorkoutExercise): boolean =>
  card.type === EXERCISE_TYPE.WeightReps &&
  card.programExerciseId !== null &&
  !card.isWeightHintAnswered;

/** Whether every set the program has now was done the last time, at its place, with its repetitions or more. */
const wasDoneInFull = (plan: SetsOfEach, last: PastTime): boolean => {
  const done = setsInPlaces(last.sets);
  return programSets(plan, () => '').every(({ reps }, at) => {
    const set = done[at] ?? null;
    return reps !== null && set !== null && (countedReps(set) ?? 0) >= reps;
  });
};

/**
 * The weight the first set would get, in the unit of the card; null: none is offered. `plan`: what the program says of
 * the exercise now, null when it is not there any more; `last`: its last time in this workout of the program.
 */
export const offeredWeight = (
  { card, sets }: { readonly card: WorkoutExercise; readonly sets: readonly WorkoutSet[] },
  plan: SetsOfEach | null,
  last: PastTime | null,
): number | null => {
  const [first] = workingSetsOf(sets);
  if (plan === null || last === null || !mayBeRaised(card) || hasDoneWorkingSet(sets)) {
    return null;
  }
  const raised = raisedSets(card, sets).find(({ set }) => set === first);
  return raised !== undefined && wasDoneInFull(plan, last) ? raised.weight : null;
};

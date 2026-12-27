import { isStanding, type StandingCard, type WorkoutExercise } from '../../model/workout';
import { blocksOf, blockWith, isSuperset } from '../../workout/superset';
import type { TimedCard } from '../../workout/timer-chain';
import type { ReadModel } from './read-model';

/** The cards that stand in a workout, in their order. */
export const standingIn = (model: ReadModel, workoutId: string): readonly StandingCard[] =>
  model.getWorkoutExercises(workoutId).filter(isStanding);

/** A card with its sets, and with those of its superset when it is in one. */
export const timedCardOf = (model: ReadModel, card: WorkoutExercise): TimedCard => {
  const sets = model.getWorkoutSets([card.id]);
  const cards = blockWith(blocksOf(standingIn(model, card.workoutId)), card.id);
  if (!isSuperset(cards)) return { card, sets, block: [{ ...card, sets }] };
  const all = model.getWorkoutSets(cards.map(({ id }) => id));
  const block = cards.map((one) => ({
    ...one,
    sets: all.filter(({ workoutExerciseId }) => workoutExerciseId === one.id),
  }));
  return { card, sets, block };
};

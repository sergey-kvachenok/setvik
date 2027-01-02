import { TABLE_NAME } from '../../model/row-change-tables';
import type { Workout } from '../../model/workout';
import type { StoredCard } from '../payloads/workout';
import { cardsRemoved, newCard } from './card-changes';
import type { ReadModel } from './read-model';
import type { RowChange } from './row-change';
import { deleteRow, insertRow } from './row-change-builders';

// A workout that goes or comes back whole, with its cards and their sets, whether it runs or is of the history.

/** Everything of a workout: what takes it away, and its cards with their sets as they are stored. */
export const wholeWorkout = (
  model: ReadModel,
  id: string,
): { readonly gone: readonly RowChange[]; readonly cards: readonly StoredCard[] } => {
  const { changes, removed } = cardsRemoved(model, id, () => true);
  return { gone: [...changes, deleteRow(TABLE_NAME.Workouts, id)], cards: removed };
};

/** What brings it back: all its rows, each as it stood. */
export const workoutBack = (
  workout: Workout,
  cards: readonly StoredCard[],
): readonly RowChange[] => [
  insertRow(TABLE_NAME.Workouts, workout),
  ...cards.flatMap(({ sets, ...card }) => newCard(card, sets)),
];

/**
 * Whether every own exercise of the cards is still there. One of the archive is: it comes back as it stood; of a deleted
 * one there is nothing to come back to.
 */
export const hasOwnExercises = (model: ReadModel, cards: readonly StoredCard[]): boolean => {
  const own = [...new Set(cards.flatMap(({ exerciseId }) => exerciseId ?? []))];
  return own.length === 0 || model.rows(TABLE_NAME.Exercises, own).length === own.length;
};

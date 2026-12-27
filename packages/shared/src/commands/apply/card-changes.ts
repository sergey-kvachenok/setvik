import { TABLE_NAME } from '../../model/row-change-tables';
import { isStanding, type WorkoutExercise, type WorkoutSet } from '../../model/workout';
import { type StoredCard, storedCardOf } from '../payloads/workout';
import { movedToPlace, withRowsBack } from './place-changes';
import type { ReadModel } from './read-model';
import type { RowChange } from './row-change';
import { deleteRow, insertRow, upsertRow } from './row-change-builders';

// A card that enters a workout or leaves it, with its sets.

/** The cards, and the sets of one, that do not stand where the list has them. */
export const movedCards = (cards: readonly WorkoutExercise[]): readonly RowChange[] =>
  movedToPlace(cards).map((card) => upsertRow(TABLE_NAME.WorkoutExercises, card));
export const movedSets = (sets: readonly WorkoutSet[]): readonly RowChange[] =>
  movedToPlace(sets).map((set) => upsertRow(TABLE_NAME.WorkoutSets, set));

/** A new card with its sets, each a whole row. */
export const newCard = (
  card: WorkoutExercise,
  sets: readonly Omit<WorkoutSet, 'workoutExerciseId'>[],
): readonly RowChange[] => {
  const parent = { workoutExerciseId: card.id };
  return [
    insertRow(TABLE_NAME.WorkoutExercises, card),
    ...sets.map((set) => insertRow(TABLE_NAME.WorkoutSets, { ...set, ...parent })),
  ];
};

type Removal = { readonly changes: readonly RowChange[]; readonly removed: readonly StoredCard[] };

/**
 * Deletes the cards of a workout that `goes` picks, and says them as they were stored. Of the others those that
 * `isPlaced` picks stand at the places 0..n-1 afterwards.
 */
export const cardsRemoved = (
  model: ReadModel,
  workoutId: string,
  goes: (card: WorkoutExercise) => boolean,
  isPlaced: (card: WorkoutExercise) => boolean = isStanding,
): Removal => {
  const cards = model.getWorkoutExercises(workoutId);
  const gone = cards.filter(goes);
  const sets = model.getWorkoutSets(gone.map(({ id }) => id));
  return {
    changes: [
      ...sets.map(({ id }) => deleteRow(TABLE_NAME.WorkoutSets, id)),
      ...gone.map(({ id }) => deleteRow(TABLE_NAME.WorkoutExercises, id)),
      ...movedCards(cards.filter((card) => !goes(card) && isPlaced(card))),
    ],
    removed: gone.map((card) =>
      storedCardOf(
        card,
        sets.filter(({ workoutExerciseId }) => workoutExerciseId === card.id),
      ),
    ),
  };
};

/** Puts deleted cards of one workout back, each at its place, or without one as it was. */
export const cardsRestored = (
  model: ReadModel,
  workoutId: string,
  removed: readonly StoredCard[],
): readonly RowChange[] => {
  if (removed.length === 0) return [];
  const back = removed.map(({ sets, ...card }) => ({ card, sets }));
  const cards = withRowsBack(
    model.getWorkoutExercises(workoutId).filter(isStanding),
    back.map(({ card }) => card).filter(isStanding),
  );
  return [...back.flatMap(({ card, sets }) => newCard(card, sets)), ...movedCards(cards)];
};

import { inPlaceOrder } from '../../exercise/place-order';
import { TABLE_NAME } from '../../model/row-change-tables';
import { isStanding, type WorkoutExercise, type WorkoutSet } from '../../model/workout';
import { blocksOf, isSuperset } from '../../workout/superset';
import { type StoredCard, storedCardOf } from '../payloads/workout';
import { movedBlocks, standingBlocks, withCardBack, withoutCards } from './block-changes';
import { movedToPlace } from './place-changes';
import type { ReadModel } from './read-model';
import type { RowChange } from './row-change';
import { deleteRow, insertRow, upsertRow } from './row-change-builders';

// A card that enters a workout or leaves it, with its sets.

/** The sets of a card that do not stand where the list has them. */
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

type Removal = {
  readonly changes: readonly RowChange[];
  readonly removed: readonly StoredCard[];
  /** The supersets the removed were in, as they were. */
  readonly supersets: readonly (readonly string[])[];
};

/**
 * Deletes the cards of a workout that `goes` picks, and says them as they were stored. Of the others those that
 * `isPlaced` picks stand at the places 0..n-1 afterwards, those of a superset together while there are two.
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
  const blocks = blocksOf(cards.filter(isPlaced));
  return {
    changes: [
      ...sets.map(({ id }) => deleteRow(TABLE_NAME.WorkoutSets, id)),
      ...gone.map(({ id }) => deleteRow(TABLE_NAME.WorkoutExercises, id)),
      ...movedBlocks(withoutCards(blocks, goes)),
    ],
    removed: gone.map((card) =>
      storedCardOf(
        card,
        sets.filter(({ workoutExerciseId }) => workoutExerciseId === card.id),
      ),
    ),
    supersets: blocks
      .filter((block) => isSuperset(block) && block.some(goes))
      .map((block) => block.map(({ id }) => id)),
  };
};

/** Puts deleted cards of one workout back, each at its place and in its superset, or without a place as it was. */
export const cardsRestored = (
  model: ReadModel,
  workoutId: string,
  { removed, supersets }: Pick<Removal, 'removed' | 'supersets'>,
): readonly RowChange[] => {
  if (removed.length === 0) return [];
  const back = removed.map(({ sets, ...card }) => ({ card, sets }));
  const blocks = back
    .map(({ card }) => card)
    .filter(isStanding)
    .sort(inPlaceOrder)
    .reduce(
      (others, card) =>
        withCardBack(others, card, supersets.find((ids) => ids.includes(card.id)) ?? []),
      standingBlocks(model, workoutId),
    );
  return [...back.flatMap(({ card, sets }) => newCard(card, sets)), ...movedBlocks(blocks)];
};

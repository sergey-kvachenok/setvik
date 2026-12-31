import { TABLE_NAME } from '../../model/row-change-tables';
import { isStanding, type WorkoutExercise, type WorkoutSet } from '../../model/workout';
import { kindByKind, warmUpsOf, workingSetsOf } from '../../workout/set-kinds';
import { blocksOf } from '../../workout/superset';
import { withoutSkippedWarmUps } from '../../workout/warm-up';
import { type StoredCard, storedCardOf } from '../payloads/workout';
import { supersetsWith, withCardsBack, withoutCards } from './block-changes';
import { movedToPlace, withRowsBack } from './place-changes';
import type { ReadModel } from './read-model';
import type { RowChange } from './row-change';
import { deleteRow, insertRow, upsertRow } from './row-change-builders';
import { movedBlocks, standingBlocks } from './workout-blocks';

// A card that enters a workout or leaves it, with its sets.

/** The sets of a card, in their order, that do not stand among those of their kind where the list has them. */
export const movedSets = (sets: readonly WorkoutSet[]): readonly RowChange[] =>
  kindByKind(sets, movedToPlace).map((set) => upsertRow(TABLE_NAME.WorkoutSets, set));

/** The sets of a card with those that left it back, each at its place among those of its kind. */
export const withSetsBack = (
  sets: readonly WorkoutSet[],
  back: readonly WorkoutSet[],
): readonly WorkoutSet[] => [
  ...withRowsBack(warmUpsOf(sets), warmUpsOf(back)),
  ...withRowsBack(workingSetsOf(sets), workingSetsOf(back)),
];

/** The sets of a card once its warm-ups that are not done are passed over, and what deletes those. */
export const warmUpsSkipped = (
  sets: readonly WorkoutSet[],
): { readonly left: readonly WorkoutSet[]; readonly gone: readonly RowChange[] } => {
  const left = withoutSkippedWarmUps(sets);
  return {
    left,
    gone: sets
      .filter((set) => !left.includes(set))
      .map(({ id }) => deleteRow(TABLE_NAME.WorkoutSets, id)),
  };
};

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
    supersets: supersetsWith(blocks, goes),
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
  const standing = back.map(({ card }) => card).filter(isStanding);
  const blocks = withCardsBack(standingBlocks(model, workoutId), standing, supersets);
  return [...back.flatMap(({ card, sets }) => newCard(card, sets)), ...movedBlocks(blocks)];
};

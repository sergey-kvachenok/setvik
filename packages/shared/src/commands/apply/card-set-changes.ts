import { hasRoomForSet } from '../../exercise/set-editor';
import { inSidesOf } from '../../exercise/sides';
import { TABLE_NAME } from '../../model/row-change-tables';
import type { SetNumbers } from '../../model/exercise';
import type { WorkoutExercise, WorkoutSet } from '../../model/workout';
import {
  cardOfSet,
  editedNumbers,
  isDoneWithoutReps,
  mayHold,
  setNumbersOf,
} from '../../workout/card-sets';
import { workingSetsOf } from '../../workout/set-kinds';
import { REFUSAL_REASON } from '../refusal';
import type { ApplyRefusal, Found } from './apply-result';
import { movedSets, withSetsBack } from './card-changes';
import type { SetOfCard } from './changeable-of';
import type { ReadModel } from './read-model';
import type { RowChange } from './row-change';
import { deleteRow, insertRow, refuse, upsertRow } from './row-change-builders';

// What a gesture makes of the sets of a card, in the workout that runs and in one of the history alike. Whether the
// card may be changed, and what else goes along, only the appliers of each know.

/** The set with the numbers that changed: a done one loses none and keeps the kind of repetitions it was recorded with. */
export const setEdited = (
  { card: found, set }: SetOfCard,
  changed: Partial<SetNumbers>,
): Found<{ readonly changes: readonly RowChange[] }> => {
  const card = cardOfSet(found, set);
  const numbers = editedNumbers(card, set, changed);
  if (numbers === null) return refuse(REFUSAL_REASON.WorkoutSetIncomplete);
  if (!mayHold(card, numbers)) return refuse(REFUSAL_REASON.ValueNotRecorded);
  return { ok: true, changes: [upsertRow(TABLE_NAME.WorkoutSets, { ...set, ...numbers })] };
};

export type CardSets = { readonly card: WorkoutExercise; readonly sets: readonly WorkoutSet[] };
type FindCard = (model: ReadModel, id: string) => Found<{ readonly card: WorkoutExercise }>;

/** The card a new set is for, as `find` has it, with its sets. */
export const cardOfNewSet = (
  model: ReadModel,
  { id, workoutExerciseId }: Pick<WorkoutSet, 'id' | 'workoutExerciseId'>,
  find: FindCard,
): Found<CardSets> => {
  if (model.getWorkoutSet(id) !== null) return refuse(REFUSAL_REASON.WorkoutSetExists);
  const found = find(model, workoutExerciseId);
  return found.ok
    ? { ok: true, card: found.card, sets: model.getWorkoutSets([found.card.id]) }
    : found;
};

/** Refuses a set of the kind once the sets are as many as a card may have. Of warm-ups there is no most. */
export const refusedIfFull = (
  sets: readonly WorkoutSet[],
  { isWarmUp }: Pick<WorkoutSet, 'isWarmUp'>,
): ApplyRefusal | null =>
  isWarmUp || hasRoomForSet(workingSetsOf(sets)) ? null : refuse(REFUSAL_REASON.WorkoutSetsFull);

/** One more set of the card with the numbers of another one, in the sides the card has now. */
export const setLike = (
  card: WorkoutExercise,
  like: WorkoutSet,
  row: Omit<WorkoutSet, keyof SetNumbers | 'workoutExerciseId'>,
): WorkoutSet => ({
  ...row,
  workoutExerciseId: card.id,
  ...setNumbersOf(inSidesOf(card, like)),
});

/** Takes one of the `sets` of a card out: the later ones of its kind close up. */
export const setGone = (sets: readonly WorkoutSet[], id: string): readonly RowChange[] => [
  deleteRow(TABLE_NAME.WorkoutSets, id),
  ...movedSets(sets.filter((set) => set.id !== id)),
];

/** Puts a set that left them back among the `sets`, at its place. */
export const setBack = (sets: readonly WorkoutSet[], set: WorkoutSet): readonly RowChange[] => [
  insertRow(TABLE_NAME.WorkoutSets, set),
  ...movedSets(withSetsBack(sets, [set])),
];

/** A stored set that may join a card again, with the sets that are there. */
export const setsToJoin = (model: ReadModel, set: WorkoutSet, find: FindCard): Found<CardSets> => {
  const found = cardOfNewSet(model, set, find);
  if (!found.ok) return found;
  const full = refusedIfFull(found.sets, set);
  if (full !== null) return full;
  return isDoneWithoutReps(found.card, set) ? refuse(REFUSAL_REASON.WorkoutSetIncomplete) : found;
};

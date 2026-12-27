import { hasRoomForSet, isOnlySet, setToRepeat } from '../../exercise/set-editor';
import { hasTime } from '../../exercise/exercise-type';
import { TABLE_NAME } from '../../model/row-change-tables';
import { NOT_DONE, type WorkoutExercise, type WorkoutSet } from '../../model/workout';
import { canBeDone, editedNumbers, isDone, mayHold, setNumbersOf } from '../../workout/card-sets';
import { REFUSAL_REASON } from '../refusal';
import { COMMAND_KIND } from '../vocabulary';
import type { Applier, Found } from './apply-result';
import { changeableSetOf } from './changeable-of';
import { movedToPlace, placeAtEnd, withRowsBack } from './place-changes';
import type { ReadModel } from './read-model';
import type { RowChange } from './row-change';
import { applied, deleteRow, insertRow, refuse, upsertRow } from './row-change-builders';
import { runningWorkoutOf } from './running-workout-of';
import { setDone } from './set-done';
import {
  refusedByOtherCard,
  refusedIfRuns,
  timersOfSets,
  timersRemoved,
  timersRestored,
} from './timer-changes';

// The sets of the running workout (requirements 5.2). Which of the gestures have an inverse:
// decisions/commands.md, "A workout is written by its gestures".

/**
 * The numbers of one set, and of no other. A done one is corrected: it stays done, and when it was. The time
 * of one that runs is its plan until it ends.
 */
export const applyEditWorkoutSet: Applier<typeof COMMAND_KIND.EditWorkoutSet> = (
  model,
  command,
) => {
  const { id, ...changed } = command.payload;
  const found = changeableSetOf(model, id);
  if (!found.ok) return found;
  const runs = changed.timeSec === undefined ? null : refusedIfRuns(model, id);
  if (runs !== null) return runs;
  const { card, set } = found;
  const numbers = editedNumbers(card, set, changed);
  if (numbers === null) return refuse(REFUSAL_REASON.WorkoutSetIncomplete);
  if (!mayHold(card, numbers)) return refuse(REFUSAL_REASON.ValueNotRecorded);
  return applied([upsertRow(TABLE_NAME.WorkoutSets, { ...set, ...numbers })]);
};

/**
 * «Готово»: the set is done with the numbers it has and the rest before it, and the rest after it begins; the
 * later sets get the numbers they have none of (setsOnDone).
 */
export const applyCompleteWorkoutSet: Applier<typeof COMMAND_KIND.CompleteWorkoutSet> = (
  model,
  command,
) => {
  const { id, doneAt } = command.payload;
  const found = changeableSetOf(model, id);
  if (!found.ok) return found;
  const { card, set } = found;
  if (isDone(set)) return refuse(REFUSAL_REASON.WorkoutSetDone);
  if (hasTime(card)) return refuse(REFUSAL_REASON.WorkoutSetTimed);
  if (!canBeDone(card, set)) return refuse(REFUSAL_REASON.WorkoutSetIncomplete);
  return setDone(model, found, { doneAt, goesOn: false });
};

type CardSets = { readonly card: WorkoutExercise; readonly sets: readonly WorkoutSet[] };

/** The sets of a card of the running workout, once one with the `id` may join them. */
const setsToJoin = (model: ReadModel, id: string, cardId: string): Found<CardSets> => {
  if (model.getWorkoutSet(id) !== null) return refuse(REFUSAL_REASON.WorkoutSetExists);
  const card = model.getWorkoutExercise(cardId);
  if (card === null) return refuse(REFUSAL_REASON.WorkoutCardNotFound);
  const running = runningWorkoutOf(model, card.workoutId);
  if (!running.ok) return running;
  const sets = model.getWorkoutSets([card.id]);
  return hasRoomForSet(sets) ? { ok: true, card, sets } : refuse(REFUSAL_REASON.WorkoutSetsFull);
};

/** «+ Подход»: one more set at the end, to be done, with the numbers of the last. */
export const applyAddWorkoutSet: Applier<typeof COMMAND_KIND.AddWorkoutSet> = (model, command) => {
  const { id, workoutExerciseId } = command.payload;
  const found = setsToJoin(model, id, workoutExerciseId);
  if (!found.ok) return found;
  const locked = refusedByOtherCard(model, workoutExerciseId);
  if (locked !== null) return locked;
  const last = setToRepeat(found.sets);
  if (last === undefined) return refuse(REFUSAL_REASON.WorkoutSetNotFound);
  return applied([
    insertRow(TABLE_NAME.WorkoutSets, {
      id,
      workoutExerciseId,
      position: placeAtEnd(found.sets),
      ...setNumbersOf(last),
      ...NOT_DONE,
    }),
  ]);
};

const movedSets = (sets: readonly WorkoutSet[]): readonly RowChange[] =>
  movedToPlace(sets).map((set) => upsertRow(TABLE_NAME.WorkoutSets, set));

/** «Удалить» at a set, done or not, with the rest that follows it; the later ones close up. The only one
 * stays, and one that runs is stopped first. */
export const applyDeleteWorkoutSet: Applier<typeof COMMAND_KIND.DeleteWorkoutSet> = (
  model,
  command,
) => {
  const { id } = command.payload;
  const found = changeableSetOf(model, id);
  if (!found.ok) return found;
  const runs = refusedIfRuns(model, id);
  if (runs !== null) return runs;
  const sets = model.getWorkoutSets([found.card.id]);
  if (isOnlySet(sets)) return refuse(REFUSAL_REASON.WorkoutSetOnly);
  const timers = timersOfSets(model, [found.set]);
  return applied(
    [
      ...timersRemoved(timers),
      deleteRow(TABLE_NAME.WorkoutSets, id),
      ...movedSets(sets.filter((set) => set.id !== id)),
    ],
    { kind: COMMAND_KIND.RestoreWorkoutSet, payload: { ...found.set, ...timers } },
  );
};

/** The «Отменить» of a delete: the row as it was, at its place, whichever exercise rests by then. */
export const applyRestoreWorkoutSet: Applier<typeof COMMAND_KIND.RestoreWorkoutSet> = (
  model,
  command,
) => {
  const { timer, endedRest, ...set } = command.payload;
  const found = setsToJoin(model, set.id, set.workoutExerciseId);
  if (!found.ok) return found;
  return applied([
    insertRow(TABLE_NAME.WorkoutSets, set),
    ...movedSets(withRowsBack(found.sets, [set])),
    ...timersRestored(model, { timer, endedRest }, [set]),
  ]);
};

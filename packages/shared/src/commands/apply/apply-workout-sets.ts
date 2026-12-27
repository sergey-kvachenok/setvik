import { hasRoomForSet, isOnlySet, setToRepeat } from '../../exercise/set-editor';
import { TABLE_NAME } from '../../model/row-change-tables';
import {
  NO_REST_BEFORE,
  NOT_DONE,
  type WorkoutExercise,
  type WorkoutSet,
} from '../../model/workout';
import type { CurrentRest } from '../../model/current-rest';
import {
  canBeDone,
  editedNumbers,
  hasSetToDo,
  isDone,
  mayHold,
  setNumbersOf,
  setsOnDone,
} from '../../workout/card-sets';
import { restAfter, restBefore, restBeganAt } from '../../workout/rest';
import { REFUSAL_REASON } from '../refusal';
import { COMMAND_KIND } from '../vocabulary';
import type { Applier, Found } from './apply-result';
import { movedToPlace, placeAtEnd, withRowsBack } from './place-changes';
import type { ReadModel } from './read-model';
import type { RowChange } from './row-change';
import { refusedByRest, restOfSets, restRemoved, restRestored } from './rest-changes';
import { applied, deleteRow, insertRow, refuse, upsertRow } from './row-change-builders';
import { runningWorkoutOf } from './running-workout-of';

// The sets of the running workout (requirements 5.2). Which of the gestures have an inverse:
// decisions/commands.md, "A workout is written by its gestures".

type SetOfCard = { readonly set: WorkoutSet; readonly card: WorkoutExercise };

/** A set of the running workout, done or not, that a gesture may change: no other exercise rests. */
const runningSetOf = (model: ReadModel, id: string): Found<SetOfCard> => {
  const set = model.getWorkoutSet(id);
  const card = set === null ? null : model.getWorkoutExercise(set.workoutExerciseId);
  if (set === null || card === null) return refuse(REFUSAL_REASON.WorkoutSetNotFound);
  const running = runningWorkoutOf(model, card.workoutId);
  if (!running.ok) return running;
  return refusedByRest(model, card.id) ?? { ok: true, set, card };
};

/** The numbers of one set, and of no other. A done one is corrected: it stays done, and when it was. */
export const applyEditWorkoutSet: Applier<typeof COMMAND_KIND.EditWorkoutSet> = (
  model,
  command,
) => {
  const { id, ...changed } = command.payload;
  const found = runningSetOf(model, id);
  if (!found.ok) return found;
  const { card, set } = found;
  const numbers = editedNumbers(card, set, changed);
  if (numbers === null) return refuse(REFUSAL_REASON.WorkoutSetIncomplete);
  if (!mayHold(card, numbers)) return refuse(REFUSAL_REASON.ValueNotRecorded);
  return applied([upsertRow(TABLE_NAME.WorkoutSets, { ...set, ...numbers })]);
};

/**
 * The rest that begins when a set of the card is done: while «Таймер отдыха» is on, one is planned, and a set
 * of the workout is still to be done. `left` are the other sets of the card.
 */
const restStarted = (
  model: ReadModel,
  { card, set, left, doneAt }: SetOfCard & { left: readonly WorkoutSet[]; doneAt: string },
): CurrentRest | null => {
  const rest = restAfter(set.id, doneAt, card.restSec);
  if (rest === null || hasSetToDo(left)) return rest;
  const others = model.getWorkoutExercises(card.workoutId).filter(({ id }) => id !== card.id);
  return hasSetToDo(model.getWorkoutSets(others.map(({ id }) => id))) ? rest : null;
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
  const found = runningSetOf(model, id);
  if (!found.ok) return found;
  const { card, set } = found;
  if (isDone(set)) return refuse(REFUSAL_REASON.WorkoutSetDone);
  if (!canBeDone(card, set)) return refuse(REFUSAL_REASON.WorkoutSetIncomplete);
  const settings = model.getSettings();
  if (settings === null) return refuse(REFUSAL_REASON.SettingsNotFound);
  const sets = model.getWorkoutSets([card.id]);
  const rest = model.getCurrentRest();
  const beganAt = restBeganAt(rest, (setId) => model.getWorkoutSet(setId));
  const before =
    rest === null || beganAt === null ? NO_REST_BEFORE : restBefore(rest, beganAt, doneAt);
  const left = sets.filter((one) => one.id !== id);
  const next = settings.restTimerEnabled ? restStarted(model, { card, set, left, doneAt }) : null;
  return applied([
    ...setsOnDone(card, sets, set, { doneAt, ...before }).map((row) =>
      upsertRow(TABLE_NAME.WorkoutSets, row),
    ),
    ...(next === null ? restRemoved(rest) : [upsertRow(TABLE_NAME.CurrentRest, next)]),
  ]);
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
  const locked = refusedByRest(model, workoutExerciseId);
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

/** «Удалить» at a set, done or not, with the rest that follows it; the later ones close up. The only one stays. */
export const applyDeleteWorkoutSet: Applier<typeof COMMAND_KIND.DeleteWorkoutSet> = (
  model,
  command,
) => {
  const { id } = command.payload;
  const found = runningSetOf(model, id);
  if (!found.ok) return found;
  const sets = model.getWorkoutSets([found.card.id]);
  if (isOnlySet(sets)) return refuse(REFUSAL_REASON.WorkoutSetOnly);
  const rest = restOfSets(model, [found.set]);
  return applied(
    [
      ...restRemoved(rest),
      deleteRow(TABLE_NAME.WorkoutSets, id),
      ...movedSets(sets.filter((set) => set.id !== id)),
    ],
    { kind: COMMAND_KIND.RestoreWorkoutSet, payload: { ...found.set, rest } },
  );
};

/** The «Отменить» of a delete: the row as it was, at its place, whichever exercise rests by then. */
export const applyRestoreWorkoutSet: Applier<typeof COMMAND_KIND.RestoreWorkoutSet> = (
  model,
  command,
) => {
  const { rest, ...set } = command.payload;
  const found = setsToJoin(model, set.id, set.workoutExerciseId);
  if (!found.ok) return found;
  return applied([
    insertRow(TABLE_NAME.WorkoutSets, set),
    ...movedSets(withRowsBack(found.sets, [set])),
    ...restRestored(model, rest, [set]),
  ]);
};

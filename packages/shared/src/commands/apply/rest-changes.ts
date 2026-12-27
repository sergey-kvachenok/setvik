import type { CurrentRest } from '../../model/current-rest';
import { TABLE_NAME } from '../../model/row-change-tables';
import type { WorkoutSet } from '../../model/workout';
import { isLockedByRest, isRestRunning, restBeganAt, restingCardId } from '../../workout/rest';
import { REFUSAL_REASON } from '../refusal';
import type { ApplyRefusal } from './apply-result';
import type { ReadModel } from './read-model';
import type { RowChange } from './row-change';
import { deleteRow, insertRow, refuse } from './row-change-builders';

// What the other gestures of a workout do to the rest, and what the rest does to them (requirements 5.3).

/** Refuses a gesture in the card while the rest of another one runs; null: it may go on. */
export const refusedByRest = (model: ReadModel, cardId: string): ApplyRefusal | null => {
  const restingId = restingCardId(model.getCurrentRest(), (id) => model.getWorkoutSet(id));
  return isLockedByRest(cardId, restingId) ? refuse(REFUSAL_REASON.WorkoutCardLocked) : null;
};

/** The rest is over without a record, when there is one. */
export const restRemoved = (rest: CurrentRest | null): readonly RowChange[] =>
  rest === null ? [] : [deleteRow(TABLE_NAME.CurrentRest, rest.id)];

/** The rest that follows one of the sets, which goes with it. */
export const restOfSets = (
  model: ReadModel,
  sets: readonly { readonly id: string }[],
): CurrentRest | null => {
  const rest = model.getCurrentRest();
  return rest !== null && sets.some(({ id }) => id === rest.setId) ? rest : null;
};

const isSetDoneAfter = (model: ReadModel, at: string): boolean => {
  const running = model.getRunningWorkout();
  const cards = running === null ? [] : model.getWorkoutExercises(running.id);
  return model
    .getWorkoutSets(cards.map(({ id }) => id))
    .some(({ doneAt }) => doneAt !== null && doneAt > at);
};

/**
 * That rest back with its set, which is among the sets that come `back`, as if it had never stopped. A newer
 * one stays instead, none runs while «Таймер отдыха» is off, and none comes back once a set was done
 * without it: the next set would record it.
 */
export const restRestored = (
  model: ReadModel,
  rest: CurrentRest | null,
  back: readonly Pick<WorkoutSet, 'id' | 'doneAt'>[],
): readonly RowChange[] => {
  if (rest === null || model.getCurrentRest() !== null) return [];
  // Any set done while it was there would have taken its place.
  const beganAt = restBeganAt(rest, (setId) => back.find(({ id }) => id === setId));
  if (beganAt === null || isSetDoneAfter(model, beganAt)) return [];
  const isKept = !isRestRunning(rest) || model.getSettings()?.restTimerEnabled === true;
  return isKept ? [insertRow(TABLE_NAME.CurrentRest, rest)] : [];
};

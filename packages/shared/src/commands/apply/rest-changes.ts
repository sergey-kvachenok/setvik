import type { CurrentRest } from '../../model/current-rest';
import { TABLE_NAME } from '../../model/row-change-tables';
import { isLockedByRest, isRestRunning, restingCardId } from '../../workout/rest';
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

/**
 * That rest back with its set, as if it had never stopped. A newer one stays instead, and none runs while
 * «Таймер отдыха» is off.
 */
export const restRestored = (model: ReadModel, rest: CurrentRest | null): readonly RowChange[] => {
  if (rest === null || model.getCurrentRest() !== null) return [];
  const isKept = !isRestRunning(rest) || model.getSettings()?.restTimerEnabled === true;
  return isKept ? [insertRow(TABLE_NAME.CurrentRest, rest)] : [];
};

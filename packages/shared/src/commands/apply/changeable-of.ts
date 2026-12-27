import type { WorkoutExercise, WorkoutSet } from '../../model/workout';
import { REFUSAL_REASON } from '../refusal';
import type { Found } from './apply-result';
import type { ReadModel } from './read-model';
import { refuse } from './row-change-builders';
import { runningWorkoutOf } from './running-workout-of';
import { refusedByOtherCard, refusedByOtherSet } from './timer-changes';

// What of the running workout a gesture may change: while a timer runs, nothing but what it is of.

/** A card of the running workout whose settings may change. */
export const changeableCardOf = (
  model: ReadModel,
  id: string,
): Found<{ readonly card: WorkoutExercise }> => {
  const card = model.getWorkoutExercise(id);
  if (card === null) return refuse(REFUSAL_REASON.WorkoutCardNotFound);
  const running = runningWorkoutOf(model, card.workoutId);
  if (!running.ok) return running;
  return refusedByOtherCard(model, id) ?? { ok: true, card };
};

export type SetOfCard = { readonly set: WorkoutSet; readonly card: WorkoutExercise };

/** A set of the running workout, done or not, that may change. */
export const changeableSetOf = (model: ReadModel, id: string): Found<SetOfCard> => {
  const set = model.getWorkoutSet(id);
  if (set === null) return refuse(REFUSAL_REASON.WorkoutSetNotFound);
  const found = changeableCardOf(model, set.workoutExerciseId);
  if (!found.ok) return found;
  return refusedByOtherSet(model, id) ?? { ok: true, set, card: found.card };
};

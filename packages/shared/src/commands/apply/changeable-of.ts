import {
  isStanding,
  type StandingCard,
  type WorkoutExercise,
  type WorkoutSet,
} from '../../model/workout';
import { REFUSAL_REASON } from '../refusal';
import type { Found } from './apply-result';
import type { ReadModel } from './read-model';
import { refuse } from './row-change-builders';
import { runningWorkoutOf } from './running-workout-of';
import { refusedByOtherCard, refusedByOtherSet, refusedWhileOtherRuns } from './timer-changes';

// What of the running workout a gesture may change: while a timer runs, nothing but the exercise it is of and
// those of its superset.

/** A card that stands in the running workout; one that was taken out of it is as good as gone. */
export const standingCardOf = (
  model: ReadModel,
  id: string,
): Found<{ readonly card: StandingCard }> => {
  const card = model.getWorkoutExercise(id);
  if (card === null || !isStanding(card)) return refuse(REFUSAL_REASON.WorkoutCardNotFound);
  const running = runningWorkoutOf(model, card.workoutId);
  return running.ok ? { ok: true, card } : running;
};

/** A card of the running workout whose settings may change. */
export const changeableCardOf = (
  model: ReadModel,
  id: string,
): Found<{ readonly card: WorkoutExercise }> => {
  const found = standingCardOf(model, id);
  return found.ok ? (refusedByOtherCard(model, found.card) ?? found) : found;
};

export type SetOfCard = { readonly set: WorkoutSet; readonly card: WorkoutExercise };

/** A set of the running workout, done or not, that may change. */
export const changeableSetOf = (model: ReadModel, id: string): Found<SetOfCard> => {
  const set = model.getWorkoutSet(id);
  if (set === null) return refuse(REFUSAL_REASON.WorkoutSetNotFound);
  const found = changeableCardOf(model, set.workoutExerciseId);
  if (!found.ok) return found;
  return refusedByOtherSet(model, set) ?? { ok: true, set, card: found.card };
};

/** One that may be done or started now. */
export const doableSetOf = (model: ReadModel, id: string): Found<SetOfCard> => {
  const found = changeableSetOf(model, id);
  return found.ok ? (refusedWhileOtherRuns(model, id) ?? found) : found;
};

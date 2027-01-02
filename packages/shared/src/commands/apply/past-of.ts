import { isRunning, type Workout, type WorkoutExercise } from '../../model/workout';
import { hasDoneSet, isDone } from '../../workout/card-sets';
import type { Command } from '../command';
import { REFUSAL_REASON } from '../refusal';
import type { ApplySuccess, Found } from './apply-result';
import type { SetOfCard } from './changeable-of';
import type { ReadModel } from './read-model';
import type { RowChange } from './row-change';
import { applied, refuse } from './row-change-builders';

// What of the history a gesture may change (requirements 7.1). The workout that runs has commands of its own
// (changeable-of.ts), and neither timer nor pause of it is asked about here.

/** What a command of the history did: none of it is an action of the workout that runs beside it. */
export const appliedInPast = (changes: readonly RowChange[], inverse?: Command): ApplySuccess => ({
  ...applied(changes, inverse),
  actionAt: null,
});

/** A workout of the history. */
export const pastWorkoutOf = (
  model: ReadModel,
  id: string,
): Found<{ readonly workout: Workout }> => {
  const workout = model.getWorkout(id);
  if (workout === null) return refuse(REFUSAL_REASON.WorkoutNotFound);
  return isRunning(workout) ? refuse(REFUSAL_REASON.WorkoutRuns) : { ok: true, workout };
};

/** An exercise of one. */
export const pastCardOf = (
  model: ReadModel,
  id: string,
): Found<{ readonly card: WorkoutExercise }> => {
  const card = model.getWorkoutExercise(id);
  if (card === null) return refuse(REFUSAL_REASON.WorkoutCardNotFound);
  const found = pastWorkoutOf(model, card.workoutId);
  return found.ok ? { ok: true, card } : found;
};

/** A done set of one; those that were not done are only counted there. */
export const donePastSetOf = (model: ReadModel, id: string): Found<SetOfCard> => {
  const set = model.getWorkoutSet(id);
  if (set === null) return refuse(REFUSAL_REASON.WorkoutSetNotFound);
  const found = pastCardOf(model, set.workoutExerciseId);
  if (!found.ok) return found;
  return isDone(set)
    ? { ok: true, set, card: found.card }
    : refuse(REFUSAL_REASON.WorkoutSetNotDone);
};

export const GOES_WITH_SET = {
  Nothing: 'nothing',
  Exercise: 'exercise',
  Workout: 'workout',
} as const;

/**
 * What a past set takes along when it is deleted (requirements 7.1): with the last done one, a warm-up as well, its
 * exercise goes, and with the last exercise the workout.
 */
export const goesWithPastSet = (
  model: ReadModel,
  { set, card }: SetOfCard,
): (typeof GOES_WITH_SET)[keyof typeof GOES_WITH_SET] => {
  const others = model.getWorkoutSets([card.id]).filter(({ id }) => id !== set.id);
  if (hasDoneSet(others)) return GOES_WITH_SET.Nothing;
  const isOnly = model.getWorkoutExercises(card.workoutId).every(({ id }) => id === card.id);
  return isOnly ? GOES_WITH_SET.Workout : GOES_WITH_SET.Exercise;
};

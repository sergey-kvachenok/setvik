import type { RunningWorkout } from '../../model/workout';
import { REFUSAL_REASON } from '../refusal';
import type { Found } from './apply-result';
import type { ReadModel } from './read-model';
import { refuse } from './row-change-builders';

/**
 * The workout, refused unless it runs: a gesture of a workout changes no other. The one that runs is what is
 * read, since the last action is written to it as well (last-action.ts).
 */
export const runningWorkoutOf = (
  model: ReadModel,
  id: string,
): Found<{ readonly workout: RunningWorkout }> => {
  const workout = model.getRunningWorkout();
  if (workout?.id === id) return { ok: true, workout };
  return refuse(
    model.getWorkout(id) === null ? REFUSAL_REASON.WorkoutNotFound : REFUSAL_REASON.WorkoutFinished,
  );
};

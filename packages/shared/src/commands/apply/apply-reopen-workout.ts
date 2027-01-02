import { TABLE_NAME } from '../../model/row-change-tables';
import { WORKOUT_STATE } from '../../model/workout';
import { endOfLast } from '../../workout/reopened';
import { pauseBetween } from '../../workout/running-time';
import { REFUSAL_REASON } from '../refusal';
import type { COMMAND_KIND } from '../vocabulary';
import type { Applier } from './apply-result';
import { pastWorkoutOf } from './past-of';
import { circleReopened } from './program-circle';
import { applied, refuse, upsertRow } from './row-change-builders';

/**
 * «Продолжить тренировку» of the history (requirements 7.1): the same workout runs again with its exercises and sets as they
 * are now, and the time since its end is a pause. That it ended today is asked by the gesture, which knows the day (canRunAgain).
 * It destroys nothing and has no inverse: a finish brings it back to the history.
 */
export const applyReopenWorkout: Applier<typeof COMMAND_KIND.ReopenWorkout> = (
  model,
  { payload: { id, reopenedAt } },
) => {
  const past = pastWorkoutOf(model, id);
  if (!past.ok) return past;
  if (model.getRunningWorkout() !== null) return refuse(REFUSAL_REASON.ActiveWorkoutExists);
  const { workout } = past;
  const end = endOfLast(workout, model.getWorkoutsAfter(null, 1)[0] ?? null);
  if (end === null) return refuse(REFUSAL_REASON.WorkoutOver);
  return applied([
    upsertRow(TABLE_NAME.Workouts, {
      ...workout,
      state: WORKOUT_STATE.Running,
      finishedAt: null,
      pausedSec: workout.pausedSec + pauseBetween(end, reopenedAt),
      lastActionAt: reopenedAt,
    }),
    ...circleReopened(model, workout.programWorkoutId),
  ]);
};

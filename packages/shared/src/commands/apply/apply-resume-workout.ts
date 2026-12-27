import { TABLE_NAME } from '../../model/row-change-tables';
import { ACTIVITY, activityOf } from '../../workout/activity';
import { secondsBetween } from '../../workout/stored-times';
import type { COMMAND_KIND } from '../vocabulary';
import type { Applier } from './apply-result';
import { applied, updateRow } from './row-change-builders';
import { runningWorkoutOf } from './running-workout-of';

/**
 * «Продолжить» (requirements 5.8): the time since the last action is one more pause, once the workout is paused;
 * one that is only asked about loses nothing. Either way it goes on from now. One that is neither is as it
 * should be, so a second tap changes nothing.
 */
export const applyResumeWorkout: Applier<typeof COMMAND_KIND.ResumeWorkout> = (model, command) => {
  const { id, resumedAt } = command.payload;
  const running = runningWorkoutOf(model, id);
  if (!running.ok) return running;
  const { lastActionAt, pausedSec } = running.workout;
  const { state } = activityOf(running.workout, model.getCurrentTimer(), resumedAt);
  if (state === ACTIVITY.Active) return applied([]);
  // Whole seconds, and never more than there were: the time that is shown does not go back.
  const pause = state === ACTIVITY.Paused ? Math.floor(secondsBetween(lastActionAt, resumedAt)) : 0;
  const patch = { pausedSec: pausedSec + pause, lastActionAt: resumedAt };
  return applied([updateRow(TABLE_NAME.Workouts, id, patch)]);
};

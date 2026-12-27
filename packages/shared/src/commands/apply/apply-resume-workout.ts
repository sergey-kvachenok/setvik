import { TABLE_NAME } from '../../model/row-change-tables';
import { ACTIVITY, activityOf, untilStoppedOf } from '../../workout/activity';
import { secondsBetween } from '../../workout/stored-times';
import type { COMMAND_KIND } from '../vocabulary';
import type { Applier } from './apply-result';
import { applied, updateRow } from './row-change-builders';
import { whatRunsIn } from './running-set-of';
import { runningWorkoutOf } from './running-workout-of';
import { allTimers, timersRemoved } from './timer-changes';

/**
 * «Продолжить» (requirements 5.8): the time since the last action is one more pause, once the workout is paused;
 * one that is only asked about loses nothing, and neither does one whose set runs until «Стоп»: the user was at it
 * all along. The rest the user left in is over, and the next set records none, as where there was no rest before it.
 * Either way it goes on from now. One that is neither is as it should be, so a second tap changes nothing.
 */
export const applyResumeWorkout: Applier<typeof COMMAND_KIND.ResumeWorkout> = (model, command) => {
  const { id, resumedAt } = command.payload;
  const running = runningWorkoutOf(model, id);
  if (!running.ok) return running;
  const { pausedSec } = running.workout;
  const runs = whatRunsIn(model);
  const { state, standsAt } = activityOf(running.workout, runs, resumedAt);
  if (state === ACTIVITY.Active) return applied([]);
  const wasThere = untilStoppedOf(runs) !== null;
  const isPause = state === ACTIVITY.Paused && !wasThere;
  // Whole seconds, and never more than there were: the time that is shown does not go back.
  const pause = isPause ? Math.floor(secondsBetween(standsAt, resumedAt)) : 0;
  const patch = { pausedSec: pausedSec + pause, lastActionAt: resumedAt };
  // A set that runs keeps its time, and the rest before it.
  const rest = wasThere ? [] : timersRemoved(allTimers(model));
  return applied([...rest, updateRow(TABLE_NAME.Workouts, id, patch)]);
};

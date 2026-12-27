import { isPartOf, TABLE_NAME } from '../../model/row-change-tables';
import type { RunningWorkout } from '../../model/workout';
import { ACTIVITY, activityOf, type WhatRuns } from '../../workout/activity';
import { laterOf } from '../../workout/stored-times';
import type { ImplementedKind } from '../payloads';
import { REFUSAL_REASON } from '../refusal';
import { COMMAND_KIND } from '../vocabulary';
import type { ApplyResult } from './apply-result';
import type { ReadModel } from './read-model';
import { ROW_CHANGE_OP, type RowChange } from './row-change';
import { refuse, updateRow } from './row-change-builders';
import { whatRunsIn } from './running-set-of';

// The last action of the running workout (requirements 5.8), written with every command that changes a row of it.
// What the command changed says so, and not its kind, so a new one is an action without a word
// (decisions/commands.md, "The last action is written in one place").

/** What may be done to a paused workout. */
const OF_A_PAUSE: ReadonlySet<ImplementedKind> = new Set([
  COMMAND_KIND.ResumeWorkout,
  COMMAND_KIND.FinishWorkout,
  COMMAND_KIND.CancelWorkout,
]);

const isOfWorkout = ({ table }: RowChange): boolean => isPartOf(table, TABLE_NAME.Workouts);

/** Whether the change says itself what the last action is: the workout begins, ends, comes back or goes on. */
const saysLastAction = (change: RowChange): boolean => {
  if (change.table !== TABLE_NAME.Workouts) return false;
  return change.op !== ROW_CHANGE_OP.Update || change.patch.lastActionAt !== undefined;
};

const isPaused = (model: ReadModel, workout: RunningWorkout, at: string): boolean => {
  const isWith = (runs: WhatRuns) => activityOf(workout, runs, at).state === ACTIVITY.Paused;
  // What runs only puts the pause off, so it is read only when there may be one.
  return isWith(null) && isWith(whatRunsIn(model));
};

/**
 * The result of a command made at `at`, with the last action of the workout it changed; refused when that one is
 * paused and the command is none of a pause.
 */
export const withLastAction = (
  model: ReadModel,
  kind: ImplementedKind,
  result: ApplyResult,
  at: string,
): ApplyResult => {
  if (!result.ok || result.actionAt === null || !result.changes.some(isOfWorkout)) return result;
  const workout = model.getRunningWorkout();
  // It begins or comes back.
  if (workout === null) return result;
  if (!OF_A_PAUSE.has(kind) && isPaused(model, workout, at)) {
    return refuse(REFUSAL_REASON.WorkoutPaused);
  }
  if (result.changes.some(saysLastAction)) return result;
  const lastActionAt =
    result.actionAt === undefined ? at : laterOf(workout.lastActionAt, result.actionAt);
  return {
    ...result,
    changes: [...result.changes, updateRow(TABLE_NAME.Workouts, workout.id, { lastActionAt })],
  };
};

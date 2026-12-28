import { isPartOf, TABLE_NAME } from '../../model/row-change-tables';
import type { RunningWorkout } from '../../model/workout';
import { ACTIVITY, type Activity, activityOf } from '../../workout/activity';
import { laterOf } from '../../workout/stored-times';
import type { ImplementedKind } from '../payloads';
import { REFUSAL_REASON } from '../refusal';
import { COMMAND_KIND } from '../vocabulary';
import type { ApplyResult } from './apply-result';
import type { ReadModel } from './read-model';
import { appliedWithout, restLeft } from './rest-left';
import { ROW_CHANGE_OP, type RowChange } from './row-change';
import { refuse, updateRow } from './row-change-builders';
import { whatRunsIn } from './running-set-of';

// The last action of the running workout (requirements 5.8), written with every command that changes a row of it.
// What the command changed says so, and not its kind, so a new one is an action without a word
// (decisions/commands.md, "The last action is written in one place").

/** What may be done to a paused workout: each says itself what becomes of the rest the user left in. */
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

/** The result with the last action of the workout, unless it says it. */
const actionOf = (workout: RunningWorkout, result: ApplyResult, at: string): ApplyResult => {
  if (!result.ok || result.changes.some(saysLastAction)) return result;
  const lastActionAt = result.actionAt ? laterOf(workout.lastActionAt, result.actionAt) : at;
  return {
    ...result,
    changes: [...result.changes, updateRow(TABLE_NAME.Workouts, workout.id, { lastActionAt })],
  };
};

const stateOf = (model: ReadModel, workout: RunningWorkout, at: string): Activity['state'] => {
  // What runs only puts the question and the pause off, so it is read only when there may be one.
  const { state } = activityOf(workout, null, at);
  return state === ACTIVITY.Active ? state : activityOf(workout, whatRunsIn(model), at).state;
};

/** Whether the command is something done in the running workout. */
const isAction = (result: ApplyResult): boolean =>
  result.ok && result.actionAt !== null && result.changes.some(isOfWorkout);

/**
 * The result of a command made at `at`, with the last action of the workout it changed; refused when that one is
 * paused and the command is none of a pause. One made while the question stands is the answer «Продолжить» too, so
 * the rest the user left in is over before it.
 */
export const withLastAction = (
  model: ReadModel,
  kind: ImplementedKind,
  apply: (model: ReadModel) => ApplyResult,
  at: string,
): ApplyResult => {
  const result = apply(model);
  const workout = isAction(result) ? model.getRunningWorkout() : null;
  // It changes none, or that one begins or comes back.
  if (workout === null) return result;
  if (OF_A_PAUSE.has(kind)) return actionOf(workout, result, at);
  const state = stateOf(model, workout, at);
  if (state === ACTIVITY.Paused) return refuse(REFUSAL_REASON.WorkoutPaused);
  const left = state === ACTIVITY.Asked ? restLeft(model, whatRunsIn(model)) : [];
  return actionOf(workout, left.length === 0 ? result : appliedWithout(left, model, apply), at);
};

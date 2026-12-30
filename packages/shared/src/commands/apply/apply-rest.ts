import { isRestTimer, type RestTimer } from '../../model/current-timer';
import { TABLE_NAME } from '../../model/row-change-tables';
import type { WorkoutSet } from '../../model/workout';
import { isRestOver, restEnded, withRestMoved } from '../../workout/rest';
import { setInChain, setLedTo } from '../../workout/timer-chain';
import { REFUSAL_REASON } from '../refusal';
import type { COMMAND_KIND } from '../vocabulary';
import type { Applier, ApplySuccess, Found } from './apply-result';
import { timedCardOf } from './cards-of-workout';
import type { ReadModel } from './read-model';
import { applied, refuse, upsertRow } from './row-change-builders';
import { restEndedAt } from './timer-changes';

// The buttons of the rest (requirements 5.3), and its end in «По таймеру» (5.4). It begins with the set done
// before it and is recorded with the one after it: set-done.ts.

const runningRestOf = (model: ReadModel, setId: string): Found<{ readonly rest: RestTimer }> => {
  const timer = model.getCurrentTimer();
  return isRestTimer(timer) && timer.setId === setId
    ? { ok: true, rest: timer }
    : refuse(REFUSAL_REASON.RestNotFound);
};

/** The set that begins by itself after the rest; null: none does. */
const ledToBy = (model: ReadModel, rest: RestTimer): WorkoutSet | null => {
  const after = rest.goesOn ? model.getWorkoutSet(rest.setId) : null;
  const card = after && model.getWorkoutExercise(after.workoutExerciseId);
  return card && setLedTo(rest, timedCardOf(model, card));
};

/**
 * A rest in a chain was ended at `endedAt`, unless it was over by then: it is exact, and the set it led to
 * begins at the same moment, without a preparation. That moment is the action, however late it is seen.
 */
const goneOn = (rest: RestTimer, next: WorkoutSet, endedAt: string): ApplySuccess => {
  const at = isRestOver(rest, Date.parse(endedAt)) ? rest.restEndsAt : endedAt;
  const changes = [
    upsertRow(TABLE_NAME.EndedRest, restEnded(rest, at)),
    // The set takes the row of the rest.
    upsertRow(TABLE_NAME.CurrentTimer, setInChain(next.id, at)),
  ];
  return { ok: true, changes, actionAt: at };
};

/** «−15 с», «+15 с»: of this rest only, never of the planned one. «−15 с» past the end ends it. */
export const applyMoveRestEnd: Applier<typeof COMMAND_KIND.MoveRestEnd> = (model, command) => {
  const { setId, bySec, movedAt } = command.payload;
  const found = runningRestOf(model, setId);
  if (!found.ok) return found;
  const moved = withRestMoved(found.rest, bySec);
  const next = isRestOver(moved, Date.parse(movedAt)) ? ledToBy(model, moved) : null;
  return next === null
    ? applied([upsertRow(TABLE_NAME.CurrentTimer, moved)])
    : goneOn(found.rest, next, movedAt);
};

/**
 * «Начать подход», and the end of a rest in a chain however late that is seen: `endedAt` is when. Without a
 * chain, or when the user goes to another exercise (`goesOn` is false), the rest waits to be recorded with the next
 * set, and nothing begins.
 */
export const applyEndRest: Applier<typeof COMMAND_KIND.EndRest> = (model, command) => {
  const { setId, endedAt, goesOn } = command.payload;
  const found = runningRestOf(model, setId);
  if (!found.ok) return found;
  const next = goesOn ? ledToBy(model, found.rest) : null;
  return next === null
    ? applied(restEndedAt(found.rest, endedAt))
    : goneOn(found.rest, next, endedAt);
};

/**
 * The timer runs on, and nothing follows it by itself until the next «Старт». Of a rest that is over the app says
 * so by itself, which is no action of the user.
 */
export const applyStopTimerChain: Applier<typeof COMMAND_KIND.StopTimerChain> = (
  model,
  command,
  at,
) => {
  const timer = model.getCurrentTimer();
  if (timer?.setId !== command.payload.setId) return refuse(REFUSAL_REASON.TimerNotFound);
  const result = applied([upsertRow(TABLE_NAME.CurrentTimer, { ...timer, goesOn: false })]);
  return isRestTimer(timer) && isRestOver(timer, Date.parse(at))
    ? { ...result, actionAt: null }
    : result;
};

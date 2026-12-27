import { hasTime } from '../../exercise/exercise-type';
import { isRestTimer, isSetTimer } from '../../model/current-timer';
import { TABLE_NAME } from '../../model/row-change-tables';
import type { WorkoutExercise } from '../../model/workout';
import { isDone } from '../../workout/card-sets';
import { runningSetIdOf } from '../../workout/current-timer';
import {
  canBeStarted,
  endedByStop,
  endedBySwitch,
  endedByTimer,
  setStarted,
  type TimedEnd,
  timedRunOf,
} from '../../workout/timed-set';
import { mayGoOn } from '../../workout/timer-chain';
import { REFUSAL_REASON } from '../refusal';
import type { COMMAND_KIND } from '../vocabulary';
import type { Applier, ApplyResult } from './apply-result';
import { timedCardOf } from './cards-of-workout';
import { changeableCardOf, changeableSetOf, doableSetOf, type SetOfCard } from './changeable-of';
import type { ReadModel } from './read-model';
import { applied, refuse, upsertRow } from './row-change-builders';
import { runningSetOf } from './running-set-of';
import { setDone } from './set-done';
import { currentTimerRemoved, restEndedAt } from './timer-changes';

// A set with a time (requirements 5.4): what its timer does is decided in workout/timed-set.ts.

/** «Старт»: the preparation begins, and the rest that runs is over, exact; the set records it once it is done. */
export const applyStartTimedSet: Applier<typeof COMMAND_KIND.StartTimedSet> = (model, command) => {
  const { id, startedAt } = command.payload;
  const found = doableSetOf(model, id);
  if (!found.ok) return found;
  const { card, set } = found;
  const timer = model.getCurrentTimer();
  if (!hasTime(card)) return refuse(REFUSAL_REASON.ValueNotRecorded);
  if (runningSetIdOf(timer) === id) return refuse(REFUSAL_REASON.WorkoutSetRuns);
  if (isDone(set)) return refuse(REFUSAL_REASON.WorkoutSetDone);
  if (!canBeStarted(set)) return refuse(REFUSAL_REASON.WorkoutSetIncomplete);
  const settings = model.getSettings();
  if (settings === null) return refuse(REFUSAL_REASON.SettingsNotFound);
  const { block } = timedCardOf(model, card);
  return applied([
    ...(isRestTimer(timer) ? restEndedAt(timer, startedAt) : []),
    upsertRow(
      TABLE_NAME.CurrentTimer,
      setStarted(id, startedAt, mayGoOn(block, settings.restTimerEnabled)),
    ),
  ]);
};

/**
 * The set after its timer: done with the time it took, or still to be done. `byItself`: not by «Стоп», so
 * «По таймеру» goes on, unless its chain was stopped.
 */
const settled = (
  model: ReadModel,
  found: SetOfCard,
  { end, byItself }: { readonly end: TimedEnd; readonly byItself: boolean },
): ApplyResult => {
  if (!end.isRecorded) return applied(currentTimerRemoved(model));
  const goesOn = byItself && model.getCurrentTimer()?.goesOn === true;
  return setDone(model, found, { doneAt: end.doneAt, timeSec: end.timeSec, goesOn });
};

/**
 * «Стоп», and «По таймеру» at 0 however late that is seen: `endedAt` is when, not what is recorded. What the
 * timer ended is an action at its 0.
 */
export const applyEndTimedSet: Applier<typeof COMMAND_KIND.EndTimedSet> = (model, command) => {
  const { id, endedAt } = command.payload;
  const found = changeableSetOf(model, id);
  if (!found.ok) return found;
  const run = timedRunOf(model.getCurrentTimer(), found.set, found.card);
  if (run === null) return refuse(REFUSAL_REASON.TimedSetNotFound);
  const byTimer = endedByTimer(run, endedAt);
  const result = settled(model, found, {
    end: endedByStop(run, endedAt),
    byItself: byTimer !== null,
  });
  return result.ok && byTimer !== null ? { ...result, actionAt: byTimer.doneAt } : result;
};

/**
 * The timer of a set goes, and nothing is recorded: its signals broke off while the app was closed. The app says
 * so by itself, so it is no action of the user.
 */
export const applyDropTimedSet: Applier<typeof COMMAND_KIND.DropTimedSet> = (model, command) => {
  const timer = model.getCurrentTimer();
  return isSetTimer(timer) && timer.setId === command.payload.id
    ? { ...applied(currentTimerRemoved(model)), actionAt: null }
    : refuse(REFUSAL_REASON.TimedSetNotFound);
};

/** How the switch to another mode ends the set of the card that runs; null: there is none, or it runs on. */
const endOfSwitch = (
  model: ReadModel,
  card: WorkoutExercise,
  [timerMode, changedAt]: readonly [WorkoutExercise['timerMode'], string],
): (Pick<SetOfCard, 'set'> & { readonly end: TimedEnd }) | null => {
  const running = runningSetOf(model);
  if (running?.card.id !== card.id) return null;
  const end = endedBySwitch(running.run, timerMode, changedAt);
  return end === null ? null : { set: running.set, end };
};

/**
 * «По таймеру | До остановки» in a workout: of this card only, never of the library. A set that is past its
 * plan by then is recorded at once.
 */
export const applyChangeWorkoutTimerMode: Applier<typeof COMMAND_KIND.ChangeWorkoutTimerMode> = (
  model,
  command,
) => {
  const { id, timerMode, changedAt } = command.payload;
  const found = changeableCardOf(model, id);
  if (!found.ok) return found;
  if (!hasTime(found.card)) return refuse(REFUSAL_REASON.ValueNotRecorded);
  const card = { ...found.card, timerMode };
  const changed = upsertRow(TABLE_NAME.WorkoutExercises, card);
  const ended = endOfSwitch(model, found.card, [timerMode, changedAt]);
  if (ended === null) return applied([changed]);
  const result = settled(model, { card, set: ended.set }, { end: ended.end, byItself: true });
  return result.ok ? applied([changed, ...result.changes]) : result;
};

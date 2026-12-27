import { isRestTimer, type RestTimer } from '../../model/current-timer';
import { TABLE_NAME } from '../../model/row-change-tables';
import { NO_REST_BEFORE, type WorkoutSet } from '../../model/workout';
import { hasSetToDo, setsOnDone } from '../../workout/card-sets';
import { restAfter, restBefore, restBeganAt } from '../../workout/rest';
import { REFUSAL_REASON } from '../refusal';
import type { ApplyResult } from './apply-result';
import type { SetOfCard } from './changeable-of';
import type { ReadModel } from './read-model';
import { applied, refuse, upsertRow } from './row-change-builders';
import { allTimers, timersRemoved } from './timer-changes';

// What is written when a set is done, by «Готово» or by its timer (requirements 5.2, 5.3, 5.4).

/**
 * The rest that begins when a set of the card is done: while «Таймер отдыха» is on, one is planned, and a set
 * of the workout is still to be done. `left` are the other sets of the card.
 */
const restStarted = (
  model: ReadModel,
  { card, set, left, doneAt }: SetOfCard & { left: readonly WorkoutSet[]; doneAt: string },
): RestTimer | null => {
  const rest = restAfter(set.id, doneAt, card.restSec);
  if (rest === null || hasSetToDo(left)) return rest;
  const others = model.getWorkoutExercises(card.workoutId).filter(({ id }) => id !== card.id);
  return hasSetToDo(model.getWorkoutSets(others.map(({ id }) => id))) ? rest : null;
};

/** What the set keeps of the rest before it: the one that runs, or the one that waits to be recorded. */
const restTaken = (model: ReadModel, doneAt: string): ReturnType<typeof restBefore> => {
  const { timer, endedRest } = allTimers(model);
  const [rest, endedAt] = isRestTimer(timer)
    ? [timer, null]
    : [endedRest, endedRest?.endedAt ?? null];
  const beganAt = restBeganAt(rest, (setId) => model.getWorkoutSet(setId));
  return beganAt === null ? NO_REST_BEFORE : restBefore(endedAt, beganAt, doneAt);
};

type Done = { readonly doneAt: string; readonly timeSec?: number };

/**
 * The rows of the set done with the numbers it has, and `timeSec`, the time its timer took, in place of the
 * planned one; with the rest before it; the later of the card's `sets` get the numbers they have none of
 * (setsOnDone).
 */
export const rowsDone = (
  model: ReadModel,
  { card, set, sets }: SetOfCard & { readonly sets: readonly WorkoutSet[] },
  done: Done,
): readonly WorkoutSet[] =>
  setsOnDone(card, sets, set, { ...done, ...restTaken(model, done.doneAt) });

/** Those rows, and the rest after the set, which begins. */
export const setDone = (model: ReadModel, { card, set }: SetOfCard, done: Done): ApplyResult => {
  const { doneAt } = done;
  const settings = model.getSettings();
  if (settings === null) return refuse(REFUSAL_REASON.SettingsNotFound);
  const sets = model.getWorkoutSets([card.id]);
  const left = sets.filter(({ id }) => id !== set.id);
  const next = settings.restTimerEnabled ? restStarted(model, { card, set, left, doneAt }) : null;
  const { timer, endedRest } = allTimers(model);
  return applied([
    ...rowsDone(model, { card, set, sets }, done).map((row) =>
      upsertRow(TABLE_NAME.WorkoutSets, row),
    ),
    // The rest that begins takes the row of the timer that ended.
    ...timersRemoved({ timer: next === null ? timer : null, endedRest }),
    ...(next === null ? [] : [upsertRow(TABLE_NAME.CurrentTimer, next)]),
  ]);
};

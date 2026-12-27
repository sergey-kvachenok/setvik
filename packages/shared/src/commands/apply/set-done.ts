import { isRestTimer } from '../../model/current-timer';
import { TABLE_NAME } from '../../model/row-change-tables';
import { NO_REST_BEFORE, type WorkoutSet } from '../../model/workout';
import { setsOnDone, withChangedSets } from '../../workout/card-sets';
import { restBefore, restBeganAt } from '../../workout/rest';
import { hasOtherToDo, timerAfterSet } from '../../workout/timer-chain';
import { REFUSAL_REASON } from '../refusal';
import type { ApplyResult } from './apply-result';
import type { SetOfCard } from './changeable-of';
import type { ReadModel } from './read-model';
import { applied, refuse, upsertRow } from './row-change-builders';
import { allTimers, timersRemoved } from './timer-changes';

// What is written when a set is done, by «Готово» or by its timer (requirements 5.2, 5.3, 5.4).

const setsOfWorkout = (model: ReadModel, workoutId: string): readonly WorkoutSet[] =>
  model.getWorkoutSets(model.getWorkoutExercises(workoutId).map(({ id }) => id));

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

/**
 * Those rows, and what begins after the set: its rest, or, without one in «По таймеру», the next set. `goesOn`:
 * the set was ended by its timer, and that goes on by itself.
 */
export const setDone = (
  model: ReadModel,
  { card, set }: SetOfCard,
  { goesOn, ...done }: Done & { readonly goesOn: boolean },
): ApplyResult => {
  const settings = model.getSettings();
  if (settings === null) return refuse(REFUSAL_REASON.SettingsNotFound);
  const sets = model.getWorkoutSets([card.id]);
  const rows = rowsDone(model, { card, set, sets }, done);
  const next = timerAfterSet(
    { setId: set.id, doneAt: done.doneAt, goesOn },
    { card, sets: withChangedSets(sets, rows) },
    {
      isRestOn: settings.restTimerEnabled,
      hasOtherToDo: () => hasOtherToDo(setsOfWorkout(model, card.workoutId), card.id),
    },
  );
  const { timer, endedRest } = allTimers(model);
  return applied([
    ...rows.map((row) => upsertRow(TABLE_NAME.WorkoutSets, row)),
    // What begins takes the row of the timer that ended.
    ...timersRemoved({ timer: next === null ? timer : null, endedRest }),
    ...(next === null ? [] : [upsertRow(TABLE_NAME.CurrentTimer, next)]),
  ]);
};

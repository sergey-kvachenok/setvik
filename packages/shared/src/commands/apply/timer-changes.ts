import { isRestTimer, type RestTimer } from '../../model/current-timer';
import type { EndedRest } from '../../model/ended-rest';
import { TABLE_NAME } from '../../model/row-change-tables';
import type { WorkoutSet } from '../../model/workout';
import { isDone } from '../../workout/card-sets';
import {
  cardOfTimer,
  isCardLocked,
  isSetLocked,
  runningSetIdOf,
} from '../../workout/current-timer';
import { restBeganAt, restEnded } from '../../workout/rest';
import type { StoredTimers } from '../payloads/timers';
import { REFUSAL_REASON } from '../refusal';
import type { ApplyRefusal } from './apply-result';
import type { ReadModel } from './read-model';
import type { RowChange } from './row-change';
import { deleteRow, insertRow, refuse, upsertRow } from './row-change-builders';
import { setsOfWorkout } from './sets-of-workout';

// What the other gestures of a workout do to its timer and to the rest that waits to be recorded, and what the
// timer does to them (requirements 5.2, 5.3).

/** Refuses a gesture in the card while the timer of another one runs; null: it may go on. */
export const refusedByOtherCard = (model: ReadModel, cardId: string): ApplyRefusal | null => {
  const timedCardId = cardOfTimer(model.getCurrentTimer(), (id) => model.getWorkoutSet(id));
  return isCardLocked(cardId, timedCardId) ? refuse(REFUSAL_REASON.WorkoutCardLocked) : null;
};

/** Refuses a gesture on the set while another one runs, and, if it runs itself, one it must be stopped for. */
export const refusedByOtherSet = (model: ReadModel, setId: string): ApplyRefusal | null =>
  isSetLocked(setId, runningSetIdOf(model.getCurrentTimer()))
    ? refuse(REFUSAL_REASON.WorkoutSetLocked)
    : null;
export const refusedIfRuns = (model: ReadModel, setId: string): ApplyRefusal | null =>
  runningSetIdOf(model.getCurrentTimer()) === setId ? refuse(REFUSAL_REASON.WorkoutSetRuns) : null;

/** The rest that runs is over and waits to be recorded. */
export const restEndedAt = (rest: RestTimer, endedAt: string): readonly RowChange[] => [
  deleteRow(TABLE_NAME.CurrentTimer, rest.id),
  upsertRow(TABLE_NAME.EndedRest, restEnded(rest, endedAt)),
];

/** The rows go, whichever there are. */
export const timersRemoved = ({ timer, endedRest }: StoredTimers): readonly RowChange[] => [
  ...(timer === null ? [] : [deleteRow(TABLE_NAME.CurrentTimer, timer.id)]),
  ...(endedRest === null ? [] : [deleteRow(TABLE_NAME.EndedRest, endedRest.id)]),
];

/** The timer that runs is over. */
export const currentTimerRemoved = (model: ReadModel): readonly RowChange[] =>
  timersRemoved({ timer: model.getCurrentTimer(), endedRest: null });

export const allTimers = (model: ReadModel): StoredTimers => ({
  timer: model.getCurrentTimer(),
  endedRest: model.getEndedRest(),
});

/** Those of the sets, which go with them. */
export const timersOfSets = (
  model: ReadModel,
  sets: readonly { readonly id: string }[],
): StoredTimers => {
  const { timer, endedRest } = allTimers(model);
  const ofSets = <T extends { readonly setId: string }>(row: T | null): T | null =>
    sets.some(({ id }) => id === row?.setId) ? row : null;
  return { timer: ofSets(timer), endedRest: ofSets(endedRest) };
};

type SetBack = Pick<WorkoutSet, 'id' | 'doneAt'>;

/** Whether no set was done since the rest began: the next one still records it. */
const isRestNext = (
  model: ReadModel,
  rest: Pick<EndedRest, 'setId'>,
  back: readonly SetBack[],
): boolean => {
  const beganAt = restBeganAt(rest, (setId) => back.find(({ id }) => id === setId));
  if (beganAt === null) return false;
  const running = model.getRunningWorkout();
  const sets = running === null ? [] : setsOfWorkout(model, running.id);
  return !sets.some(({ doneAt }) => doneAt !== null && doneAt > beganAt);
};

/**
 * Those rows back with their sets, which are among the sets that come `back`, as if nothing had stopped. A newer
 * timer stays instead, no rest runs while «Таймер отдыха» is off, and none comes back once a set was done
 * without it: the next set would record it. `leaving`: the sets that go in the same command; a timer of theirs
 * is none.
 */
export const timersRestored = (
  model: ReadModel,
  { timer, endedRest }: StoredTimers,
  back: readonly SetBack[],
  leaving: readonly { readonly id: string }[] = [],
): readonly RowChange[] => {
  const isFree = (): boolean => {
    const now = model.getCurrentTimer();
    return now === null || leaving.some(({ id }) => id === now.setId);
  };
  const mayRun = (): boolean => {
    if (timer === null || !isFree()) return false;
    return isRestTimer(timer)
      ? model.getSettings()?.restTimerEnabled === true && isRestNext(model, timer, back)
      : back.some((set) => set.id === timer.setId && !isDone(set));
  };
  const isKept =
    endedRest !== null && model.getEndedRest() === null && isRestNext(model, endedRest, back);
  return [
    ...(timer !== null && mayRun() ? [insertRow(TABLE_NAME.CurrentTimer, timer)] : []),
    ...(isKept ? [insertRow(TABLE_NAME.EndedRest, endedRest)] : []),
  ];
};

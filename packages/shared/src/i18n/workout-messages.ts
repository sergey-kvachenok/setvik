import { SET_TIME_MIN_SEC } from '../model/exercise-constants';
import { dayMessage } from './day-messages';
import type { MessageRef } from './format';
import { MESSAGE_KEY } from './keys';
import { DID, NOT_DONE, OF_SETS, WITH_DONE_SETS, WORKOUTS } from './plural';

/** How many of its sets an exercise of a workout has done. */
export type SetsProgress = { readonly done: number; readonly count: number };

/** «сделан 1 из 5 подходов». */
export const setsDoneMessage = ({ done, count }: SetsProgress): MessageRef => ({
  key: MESSAGE_KEY.SetsDone,
  params: { did: { count: done, word: DID }, done, count, sets: { count, word: OF_SETS } },
});

/** Of a workout that is finished: «Сделано 4 из 17 подходов». */
export const finishDoneMessage = ({ done, count }: SetsProgress): MessageRef => ({
  key: MESSAGE_KEY.WorkoutFinishDone,
  params: { done, count, sets: { count, word: OF_SETS } },
});

/** «13 не сделаны»; null: every set is done. */
export const finishLeftMessage = ({ done, count }: SetsProgress): MessageRef | null => {
  const left = count - done;
  if (left === 0) return null;
  return {
    key: MESSAGE_KEY.WorkoutFinishLeft,
    params: { count: left, notDone: { count: left, word: NOT_DONE } },
  };
};

/** A line of the sheet: «Уйдёт из идущей тренировки вместе с 2 сделанными подходами»; without any, no word of them. */
export const leavesWorkoutMessage = (done: number): MessageRef =>
  done === 0
    ? { key: MESSAGE_KEY.ExerciseDeleteWorkout }
    : {
        key: MESSAGE_KEY.ExerciseDeleteWorkoutDone,
        params: { done, sets: { count: done, word: WITH_DONE_SETS } },
      };

/** The reminder of a begun exercise: «Приседания со штангой · сделан 1 из 5 подходов.» */
export const begunMessage = (name: string, progress: SetsProgress): MessageRef => ({
  key: MESSAGE_KEY.WorkoutBegun,
  params: { name, progress: setsDoneMessage(progress) },
});

/** «Прошлый раз, 1 дек: 100×5 · 90×8»: `sets` as the card writes them, the day as of `today`. */
export const lastTimeMessage = (localDay: string, today: string, sets: string): MessageRef => ({
  key: MESSAGE_KEY.WorkoutLastTime,
  params: { day: dayMessage(localDay, today), sets },
});

/** The rest that runs, by the exercise of the set before it: «Отдых · Приседания со штангой». */
export const restMessage = (name: string): MessageRef => ({
  key: MESSAGE_KEY.WorkoutRestOf,
  params: { rest: { key: MESSAGE_KEY.Rest }, name },
});

/** Why a set of another exercise cannot be done now, and what the button of the rest is called. */
export const lockedMessage = (restingName: string): MessageRef => ({
  key: MESSAGE_KEY.WorkoutLocked,
  params: { rest: restMessage(restingName), start: { key: MESSAGE_KEY.WorkoutStartSet } },
});

/** The same while a set of another exercise runs: «Идёт подход · Планка. Чтобы делать это упражнение, …» */
export const lockedBySetMessage = (runningName: string): MessageRef => ({
  key: MESSAGE_KEY.WorkoutLockedBySet,
  params: { name: runningName },
});

/** Why another set of the same exercise cannot be done now, by the number of the one that runs. */
export const setLockedMessage = (runningNumber: number): MessageRef => ({
  key: MESSAGE_KEY.WorkoutSetLocked,
  params: { number: runningNumber },
});

/** «Подход 2 из 3», of the set that runs. */
export const runningSetMessage = (number: number, count: number): MessageRef => ({
  key: MESSAGE_KEY.SetNumberOf,
  params: { number, count },
});

/** «Меньше 5 секунд — подход не записан». */
export const setTooShortMessage = (): MessageRef => ({
  key: MESSAGE_KEY.ToastSetTooShort,
  params: { sec: SET_TIME_MIN_SEC },
});

/** «История и прогресс · 3 тренировки» (requirements 4.7); without a number when there is none, or it is not known. */
export const exerciseHistoryMessage = (workouts: number | null): MessageRef => {
  const history = { key: MESSAGE_KEY.ExerciseHistory };
  if (workouts === null || workouts === 0) return history;
  return {
    key: MESSAGE_KEY.ExerciseHistoryCount,
    params: { history, count: workouts, workouts: { count: workouts, word: WORKOUTS } },
  };
};

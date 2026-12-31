import type { WeightUnit } from '../model/constants';
import {
  MEASURE,
  type MeasureName,
  NUMBERS_FROM,
  type NumbersFrom,
  SET_TIME_MIN_SEC,
} from '../model/exercise-constants';
import { SETS_SAID, type SetsSaid } from '../workout/forgotten';
import { daysBetween } from '../workout/local-day';
import type { SetPlace } from '../workout/set-kinds';
import { dayMessage } from './day-messages';
import type { MessageRef } from './format';
import { MESSAGE_KEY, type MessageKey } from './keys';
import {
  DID,
  KEPT_DONE_SETS,
  NOT_DONE,
  OF_SETS,
  ROUNDS,
  STAYS,
  WITH_DONE_SETS,
  WORKOUTS,
} from './plural';
import { weightMessage } from './unit-names';

/** What a time in the history is called where the numbers may be taken from it. */
const NUMBERS_FROM_TEXT: Readonly<Record<NumbersFrom, MessageKey>> = {
  [NUMBERS_FROM.Last]: MESSAGE_KEY.WorkoutNumbersLast,
  [NUMBERS_FROM.Best]: MESSAGE_KEY.WorkoutNumbersBest,
};

/** What a measure is called. */
const BEST_BY: Readonly<Record<MeasureName, MessageKey>> = {
  [MEASURE.EstimatedMaximum]: MESSAGE_KEY.BestByMaximum,
  [MEASURE.SetReps]: MESSAGE_KEY.BestByReps,
  [MEASURE.LongestSet]: MESSAGE_KEY.BestByTime,
  [MEASURE.Distance]: MESSAGE_KEY.BestByDistance,
};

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

/** «Подход, который ещё идёт, запишется как 20:00»; `time` is written already. */
export const finishRunningMessage = (time: string): MessageRef => ({
  key: MESSAGE_KEY.WorkoutFinishRunning,
  params: { time },
});

/** A line of the sheet: «Уйдёт из идущей тренировки вместе с 2 сделанными подходами»; without any, no word of them. */
export const leavesWorkoutMessage = (done: number): MessageRef =>
  done === 0
    ? { key: MESSAGE_KEY.ExerciseDeleteWorkout }
    : {
        key: MESSAGE_KEY.ExerciseDeleteWorkoutDone,
        params: { done, sets: { count: done, word: WITH_DONE_SETS } },
      };

/**
 * «Убрано: Жим ногами · 2 сделанных подхода сохранятся в истории»; with only a warm-up done, that it stays there;
 * without a done set, no word of them.
 */
export const removedMessage = (name: string, done: number, isWarmUpDone: boolean): MessageRef => {
  const removed = { key: MESSAGE_KEY.ToastWorkoutRemoved, params: { name } };
  if (done === 0) {
    return isWarmUpDone
      ? { key: MESSAGE_KEY.ToastWorkoutRemovedWarmUp, params: { removed } }
      : removed;
  }
  return {
    key: MESSAGE_KEY.ToastWorkoutRemovedDone,
    params: { removed, done, kept: { count: done, word: KEPT_DONE_SETS } },
  };
};

/** «Заменено: Жим ногами → Выпады с гантелями». */
export const replacedMessage = (name: string, by: string): MessageRef => ({
  key: MESSAGE_KEY.ToastWorkoutReplaced,
  params: { name, by },
});

/** «Жим ногами + Подъём на носки стоя», the exercises of a superset in their order. */
export const supersetNames = (names: readonly string[]): string => names.join(' + ');

/** «Приседания со штангой: +2,5 кг», of the sets that got the step. */
export const weightRaisedMessage = (name: string, step: number, unit: WeightUnit): MessageRef => ({
  key: MESSAGE_KEY.ToastWeightRaised,
  params: { name, step: weightMessage(step, unit) },
});

/** «Суперсет: Жим ногами + Подъём на носки стоя», by the names of its exercises in their order. */
export const supersetMessage = (names: readonly string[]): MessageRef => ({
  key: MESSAGE_KEY.ToastSuperset,
  params: { names: supersetNames(names) },
});

/** «3 круга»: how many rounds a superset of a program has. */
export const roundsMessage = (rounds: number): MessageRef => ({
  key: MESSAGE_KEY.SupersetRounds,
  params: { count: rounds, rounds: { count: rounds, word: ROUNDS } },
});

/** «остался 1 круг», «осталось 3 круга»; null: every set of the superset is done. */
export const roundsLeftMessage = (rounds: number): MessageRef | null =>
  rounds === 0
    ? null
    : {
        key: MESSAGE_KEY.SupersetRoundsLeft,
        params: {
          stays: { count: rounds, word: STAYS },
          count: rounds,
          rounds: { count: rounds, word: ROUNDS },
        },
      };

/**
 * What an exercise of a superset is marked with, by its place there: a letter of MESSAGE_KEY.SupersetLetters
 * in the language of the app. After the last of them its number, so that no two are marked alike.
 */
export const supersetLetter = (letters: string, place: number): string =>
  Array.from(letters)[place] ?? String(place + 1);

/** «Подходы пойдут по очереди: А1, Б1, А2, Б2…». */
export const supersetHintMessage = (letters: string): MessageRef => ({
  key: MESSAGE_KEY.SupersetHint,
  params: { first: supersetLetter(letters, 0), second: supersetLetter(letters, 1) },
});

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

/** «Как в прошлый раз»; null: of no time in the history, «Как в программе». */
export const numbersFromMessage = (from: NumbersFrom | null): MessageRef => ({
  key: from === null ? MESSAGE_KEY.WorkoutNumbersProgram : NUMBERS_FROM_TEXT[from],
});

/** «Как в прошлый раз, 1 дек», the day as of `today`. */
export const numbersOfDayMessage = (
  from: NumbersFrom,
  localDay: string,
  today: string,
): MessageRef => ({
  key: MESSAGE_KEY.WorkoutNumbersOfDay,
  params: { source: numbersFromMessage(from), day: dayMessage(localDay, today) },
});

/** «Лучший раз — тренировка с лучшим подходом (расчётный максимум).», by the main measure of the exercise. */
export const bestTimeMessage = (measure: MeasureName): MessageRef => ({
  key: MESSAGE_KEY.WorkoutNumbersBestHint,
  params: { measure: { key: BEST_BY[measure] } },
});

/** The rest that runs, by the exercise of the set before it: «Отдых · Приседания со штангой». */
export const restMessage = (name: string): MessageRef => ({
  key: MESSAGE_KEY.WorkoutRestOf,
  params: { rest: { key: MESSAGE_KEY.Rest }, name },
});

/** What the rest that runs is called, on its bar and where an exercise waits for it: of a superset it is the one after a round. */
export const runningRestMessage = (name: string, isAfterRound: boolean): MessageRef =>
  isAfterRound ? { key: MESSAGE_KEY.WorkoutRestAfterRound } : restMessage(name);

/** Why a set of another exercise cannot be done now: «Отдых · Планка.», of a superset «Отдых после круга.» */
export const lockedMessage = (restingName: string, isAfterRound: boolean): MessageRef => ({
  key: MESSAGE_KEY.WorkoutLocked,
  params: { rest: runningRestMessage(restingName, isAfterRound) },
});

/** Why something waits: «Идёт отдых · Планка», of a superset «Идёт отдых после круга», «Идёт подход · Планка». */
export const restRunsMessage = (name: string, isAfterRound: boolean): MessageRef =>
  isAfterRound
    ? { key: MESSAGE_KEY.WorkoutRestAfterRoundRuns }
    : { key: MESSAGE_KEY.WorkoutRestRunsOf, params: { name } };
export const setRunsMessage = (name: string): MessageRef => ({
  key: MESSAGE_KEY.WorkoutSetRunsOf,
  params: { name },
});

/** The same while a set of another exercise runs: «Идёт подход · Планка. Чтобы делать это упражнение, …» */
export const lockedBySetMessage = (runningName: string): MessageRef => ({
  key: MESSAGE_KEY.WorkoutLockedBySet,
  params: { runs: setRunsMessage(runningName) },
});

/** Why another set of the same exercise cannot be done now, by the number of the one that runs. */
export const setLockedMessage = (runningNumber: number): MessageRef => ({
  key: MESSAGE_KEY.WorkoutSetLocked,
  params: { number: runningNumber },
});

type SetNumber = Pick<SetPlace, 'isWarmUp' | 'number'>;

/** What a set is called by its place: «Подход 2», «Разминка 1»; for a screen reader also that it is done. */
export const setTitleMessage = ({ isWarmUp, number }: SetNumber, isDone = false): MessageRef => {
  const [title, titleOfDone] = isWarmUp
    ? [MESSAGE_KEY.WarmUpNumber, MESSAGE_KEY.WarmUpNumberDone]
    : [MESSAGE_KEY.SetNumber, MESSAGE_KEY.SetNumberDone];
  return { key: isDone ? titleOfDone : title, params: { number } };
};

/** The same with how many there are, in a superset and of the set that runs: «Подход 2 из 3», «Разминка 1 из 2». */
export const setOfCountMessage = ({ isWarmUp, number, count }: SetPlace): MessageRef => ({
  key: isWarmUp ? MESSAGE_KEY.WarmUpNumberOf : MESSAGE_KEY.SetNumberOf,
  params: { number, count },
});

/** «Подход 2 сохранён», «Разминка 1 сохранена». */
export const setSavedMessage = ({ isWarmUp, number }: SetNumber): MessageRef => ({
  key: isWarmUp ? MESSAGE_KEY.ToastWarmUpSaved : MESSAGE_KEY.ToastSetSaved,
  params: { number },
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

/** A stored time where the phone is: `time` written already (formatTimeOfDay), its day, and the day it is now. */
export type WallTime = { readonly time: string; readonly day: string; readonly today: string };

/** Since when a workout is paused: «с 19:42», «со вчера, 19:42», «с 23 дек, 19:42» (requirements 5.8). */
export const pausedSinceMessage = ({ time, day, today }: WallTime): MessageRef => {
  const days = daysBetween(day, today);
  if (days === 0) return { key: MESSAGE_KEY.WorkoutPausedSince, params: { time } };
  return days === 1
    ? { key: MESSAGE_KEY.WorkoutPausedSinceYesterday, params: { time } }
    : {
        key: MESSAGE_KEY.WorkoutPausedSinceDay,
        params: { day: dayMessage(day, today), time },
      };
};

const SETS_TEXT: Readonly<Record<SetsSaid['kind'], MessageKey>> = {
  [SETS_SAID.Runs]: MESSAGE_KEY.WorkoutSetRunsSince,
  [SETS_SAID.Done]: MESSAGE_KEY.WorkoutLastSetAt,
  [SETS_SAID.None]: MESSAGE_KEY.WorkoutNoSetsYet,
};

/**
 * What stands under «Тренировка ещё идёт?» (requirements 5.8): «Последний подход — 19:42». `timeOf` writes a stored
 * time as the clock of the phone shows it.
 */
export const setsSaidMessage = (sets: SetsSaid, timeOf: (at: string) => string): MessageRef => {
  const key = SETS_TEXT[sets.kind];
  return sets.kind === SETS_SAID.None ? { key } : { key, params: { time: timeOf(sets.at) } };
};

/** The question of a forgotten workout, by its name in a program (requirements 5.8); null: it is from none. */
export const stillOnMessage = (name: string | null): MessageRef =>
  name === null
    ? { key: MESSAGE_KEY.WorkoutStillOn }
    : { key: MESSAGE_KEY.WorkoutNamedStillOn, params: { name } };

/** What takes its place, the same way: since when the workout is paused. Told ahead, so it names no day. */
export const isPausedMessage = (name: string | null, time: string): MessageRef => {
  const since = { key: MESSAGE_KEY.WorkoutPausedSince, params: { time } };
  return name === null
    ? { key: MESSAGE_KEY.WorkoutIsPaused, params: { since } }
    : { key: MESSAGE_KEY.WorkoutNamedIsPaused, params: { name, since } };
};

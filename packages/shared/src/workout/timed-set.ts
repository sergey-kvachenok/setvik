import {
  SET_TIME_MAX_SEC,
  SET_TIME_MIN_SEC,
  SET_TIMER_MODE,
  type SetTimerMode,
} from '../model/exercise-constants';
import { movedBy, secondsBetween } from './stored-times';

// How a set that is timed ends (requirements 5.4): by its timer, by «Стоп», or by the switch to «По таймеру»
// once the planned time is over. What is recorded comes from two times and is never counted by a tick.

/** A set whose timer was started. */
export type TimedRun = {
  /** When its time begins: the preparation is over then. */
  readonly startsAt: string;
  readonly plannedSec: number;
  /** As it is now: what happens at 0 is decided at 0, not at the start. */
  readonly timerMode: SetTimerMode;
};

export type TimeRecorded = {
  readonly timeSec: number;
  readonly doneAt: string;
};

/** Why a set that was stopped stays not done. */
export const NOT_RECORDED = {
  /** Its time has not begun: the preparation runs, or the clock was set back. */
  NotBegun: 'not_begun',
  /** Under SET_TIME_MIN_SEC: «Старт» was tapped by mistake. */
  TooShort: 'too_short',
  /** Over SET_TIME_MAX_SEC, which no set holds. */
  TooLong: 'too_long',
} as const;
type NotRecorded = (typeof NOT_RECORDED)[keyof typeof NOT_RECORDED];

export type TimedEnd =
  | (TimeRecorded & { readonly isRecorded: true })
  | { readonly isRecorded: false; readonly why: NotRecorded };

const notRecorded = (why: NotRecorded): TimedEnd => ({ isRecorded: false, why });

/** Its real time up to `at`, in whole seconds. */
const measured = (run: TimedRun, at: string): TimedEnd => {
  const sec = secondsBetween(run.startsAt, at);
  if (sec < 0) return notRecorded(NOT_RECORDED.NotBegun);
  if (sec < SET_TIME_MIN_SEC) return notRecorded(NOT_RECORDED.TooShort);
  const timeSec = Math.round(sec);
  return timeSec > SET_TIME_MAX_SEC
    ? notRecorded(NOT_RECORDED.TooLong)
    : { isRecorded: true, timeSec, doneAt: at };
};

/** Whether its planned time is over at `at`. */
const isPlanOver = (run: TimedRun, at: string): boolean =>
  secondsBetween(run.startsAt, at) >= run.plannedSec;

/**
 * What the timer recorded by itself, seen at `at`: in «По таймеру» the planned time, done at 0 however late
 * that is seen. Null: the set runs on.
 */
export const endedByTimer = (run: TimedRun, at: string): TimeRecorded | null =>
  run.timerMode === SET_TIMER_MODE.Planned && isPlanOver(run, at)
    ? { timeSec: run.plannedSec, doneAt: movedBy(run.startsAt, run.plannedSec) }
    : null;

/** «Стоп» at `at`: the real time, unless the timer had ended the set before the tap. */
export const endedByStop = (run: TimedRun, at: string): TimedEnd => {
  const byTimer = endedByTimer(run, at);
  return byTimer === null ? measured(run, at) : { isRecorded: true, ...byTimer };
};

/** The switch to `timerMode` at `at`: «По таймеру» past the plan ends the set with its real time; null: it runs on. */
export const endedBySwitch = (
  run: TimedRun,
  timerMode: SetTimerMode,
  at: string,
): TimedEnd | null =>
  timerMode === SET_TIMER_MODE.Planned && isPlanOver(run, at) ? endedByStop(run, at) : null;

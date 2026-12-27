import {
  SET_TIME_MAX_SEC,
  SET_TIME_MIN_SEC,
  SET_TIMER_MODE,
  type SetTimerMode,
} from '../model/exercise-constants';
import { SET_PREPARATION_SEC } from '../model/constants';
import { type CurrentTimer, isSetTimer, type SetTimer } from '../model/current-timer';
import { ONLY_ROW } from '../model/row-fields';
import type { WorkoutExercise, WorkoutSet } from '../model/workout';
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

/** Whether a set can be started: only one with a planned time. */
export const canBeStarted = ({ timeSec }: Pick<WorkoutSet, 'timeSec'>): boolean => timeSec !== null;

/** The timer of a set whose time begins at `startsAt`. */
export const setBegun = (setId: string, startsAt: string, goesOn: boolean): SetTimer => ({
  id: ONLY_ROW.Phone,
  setId,
  restEndsAt: null,
  setStartsAt: startsAt,
  goesOn,
});

/** The timer of a set whose «Старт» was tapped at `startedAt`; `goesOn`: it begins a chain (mayGoOn). */
export const setStarted = (setId: string, startedAt: string, goesOn: boolean): SetTimer =>
  setBegun(setId, movedBy(startedAt, SET_PREPARATION_SEC), goesOn);

/** How the set of the card is timed; null: the timer is not of that set. */
export const timedRunOf = (
  timer: CurrentTimer | null,
  { id, timeSec }: Pick<WorkoutSet, 'id' | 'timeSec'>,
  { timerMode }: Pick<WorkoutExercise, 'timerMode'>,
): TimedRun | null =>
  isSetTimer(timer) && timer.setId === id && timeSec !== null
    ? { startsAt: timer.setStartsAt, plannedSec: timeSec, timerMode }
    : null;

type OfTimer = Pick<WorkoutSet, 'id' | 'timeSec'>;
/** What of a card says how the timer times a set of it. */
export type CardOfTimer<S extends OfTimer = OfTimer> = {
  readonly card: Pick<WorkoutExercise, 'timerMode'>;
  readonly sets: readonly S[];
};

/** The set of a card that the timer is of, and how it is timed; null: the timer is of a rest, or of no set of it. */
export const timedSetOf = <S extends OfTimer>(
  timer: CurrentTimer | null,
  { card, sets }: CardOfTimer<S>,
): { readonly set: S; readonly run: TimedRun } | null => {
  const set = sets.find(({ id }) => id === timer?.setId);
  const run = set && timedRunOf(timer, set, card);
  return set && run ? { set, run } : null;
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

/** Whether the time of the set has begun at `at`; before that is the preparation. */
export const hasBegun = ({ startsAt }: Pick<TimedRun, 'startsAt'>, at: string): boolean =>
  secondsBetween(startsAt, at) >= 0;

/** Its real time up to `at`, in whole seconds. */
const measured = (run: TimedRun, at: string): TimedEnd => {
  if (!hasBegun(run, at)) return notRecorded(NOT_RECORDED.NotBegun);
  const sec = secondsBetween(run.startsAt, at);
  if (sec < SET_TIME_MIN_SEC) return notRecorded(NOT_RECORDED.TooShort);
  const timeSec = Math.round(sec);
  return timeSec > SET_TIME_MAX_SEC
    ? notRecorded(NOT_RECORDED.TooLong)
    : { isRecorded: true, timeSec, doneAt: at };
};

type Planned = Pick<TimedRun, 'startsAt' | 'plannedSec'>;

/** When its planned time is over: the 0 of its timer, in either mode. */
export const plannedEndOf = ({ startsAt, plannedSec }: Planned): string =>
  movedBy(startsAt, plannedSec);

/** Whether its planned time is over at `at`. */
export const isPlanOver = (run: Planned, at: string): boolean =>
  secondsBetween(plannedEndOf(run), at) >= 0;

/** When the timer ends the set by itself; null: it runs until «Стоп». */
export const endsByTimerAt = (run: TimedRun): string | null =>
  run.timerMode === SET_TIMER_MODE.Planned ? plannedEndOf(run) : null;

/**
 * A set recorded as planned, done when its plan was over: by the timer in «По таймеру», and in a workout that was
 * left while the set ran (requirements 5.8).
 */
export const doneAsPlanned = (run: Planned): TimeRecorded => ({
  timeSec: run.plannedSec,
  doneAt: plannedEndOf(run),
});

/**
 * What the timer recorded by itself, seen at `at`: in «По таймеру» the planned time, done at 0 however late
 * that is seen. Null: the set runs on.
 */
export const endedByTimer = (run: TimedRun, at: string): TimeRecorded | null =>
  endsByTimerAt(run) !== null && isPlanOver(run, at) ? doneAsPlanned(run) : null;

/** «Стоп» at `at`: the real time, unless the timer had ended the set before the tap. */
export const endedByStop = (run: TimedRun, at: string): TimedEnd => {
  const byTimer = endedByTimer(run, at);
  return byTimer === null ? measured(run, at) : { isRecorded: true, ...byTimer };
};

/**
 * The switch to `timerMode` at `at`: «По таймеру» past the plan ends the set with its real time. One that was in
 * «По таймеру» before had ended at 0. Null: it runs on.
 */
export const endedBySwitch = (
  run: TimedRun,
  timerMode: SetTimerMode,
  at: string,
): TimedEnd | null =>
  isPlanOver(run, at) && [run.timerMode, timerMode].includes(SET_TIMER_MODE.Planned)
    ? endedByStop(run, at)
    : null;

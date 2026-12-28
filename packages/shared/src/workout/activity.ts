import { type CurrentTimer, isRestTimer, type RestTimer } from '../model/current-timer';
import type { RunningWorkout } from '../model/workout';
import { laterOf, movedBy } from './stored-times';
import {
  type CardOfTimer,
  doneAsPlanned,
  endsByTimerAt,
  plannedEndOf,
  type TimedRun,
  timedSetOf,
  type TimeRecorded,
} from './timed-set';
import { type RestRules, stepOfChain, type TimedCard } from './timer-chain';

// A forgotten workout (requirements 5.8): after how long without an action it is asked about and when it is
// paused. Nothing of it is stored but the last action, and nothing has to run meanwhile: whoever asks gets the
// answer from the rows and the time.

/** How long nothing is done before the user is asked whether the workout goes on. */
export const ASKED_AFTER_SEC = 30 * 60;
/** How long the question waits for an answer; then the workout is paused. */
export const PAUSED_AFTER_QUESTION_SEC = 5 * 60;

export const ACTIVITY = {
  Active: 'active',
  /** It still runs, and the question stands. */
  Asked: 'asked',
  /** Its time stands until «Продолжить». */
  Paused: 'paused',
} as const;

export type Activity = {
  readonly state: (typeof ACTIVITY)[keyof typeof ACTIVITY];
  /** Where the time of a paused workout stands: since then it is paused, and there it ends. */
  readonly standsAt: string;
  /** When the question comes and when the pause does, passed or not; null: what runs ends by itself first. */
  readonly asksAt: string | null;
  readonly pausesAt: string | null;
};

/** What runs in a workout: its rest, or a set as it is timed. */
export type WhatRuns = RestTimer | TimedRun | null;

const isRest = (runs: RestTimer | TimedRun): runs is RestTimer => 'restEndsAt' in runs;

/** What the timer is of; `of`: the card of its set, with that set at least. */
export const whatRunsOf = (timer: CurrentTimer | null, of: CardOfTimer | undefined): WhatRuns => {
  if (timer === null || isRestTimer(timer)) return timer;
  return of === undefined ? null : (timedSetOf(timer, of)?.run ?? null);
};

/** The set that runs until «Стоп», whatever its plan; null: none does. */
export const untilStoppedOf = (runs: WhatRuns): TimedRun | null =>
  runs === null || isRest(runs) || endsByTimerAt(runs) !== null ? null : runs;

/**
 * What the set that runs is recorded as when a paused workout is finished (requirements 5.8), the user having left
 * it: its planned time. Null: no set is to be recorded.
 */
export const recordedIfLeft = (runs: WhatRuns): TimeRecorded | null => {
  const run = untilStoppedOf(runs);
  return run && doneAsPlanned(run);
};

type LastAction = Pick<RunningWorkout, 'lastActionAt'>;

/**
 * Where the time would stand, and since when nothing is done. A rest is no more than a wait, to its end by the
 * plan; a set in «До остановки» is part of the workout, to the end of its planned time. Null: something is still
 * to come by itself, or its 0 has passed and is about to be written (the app was closed), and until then the rows
 * do not say how long ago the last action was.
 */
const idleOf = (
  lastActionAt: string,
  runs: WhatRuns,
): { readonly standsAt: string; readonly since: string } | null => {
  if (runs === null) return { standsAt: lastActionAt, since: lastActionAt };
  if (isRest(runs)) {
    const since = laterOf(lastActionAt, runs.restEndsAt);
    return runs.goesOn ? null : { standsAt: lastActionAt, since };
  }
  if (untilStoppedOf(runs) === null) return null;
  const since = laterOf(lastActionAt, plannedEndOf(runs));
  return { standsAt: since, since };
};

/**
 * What the running workout is at `at`, with what runs in it. Asked with nothing running it is never paused later
 * than with it.
 */
export const activityOf = ({ lastActionAt }: LastAction, runs: WhatRuns, at: string): Activity => {
  const idle = idleOf(lastActionAt, runs);
  if (idle === null) {
    return { state: ACTIVITY.Active, standsAt: lastActionAt, asksAt: null, pausesAt: null };
  }
  const asksAt = movedBy(idle.since, ASKED_AFTER_SEC);
  const pausesAt = movedBy(asksAt, PAUSED_AFTER_QUESTION_SEC);
  const state = at >= pausesAt ? ACTIVITY.Paused : at >= asksAt ? ACTIVITY.Asked : ACTIVITY.Active;
  return { state, standsAt: idle.standsAt, asksAt, pausesAt };
};

/**
 * What the last action, what runs and the sets of the card will be once all that goes on by itself is over, when
 * nobody does anything: with the first two activityOf says the moments of a workout whose timer goes on by itself.
 */
export const afterChain = (
  lastActionAt: string,
  timer: CurrentTimer | null,
  of: TimedCard,
  rules: RestRules,
): LastAction & { readonly runs: WhatRuns } & Pick<TimedCard, 'sets'> => {
  const next = timer && stepOfChain(timer, of, rules);
  if (next === null) {
    // A rest that leads to nothing is an ordinary one.
    const last = isRestTimer(timer) ? { ...timer, goesOn: false } : timer;
    return { lastActionAt, runs: whatRunsOf(last, of), sets: of.sets };
  }
  return afterChain(laterOf(lastActionAt, next.at), next.timer, { ...of, sets: next.sets }, rules);
};

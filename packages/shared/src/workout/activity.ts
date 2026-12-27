import { type CurrentTimer, isRestTimer } from '../model/current-timer';
import type { RunningWorkout } from '../model/workout';
import { laterOf, movedBy } from './stored-times';
import { nextZeroAt, type RestRules, stepOfChain, type TimedCard } from './timer-chain';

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
  /** Its time stands at the last action until «Продолжить». */
  Paused: 'paused',
} as const;

export type Activity = {
  readonly state: (typeof ACTIVITY)[keyof typeof ACTIVITY];
  /** Since when a paused workout is paused, and where its time stands. */
  readonly lastActionAt: string;
  /** When the question comes and when the pause does, passed or not; null: something runs that has no end yet. */
  readonly asksAt: string | null;
  readonly pausesAt: string | null;
};

type LastAction = Pick<RunningWorkout, 'lastActionAt'>;

/**
 * Since when nothing is done; null: a set runs, in «До остановки» past its plan too, or something is still to
 * come by itself. Of the latter a 0 that has passed is about to be written (the app was closed), and until then
 * the rows do not say how long ago the last action was. An ordinary rest counts to its end by the plan.
 */
const idleSince = (lastActionAt: string, timer: CurrentTimer | null): string | null => {
  if (timer === null) return lastActionAt;
  return isRestTimer(timer) && !timer.goesOn ? laterOf(lastActionAt, timer.restEndsAt) : null;
};

/** What the running workout with its timer is at `at`. Without its timer it is never paused later than with it. */
export const activityOf = (
  { lastActionAt }: LastAction,
  timer: CurrentTimer | null,
  at: string,
): Activity => {
  const since = idleSince(lastActionAt, timer);
  if (since === null) return { state: ACTIVITY.Active, lastActionAt, asksAt: null, pausesAt: null };
  const asksAt = movedBy(since, ASKED_AFTER_SEC);
  const pausesAt = movedBy(asksAt, PAUSED_AFTER_QUESTION_SEC);
  const state = at >= pausesAt ? ACTIVITY.Paused : at >= asksAt ? ACTIVITY.Asked : ACTIVITY.Active;
  return { state, lastActionAt, asksAt, pausesAt };
};

/**
 * What the last action and the timer will be once all that goes on by itself is over, when nobody does anything:
 * with these activityOf says the moments of a workout whose timer goes on by itself.
 */
export const afterChain = (
  lastActionAt: string,
  timer: CurrentTimer | null,
  of: TimedCard,
  rules: RestRules,
): LastAction & { readonly timer: CurrentTimer | null } => {
  const next = timer && stepOfChain(timer, of, rules);
  if (timer === null) return { lastActionAt, timer };
  // A rest that leads to nothing is an ordinary one.
  if (next === null) {
    return { lastActionAt, timer: isRestTimer(timer) ? { ...timer, goesOn: false } : timer };
  }
  const zeroAt = nextZeroAt(timer, of) ?? lastActionAt;
  return afterChain(laterOf(lastActionAt, zeroAt), next.timer, { ...of, sets: next.sets }, rules);
};

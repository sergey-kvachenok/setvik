import { MS_PER_SECOND } from '@tally/shared/model';
import { endedByTimer, hasBegun, isPlanOver, type TimedRun } from '@tally/shared/workout';

import { formatMinutesSeconds } from '@/lib/number-entry/minutes-seconds';

import { secondsLeft, timeLeft } from './time-left';

type RunView = {
  /** «Приготовьтесь»: the time of the set has not begun. */
  readonly isPreparing: boolean;
  /** Past its plan, and it runs on: only in «До остановки» (requirements 5.4). */
  readonly isOver: boolean;
  /** «5»…«1» before the start, then «0:20»: what is left of the plan, or how long the set is past it. */
  readonly time: string;
};

/** What the card of a set that runs shows at `now`, in ms. */
export const runView = (run: TimedRun, now: number): RunView => {
  const at = new Date(now).toISOString();
  const toStart = Date.parse(run.startsAt) - now;
  if (!hasBegun(run, at))
    return { isPreparing: true, isOver: false, time: String(secondsLeft(toStart)) };
  // «По таймеру» ends at 0; until its end is written it stays there.
  const isAtZero = endedByTimer(run, at) !== null;
  return {
    isPreparing: false,
    isOver: isPlanOver(run, at) && !isAtZero,
    time: isAtZero ? formatMinutesSeconds(0) : timeLeft(toStart + run.plannedSec * MS_PER_SECOND),
  };
};

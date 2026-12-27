import { MS_PER_SECOND, SET_TIMER_MODE } from '@tally/shared/model';
import type { TimedRun } from '@tally/shared/workout';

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
export const runView = ({ startsAt, plannedSec, timerMode }: TimedRun, now: number): RunView => {
  const toStart = Date.parse(startsAt) - now;
  if (toStart > 0) return { isPreparing: true, isOver: false, time: String(secondsLeft(toStart)) };
  const left = toStart + plannedSec * MS_PER_SECOND;
  // «По таймеру» ends at 0; until its end is written it stays there.
  const isAtZero = left <= 0 && timerMode === SET_TIMER_MODE.Planned;
  return {
    isPreparing: false,
    isOver: left <= 0 && !isAtZero,
    time: isAtZero ? formatMinutesSeconds(0) : timeLeft(left),
  };
};

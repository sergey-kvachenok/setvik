import { MS_PER_SECOND, type RestTimer } from '@setvik/shared/model';
import { isRestOver } from '@setvik/shared/workout';

import { timeLeft } from './time-left';

type RestView = {
  /** Past its plan; it still runs (requirements 5.3). */
  readonly isOver: boolean;
  /** «1:57»: how long is left, or, once it is over, how long it is past the plan. */
  readonly time: string;
  /** The part of the plan that has passed, 0 to 1. */
  readonly passed: number;
};

type ShownRest = Pick<RestTimer, 'restEndsAt'> & {
  /** The next set begins by itself at its end; until that is written the rest stays at 0. */
  readonly leadsOn: boolean;
};

/** What the bar of a rest shows at `now`, in ms. The rest began at `beganAt`, the time of the set before it. */
export const restView = (
  { restEndsAt, leadsOn }: ShownRest,
  beganAt: string,
  now: number,
): RestView => {
  const end = Date.parse(restEndsAt);
  const left = leadsOn ? Math.max(end - now, 0) : end - now;
  const isOver = !leadsOn && isRestOver({ restEndsAt }, now);
  // «−15 с» may have moved the end to before the start.
  const planned = Math.max(end - Date.parse(beganAt), MS_PER_SECOND);
  return {
    isOver,
    time: timeLeft(left),
    passed: Math.min(Math.max(1 - left / planned, 0), 1),
  };
};

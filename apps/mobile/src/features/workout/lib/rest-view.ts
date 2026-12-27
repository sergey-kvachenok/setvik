import { MS_PER_SECOND, type RestTimer } from '@tally/shared/model';
import { isRestOver } from '@tally/shared/workout';

import { formatMinutesSeconds } from '@/lib/number-entry/minutes-seconds';

type RestView = {
  /** Past its plan; it still runs (requirements 5.3). */
  readonly isOver: boolean;
  /** «1:57»: how long is left, or, once it is over, how long it is past the plan. */
  readonly time: string;
  /** The part of the plan that has passed, 0 to 1. */
  readonly passed: number;
};

/** What the bar of a rest shows at `now`, in ms. The rest began at `beganAt`, the time of the set before it. */
export const restView = (
  rest: Pick<RestTimer, 'restEndsAt'>,
  beganAt: string,
  now: number,
): RestView => {
  const end = Date.parse(rest.restEndsAt);
  const left = end - now;
  const isOver = isRestOver(rest, now);
  // «−15 с» may have moved the end to before the start.
  const planned = Math.max(end - Date.parse(beganAt), MS_PER_SECOND);
  return {
    isOver,
    time: formatMinutesSeconds(
      isOver ? Math.floor(-left / MS_PER_SECOND) : Math.ceil(left / MS_PER_SECOND),
    ),
    passed: Math.min(Math.max(1 - left / planned, 0), 1),
  };
};

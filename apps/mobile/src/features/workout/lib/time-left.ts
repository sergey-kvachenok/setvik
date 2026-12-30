import { MS_PER_SECOND } from '@setvik/shared/model';

import { formatMinutesSeconds } from '@/lib/number-entry/minutes-seconds';

/** The whole seconds shown of a time that runs down: a second is over once all of it is. */
export const secondsLeft = (leftMs: number): number => Math.ceil(leftMs / MS_PER_SECOND);

/** «1:57»: how long is left, or, once it is over, how long it is past the end. */
export const timeLeft = (leftMs: number): string =>
  formatMinutesSeconds(
    leftMs > 0 ? secondsLeft(leftMs) : Math.floor(Math.abs(leftMs) / MS_PER_SECOND),
  );

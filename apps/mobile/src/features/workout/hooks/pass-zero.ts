import { COMMAND_KIND } from '@setvik/shared/commands';
import { isRestTimer } from '@setvik/shared/model';

import { readAppState } from '@/lib/store/use-app-store';
import type { useGesture } from '@/lib/store/use-gesture';

import { selectLeadsOn } from '../lib/read-workout';
import { endRest } from './end-rest';
import { endTimedSet } from './end-timed-set';

/**
 * Writes what follows the 0 of the timer by itself (requirements 5.4), one step of it. A signal that did not
 * come breaks the chain off: the set that ran is still to be done, and so is the one after the rest. An
 * ordinary rest that ends ends the chain too, so nothing done after it leads on.
 */
export const passZero = (gesture: ReturnType<typeof useGesture>, hasSounded: boolean): void => {
  const timer = readAppState(({ currentTimer }) => currentTimer);
  if (timer === null) return;
  const { setId } = timer;
  if (isRestTimer(timer)) {
    if (hasSounded && readAppState(selectLeadsOn)) endRest(gesture, setId);
    else gesture({ kind: COMMAND_KIND.StopTimerChain, payload: { setId } });
    return;
  }
  if (hasSounded) endTimedSet(gesture);
  else gesture({ kind: COMMAND_KIND.DropTimedSet, payload: { id: setId } });
};

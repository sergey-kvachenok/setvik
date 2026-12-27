import { useEffect } from 'react';

import { systemClock } from '@/lib/runtime/system-clock';
import { watchActivity } from '@/lib/runtime/watch-activity';
import { readAppState, useAppStore } from '@/lib/store/use-app-store';
import { useGesture } from '@/lib/store/use-gesture';

import { selectZeroAt } from '../lib/read-workout';
import { endTimedSet } from './end-timed-set';

/**
 * Ends a set in «По таймеру» at 0, whichever screen is open (requirements 5.4). What it records does not depend
 * on when that is seen: an app that was closed ends the set as it is opened. A write that failed is said and
 * is tried again when the app is next in front.
 */
export const useTimedSetZero = (): void => {
  const gesture = useGesture();
  const zeroAt = useAppStore(selectZeroAt);
  useEffect(() => {
    if (zeroAt === null) return undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const wait = () => {
      clearTimeout(timer);
      // The set was stopped, or its mode switched, and this effect is not cleaned up yet: no longer its 0.
      if (readAppState(selectZeroAt) !== zeroAt) return;
      const left = Date.parse(zeroAt) - systemClock().getTime();
      // The clock may have been moved meanwhile: 0 is where it says.
      if (left > 0) timer = setTimeout(wait, left);
      else endTimedSet(gesture);
    };
    wait();
    const stopWatching = watchActivity({ onForeground: wait, onBackground: () => undefined });
    return () => {
      stopWatching();
      clearTimeout(timer);
    };
  }, [gesture, zeroAt]);
};

import { MS_PER_SECOND } from '@tally/shared/model';
import { useEffect, useRef } from 'react';

import { ERROR_KIND } from '@/lib/errors/constants';
import { reportError } from '@/lib/errors/error-sink';
import { systemClock } from '@/lib/runtime/system-clock';
import { isAppActive, watchActivity } from '@/lib/runtime/watch-activity';
import { readAppState, useAppStore } from '@/lib/store/use-app-store';
import { useGesture } from '@/lib/store/use-gesture';
import { timerSignal } from '@/lib/timer-signal/timer-signal-module';

import { selectZeroAt } from '../lib/read-workout';
import { passZero } from './pass-zero';

/** How soon the phone is asked again of a signal that may still come. */
const ASKED_AGAIN_MS = MS_PER_SECOND;

const now = (): number => systemClock().getTime();

/** Whether the signal of a 0 that nobody saw came; null: it may still come. A phone that has none says yes. */
const hasSounded = (zeroAt: number): boolean | null => {
  try {
    return timerSignal === null || timerSignal.hasSounded(zeroAt);
  } catch (error) {
    reportError(ERROR_KIND.Signal, 'the phone did not say what sounded', error);
    return false;
  }
};

/**
 * Writes what comes at a 0, whichever screen is open (requirements 5.4): a set in «По таймеру» ends, and the
 * next one begins after its rest. What it writes does not depend on when that is seen: each write brings the
 * next 0, so an app that was closed goes through all that passed, one step after another. Of a 0 that passed
 * while the app was not in front it asks the phone whether its signal came. A write that failed is said and is
 * tried again when the app is next in front.
 */
export const useTimerZero = (): void => {
  const gesture = useGesture();
  const zeroAt = useAppStore(selectZeroAt);
  /** Since when the app is in front, in ms. */
  const frontSince = useRef(Infinity);
  useEffect(() => {
    const come = () => {
      frontSince.current = now();
    };
    if (isAppActive()) come();
    return watchActivity({ onForeground: come, onBackground: () => undefined });
  }, []);
  useEffect(() => {
    if (zeroAt === null) return undefined;
    const at = Date.parse(zeroAt);
    let timer: ReturnType<typeof setTimeout> | undefined;
    const wait = () => {
      clearTimeout(timer);
      // The set was stopped, or its mode switched, and this effect is not cleaned up yet: no longer its 0.
      if (!isAppActive() || readAppState(selectZeroAt) !== zeroAt) return;
      const left = at - now();
      // The clock may have been moved meanwhile: 0 is where it says.
      if (left > 0) {
        timer = setTimeout(wait, left);
        return;
      }
      const isHeard = at >= frontSince.current || hasSounded(at);
      if (isHeard === null) timer = setTimeout(wait, ASKED_AGAIN_MS);
      else passZero(gesture, isHeard);
    };
    wait();
    const stopWatching = watchActivity({ onForeground: wait, onBackground: () => undefined });
    return () => {
      stopWatching();
      clearTimeout(timer);
    };
  }, [gesture, zeroAt]);
};

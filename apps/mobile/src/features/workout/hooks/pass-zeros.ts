import { systemClock } from '@/lib/runtime/system-clock';
import { readAppState } from '@/lib/store/use-app-store';
import type { Gesture } from '@/lib/store/use-gesture';

import { selectZeroAt } from '../lib/read-workout';
import { hasSounded } from './has-sounded';
import { passZero } from './pass-zero';

/**
 * Writes every 0 that has passed, one step after another, where no screen does it (useTimerZero). It stops at one
 * that is to come, whose signal may still come, or that could not be written.
 */
export const passZeros = (gesture: Gesture): void => {
  const zeroAt = readAppState(selectZeroAt);
  if (zeroAt === null || Date.parse(zeroAt) > systemClock().getTime()) return;
  const isHeard = hasSounded(Date.parse(zeroAt));
  if (isHeard === null) return;
  passZero(gesture, isHeard);
  if (readAppState(selectZeroAt) !== zeroAt) passZeros(gesture);
};

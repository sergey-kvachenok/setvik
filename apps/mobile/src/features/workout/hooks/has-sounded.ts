import { ERROR_KIND } from '@/lib/errors/constants';
import { reportError } from '@/lib/errors/error-sink';
import { timerSignal } from '@/lib/timer-signal/timer-signal-module';

/** Whether the signal of a 0 that nobody saw came; null: it may still come. A phone that has none says yes. */
export const hasSounded = (zeroAt: number): boolean | null => {
  try {
    return timerSignal === null || timerSignal.hasSounded(zeroAt);
  } catch (error) {
    reportError(ERROR_KIND.Signal, 'the phone did not say what sounded', error);
    return false;
  }
};

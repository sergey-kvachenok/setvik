import { readAppState } from '@/lib/store/use-app-store';
import { timerSignal } from '@/lib/timer-signal/timer-signal-module';

import { readTimerPlan } from '../lib/read-workout';

/** When no timer runs, tells the phone's own code so: no signal comes any more, and the line goes. */
export const stopWithoutTimer = (): void => {
  if (readAppState(readTimerPlan) === null) timerSignal?.stop();
};

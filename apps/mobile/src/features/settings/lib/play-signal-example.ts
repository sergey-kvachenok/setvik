import type { UserSettings } from '@setvik/shared/model';

import { ERROR_KIND } from '@/lib/errors/constants';
import { reportError } from '@/lib/errors/error-sink';
import { isBySound } from '@/lib/timer-signal/timer-signal';
import { timerSignal } from '@/lib/timer-signal/timer-signal-module';

/**
 * Plays the chosen signal once (requirements 8 «Сигнал таймера»). A phone that cannot play it keeps the
 * choice; it is reported.
 */
export const playSignalExample = (signal: UserSettings['timerSignal']): void => {
  try {
    timerSignal?.playExample(isBySound(signal));
  } catch (error) {
    reportError(ERROR_KIND.Signal, 'the example did not play', error);
  }
};

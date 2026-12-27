import { requireNativeModule } from 'expo';

import type { TimerSignal } from './timer-signal';

/** Every Android build has it: one without it does not start. */
export const timerSignal: TimerSignal | null = requireNativeModule<TimerSignal>('TimerSignal');

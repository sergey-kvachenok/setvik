import type { TimerSignal } from './timer-signal';

/** Android alone has it (timer-signal-module.android.ts): iOS and the web preview signal nothing. */
export const timerSignal: TimerSignal | null = null;

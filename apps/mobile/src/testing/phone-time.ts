import { TEST_NOW } from '@setvik/shared/testing';
import { vi } from 'vitest';

/**
 * Tests only: the phone's clock at TEST_NOW, where that of the harness begins too, and its timers waiting to be
 * advanced. A screen tells a paused workout by this clock (requirements 5.8). `vi.useRealTimers` ends both.
 */
export const stopPhoneTime = (): void => {
  vi.useFakeTimers({
    now: Date.parse(TEST_NOW),
    toFake: ['Date', 'setTimeout', 'clearTimeout'],
  });
};

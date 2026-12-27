import { makeCatalog, SQUAT } from '@tally/shared/testing';
import type { ErrorEvent } from '@sentry/react-native';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { startErrorReporting } from '@/lib/errors/error-reporting';
import { attachRemoteSink } from '@/lib/errors/error-sink';
import type { SignalFailure, TimerSignal } from '@/lib/timer-signal/timer-signal';
import { type AppHarness, startAppHarness } from '@/testing/app-harness';
import { mount, type Mounted } from '@/testing/render-harness';

import { TimerSignals } from './timer-signals';

// What reaches Sentry of a failure in the phone's own code, over the real sink and its filter
// (decisions/local-data.md, "Errors").

const phone = vi.hoisted(() => ({
  stop: vi.fn(),
  addListener: vi.fn<TimerSignal['addListener']>(() => ({ remove: () => undefined })),
}));
const sentry = vi.hoisted(() => ({ init: vi.fn(), captureException: vi.fn() }));
vi.mock('@/lib/timer-signal/timer-signal-module', () => ({ timerSignal: phone }));
vi.mock('@sentry/react-native', () => sentry);
vi.mock('expo-updates', () => ({ runtimeVersion: null }));
vi.mock('expo-constants', () => ({ default: {} }));
vi.mock('@/lib/store/new-uuid', () => import('@/testing/counted-ids'));
vi.mock('expo-linking', () => ({ createURL: (path: string) => path }));

let app: AppHarness;
let m: Mounted;

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  startErrorReporting({ kind: 'on', dsn: 'https://key@example.com/1' });
  app = startAppHarness(makeCatalog(1, SQUAT));
  m = mount(<TimerSignals />);
});
afterEach(() => {
  m.unmount();
  app.stop();
  attachRemoteSink(null);
  vi.restoreAllMocks();
});

/** The events that leave the phone, as the filter leaves them. */
const events = (): (ErrorEvent | null)[] => {
  const { beforeSend } = sentry.init.mock.calls[0]?.[0] as {
    readonly beforeSend: (event: ErrorEvent, hint: object) => ErrorEvent | null;
  };
  return sentry.captureException.mock.calls.map(([error, { tags }]) => {
    const { name, message } = error as Error;
    const values = [{ type: name, value: message }];
    return beforeSend(
      { type: undefined, tags: tags as Record<string, string>, exception: { values } },
      {},
    );
  });
};

it('two failures are two events that say what failed, one that repeats is sent once', () => {
  const failed = (failure: SignalFailure) => phone.addListener.mock.calls[0]?.[1](failure);
  const line = { operation: 'the rest is not held in the foreground', cause: 'Жим лёжа' };
  const signal = { operation: 'a signal did not play', cause: 'Жим лёжа' };
  for (const failure of [line, signal, line, signal]) failed(failure);
  expect(events()).toMatchObject([
    { tags: { kind: 'signal', operation: 'the rest is not held in the foreground' } },
    { tags: { kind: 'signal', operation: 'a signal did not play' } },
  ]);
  expect(JSON.stringify(events())).not.toContain('Жим');
});

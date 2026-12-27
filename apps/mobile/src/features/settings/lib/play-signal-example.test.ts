import { beforeEach, expect, it, vi } from 'vitest';

import { playSignalExample } from './play-signal-example';

const phone = vi.hoisted(() => ({ playExample: vi.fn(), reportError: vi.fn() }));
vi.mock('@/lib/timer-signal/timer-signal-module', () => ({ timerSignal: phone }));
vi.mock('@/lib/errors/error-sink', () => ({ reportError: phone.reportError }));

beforeEach(() => {
  vi.clearAllMocks();
});

it('plays the chosen signal: the sound stands in the place of the vibration', () => {
  playSignalExample('sound');
  playSignalExample('vibration');
  expect(phone.playExample.mock.calls).toEqual([[true], [false]]);
  expect(phone.reportError).not.toHaveBeenCalled();
});

it('reports a phone that cannot play it, and the choice goes on', () => {
  phone.playExample.mockImplementationOnce(() => {
    throw new Error('no player');
  });
  playSignalExample('sound');
  expect(phone.reportError.mock.calls).toEqual([
    ['signal', 'the example did not play', new Error('no player')],
  ]);
});

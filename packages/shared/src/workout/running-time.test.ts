import { expect, it } from 'vitest';

import { durationMinutesOf } from './running-time';

const workout = { startedAt: '2026-01-05T10:00:00.000Z', pausedSec: 0 };

it.each([
  ['51 minutes', '2026-01-05T10:51:00.000Z', 0, 51],
  ['a second less than half a minute over', '2026-01-05T10:51:29.000Z', 0, 51],
  ['half a minute over', '2026-01-05T10:51:30.000Z', 0, 52],
  ['its pauses are not in it', '2026-01-05T11:30:00.000Z', 1_800, 60],
  ['over midnight', '2026-01-06T00:10:00.000Z', 0, 850],
  ['a few seconds are a minute', '2026-01-05T10:00:05.000Z', 0, 1],
  ['ended by a clock that was set back', null, 0, null],
])('the minutes of a workout: %s', (_name, finishedAt, pausedSec, expected) => {
  expect(durationMinutesOf({ ...workout, finishedAt, pausedSec })).toBe(expected);
});

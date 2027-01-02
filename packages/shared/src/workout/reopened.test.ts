import { expect, it } from 'vitest';

import { canRunAgain } from './reopened';

// When «Продолжить тренировку» is there (requirements 7.1).

const WORKOUT = { id: 'a', finishedAt: '2026-01-05T21:30:00.000Z' };
const NOW = { last: { id: 'a' }, isAnyRunning: false, today: '2026-01-05', zone: () => 0 };
/** The clock on the wall is three hours ahead: it ended at 00:30 of the next day, however late it began. */
const AHEAD = { zone: () => 180 };

it.each([
  ['the last one, which ended today', {}, {}, true],
  ['a later one is there', {}, { last: { id: 'b' } }, false],
  ['the history is empty', {}, { last: null }, false],
  ['its end is not known', { finishedAt: null }, {}, false],
  ['a workout runs', {}, { isAnyRunning: true }, false],
  ['it ended yesterday', {}, { today: '2026-01-06' }, false],
  ['it ended after midnight where the phone is', {}, { ...AHEAD, today: '2026-01-06' }, true],
  ['the same, asked as of the day it began', {}, AHEAD, false],
])('%s', (_name, workout, now, expected) => {
  expect(canRunAgain({ ...WORKOUT, ...workout }, { ...NOW, ...now })).toBe(expected);
});

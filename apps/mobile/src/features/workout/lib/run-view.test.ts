import { SET_TIMER_MODE } from '@setvik/shared/model';
import { TEST_NOW, testIsoAt } from '@setvik/shared/testing';
import { expect, it } from 'vitest';

import { runView } from './run-view';

const { Planned, UntilStopped } = SET_TIMER_MODE;
/** The card of a set of 0:20 that begins at 0 s. */
const at = (sec: number, timerMode: typeof Planned | typeof UntilStopped = Planned) =>
  runView({ startsAt: TEST_NOW, plannedSec: 20, timerMode }, Date.parse(testIsoAt(sec)));

it.each([
  ['at «Старт»', -5, '5'],
  ['within its first second', -4.6, '5'],
  ['in the last one', -0.1, '1'],
])('prepares, %s', (_name, sec, time) => {
  expect(at(sec)).toEqual({ isPreparing: true, isOver: false, time });
});

it.each([
  ['at its start', 0, '0:20'],
  ['half way', 10, '0:10'],
  ['in the last second', 19.9, '0:01'],
])('counts down, %s', (_name, sec, time) => {
  for (const mode of [Planned, UntilStopped])
    expect(at(sec, mode)).toEqual({ isPreparing: false, isOver: false, time });
});

it('past the plan «До остановки» counts on, and «По таймеру» stays at 0', () => {
  // Requirements 5.4: red «+0:06».
  expect(at(26, UntilStopped)).toEqual({ isPreparing: false, isOver: true, time: '0:06' });
  expect(at(20, UntilStopped)).toEqual({ isPreparing: false, isOver: true, time: '0:00' });
  expect(at(26)).toEqual({ isPreparing: false, isOver: false, time: '0:00' });
});

it('a clock set back prepares again, for as long as the clock says', () => {
  expect(at(-60)).toEqual({ isPreparing: true, isOver: false, time: '60' });
});

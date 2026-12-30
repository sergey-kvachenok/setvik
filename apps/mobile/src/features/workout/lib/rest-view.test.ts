import { TEST_NOW, testIsoAt } from '@setvik/shared/testing';
import { expect, it } from 'vitest';

import { restView } from './rest-view';

const at = (seconds: number) => Date.parse(testIsoAt(seconds));
const of = (endsAt: number, now: number, leadsOn = false) =>
  restView({ restEndsAt: testIsoAt(endsAt), leadsOn }, TEST_NOW, at(now));

it.each([
  ['at «Готово»', 90, 0, '1:30', 0],
  ['within the first second', 90, 0.4, '1:30', 0.4 / 90],
  ['half way', 90, 45, '0:45', 0.5],
  ['in the last second', 90, 89.9, '0:01', 89.9 / 90],
])('counts down: %s', (_name, endsAt, now, time, passed) => {
  const view = of(endsAt, now);
  expect(view).toMatchObject({ isOver: false, time });
  expect(view.passed).toBeCloseTo(passed);
});

it.each([
  ['at the end itself', 90, 90, '0:00'],
  ['12 seconds past the plan', 90, 102.9, '0:12'],
  // Requirements 5.3: «−15 с» with less left ends it.
  ['moved to before its start', -5, 8, '0:13'],
])('is over %s', (_name, endsAt, now, time) => {
  expect(of(endsAt, now)).toEqual({ isOver: true, time, passed: 1 });
});

it('counts down again after «+15 с» at +0:05, with 0:10 left', () => {
  expect(of(90, 95).isOver).toBe(true);
  expect(of(105, 95)).toMatchObject({ isOver: false, time: '0:10' });
});

it('one that leads on is never over: it stays at 0 until the next set runs', () => {
  expect(of(15, 5, true)).toMatchObject({ isOver: false, time: '0:10' });
  expect(of(15, 18, true)).toEqual({ isOver: false, time: '0:00', passed: 1 });
});

it('a clock set back shows a longer rest that has not begun', () => {
  expect(of(90, -60)).toEqual({ isOver: false, time: '2:30', passed: 0 });
});

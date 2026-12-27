import { describe, expect, it } from 'vitest';

import { makeRestTimer, TEST_ID, TEST_NOW, testIsoAt } from '../testing';
import { isRestOver, restAfter, restBefore, withRestMoved } from './rest';

describe('restAfter', () => {
  it('runs from «Готово» for the planned time', () => {
    expect(restAfter(TEST_ID.WorkoutSet, TEST_NOW, 90)).toEqual({
      id: 'phone',
      setId: TEST_ID.WorkoutSet,
      restEndsAt: '2026-01-05T10:01:30.000Z',
      setStartsAt: null,
      goesOn: false,
    });
  });

  it('of 0:00 is no rest', () => {
    expect(restAfter(TEST_ID.WorkoutSet, TEST_NOW, 0)).toBeNull();
  });
});

describe('withRestMoved', () => {
  it('moves the end, past now and back', () => {
    const rest = makeRestTimer({ restEndsAt: testIsoAt(10) });
    const shorter = withRestMoved(rest, -15);
    expect(shorter.restEndsAt).toBe('2026-01-05T09:59:55.000Z');
    expect(withRestMoved(shorter, 15)).toEqual(rest);
  });
});

it('isRestOver from the instant it ends at', () => {
  const rest = makeRestTimer({ restEndsAt: '2026-01-05T10:01:30.000Z' });
  const at = Date.parse(rest.restEndsAt);
  expect([at - 1, at, at + 1].map((now) => isRestOver(rest, now))).toEqual([false, true, true]);
});

describe('restBefore', () => {
  const none = { restBeforeSec: null, isRestApproximate: false };

  it('is exact up to «Начать подход», and with the set in it without that', () => {
    // Requirements 5.3: a rest of 1:30, «Начать подход» at +0:40, or «Готово» a minute later.
    expect(restBefore(testIsoAt(130), TEST_NOW, testIsoAt(190))).toEqual({
      restBeforeSec: 130,
      isRestApproximate: false,
    });
    expect(restBefore(null, TEST_NOW, testIsoAt(190))).toEqual({
      restBeforeSec: 190,
      isRestApproximate: true,
    });
  });

  it('may have ended as it began, and is rounded to a second', () => {
    expect(restBefore(testIsoAt(0), TEST_NOW, testIsoAt(9)).restBeforeSec).toBe(0);
    expect(restBefore(testIsoAt(3.6), TEST_NOW, testIsoAt(9)).restBeforeSec).toBe(4);
  });

  it('is not known once the clock was set back, or so far ahead that no column holds it', () => {
    expect(restBefore(null, TEST_NOW, testIsoAt(-0.1))).toEqual(none);
    expect(restBefore(testIsoAt(-60), TEST_NOW, testIsoAt(190))).toEqual(none);
    expect(restBefore(testIsoAt(2_147_483_648), TEST_NOW, testIsoAt(190))).toEqual(none);
  });
});

import { describe, expect, it } from 'vitest';

import { makeCurrentRest, TEST_ID, TEST_NOW, testIsoAt, testUuid } from '../testing';
import {
  isLockedByRest,
  isRestOver,
  restAfter,
  restBefore,
  restingCardId,
  withRestMoved,
} from './rest';

describe('restAfter', () => {
  it('runs from «Готово» for the planned time', () => {
    expect(restAfter(TEST_ID.WorkoutSet, TEST_NOW, 90)).toEqual({
      id: 'phone',
      setId: TEST_ID.WorkoutSet,
      endsAt: '2026-01-05T10:01:30.000Z',
      endedAt: null,
    });
  });

  it('of 0:00 is no rest', () => {
    expect(restAfter(TEST_ID.WorkoutSet, TEST_NOW, 0)).toBeNull();
  });
});

describe('withRestMoved', () => {
  it('moves the end, past now and back', () => {
    const rest = makeCurrentRest({ endsAt: testIsoAt(10) });
    const shorter = withRestMoved(rest, -15);
    expect(shorter.endsAt).toBe('2026-01-05T09:59:55.000Z');
    expect(withRestMoved(shorter, 15)).toEqual(rest);
  });
});

it('isRestOver from the instant it ends at, whether it runs on or not', () => {
  const rest = makeCurrentRest({ endsAt: '2026-01-05T10:01:30.000Z' });
  const at = Date.parse(rest.endsAt);
  expect([at - 1, at, at + 1].map((now) => isRestOver(rest, now))).toEqual([false, true, true]);
});

describe('restBefore', () => {
  const ended = (at: number) => makeCurrentRest({ endedAt: testIsoAt(at) });
  const none = { restBeforeSec: null, isRestApproximate: false };

  it('is exact up to «Начать подход», and with the set in it without that', () => {
    // Requirements 5.3: a rest of 1:30, «Начать подход» at +0:40, or «Готово» a minute later.
    expect(restBefore(ended(130), TEST_NOW, testIsoAt(190))).toEqual({
      restBeforeSec: 130,
      isRestApproximate: false,
    });
    expect(restBefore(makeCurrentRest(), TEST_NOW, testIsoAt(190))).toEqual({
      restBeforeSec: 190,
      isRestApproximate: true,
    });
  });

  it('may have ended as it began, and is rounded to a second', () => {
    expect(restBefore(ended(0), TEST_NOW, testIsoAt(9)).restBeforeSec).toBe(0);
    expect(restBefore(ended(3.6), TEST_NOW, testIsoAt(9)).restBeforeSec).toBe(4);
  });

  it('is not known once the clock was set back, or so far ahead that no column holds it', () => {
    expect(restBefore(makeCurrentRest(), TEST_NOW, testIsoAt(-0.1))).toEqual(none);
    expect(restBefore(ended(-60), TEST_NOW, testIsoAt(190))).toEqual(none);
    expect(restBefore(ended(2_147_483_648), TEST_NOW, testIsoAt(190))).toEqual(none);
  });
});

describe('the lock of a rest', () => {
  const setOf = (id: string) =>
    id === TEST_ID.WorkoutSet ? { workoutExerciseId: TEST_ID.WorkoutExercise } : undefined;

  it('is of every card but the one that rests, while the rest runs', () => {
    const restingId = restingCardId(makeCurrentRest(), setOf);
    expect(restingId).toBe(TEST_ID.WorkoutExercise);
    expect(isLockedByRest(TEST_ID.WorkoutExercise, restingId)).toBe(false);
    expect(isLockedByRest(testUuid(299), restingId)).toBe(true);
  });

  it.each([
    ['no rest', null],
    ['a rest «Начать подход» ended', makeCurrentRest({ endedAt: TEST_NOW })],
    ['the rest of a set there is not', makeCurrentRest({ setId: testUuid(299) })],
  ])('is not there with %s', (_name, rest) => {
    expect(restingCardId(rest, setOf)).toBeNull();
    expect(isLockedByRest(testUuid(299), null)).toBe(false);
  });
});

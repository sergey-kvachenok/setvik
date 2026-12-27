import { describe, expect, it } from 'vitest';

import { makeRestTimer, makeSetTimer, TEST_ID, testUuid } from '../testing';
import { cardOfTimer, isCardLocked, isSetLocked, runningSetIdOf } from './current-timer';

describe('the lock of a timer', () => {
  const setOf = (id: string) =>
    id === TEST_ID.WorkoutSet ? { workoutExerciseId: TEST_ID.WorkoutExercise } : undefined;

  it('is of every card but the one whose timer runs', () => {
    const timedCardId = cardOfTimer(makeRestTimer(), setOf);
    expect(timedCardId).toBe(TEST_ID.WorkoutExercise);
    expect(isCardLocked(TEST_ID.WorkoutExercise, timedCardId)).toBe(false);
    expect(isCardLocked(testUuid(299), timedCardId)).toBe(true);
  });

  it.each([
    ['no timer', null],
    ['the timer of a set there is not', makeRestTimer({ setId: testUuid(299) })],
  ])('is not there with %s', (_name, timer) => {
    expect(cardOfTimer(timer, setOf)).toBeNull();
    expect(isCardLocked(testUuid(299), null)).toBe(false);
  });
});

it('a set that runs locks every other one, and a rest locks none', () => {
  const other = testUuid(299);
  const running = runningSetIdOf(makeSetTimer());
  expect(running).toBe(TEST_ID.WorkoutSet);
  expect([TEST_ID.WorkoutSet, other].map((id) => isSetLocked(id, running))).toEqual([false, true]);
  expect(isSetLocked(other, runningSetIdOf(makeRestTimer()))).toBe(false);
});

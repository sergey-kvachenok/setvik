import { describe, expect, it } from 'vitest';

import { makeRestTimer, makeSetTimer, makeWorkoutSet, TEST_ID, testUuid } from '../testing';
import {
  cardOfTimer,
  isCardLocked,
  isSetHeldUp,
  isSetLocked,
  runningSetIdOf,
} from './current-timer';

describe('the lock of a timer', () => {
  const [OTHER, THIRD] = [testUuid(298), testUuid(299)];
  const setOf = (id: string) =>
    id === TEST_ID.WorkoutSet ? { workoutExerciseId: TEST_ID.WorkoutExercise } : undefined;
  /** The timed card, another one, which may be in a superset with it, and one that is in none. */
  const cards = (isSuperset: boolean) => [
    { id: TEST_ID.WorkoutExercise, isWithPrevious: false },
    { id: OTHER, isWithPrevious: isSuperset },
    { id: THIRD, isWithPrevious: false },
  ];
  const locked = (isSuperset: boolean, timedCardId: string | null) =>
    cards(isSuperset)
      .filter(({ id }) => isCardLocked(cards(isSuperset), id, timedCardId))
      .map(({ id }) => id);

  it('is of every card but the one whose timer runs and those of its superset', () => {
    const timedCardId = cardOfTimer(makeRestTimer(), setOf);
    expect(timedCardId).toBe(TEST_ID.WorkoutExercise);
    expect(locked(false, timedCardId)).toEqual([OTHER, THIRD]);
    expect(locked(true, timedCardId)).toEqual([THIRD]);
    expect(locked(true, OTHER)).toEqual([THIRD]);
    expect(locked(true, THIRD)).toEqual([TEST_ID.WorkoutExercise, OTHER]);
  });

  it.each([
    ['no timer', null],
    ['the timer of a set there is not', makeRestTimer({ setId: testUuid(299) })],
  ])('is not there with %s', (_name, timer) => {
    expect(cardOfTimer(timer, setOf)).toBeNull();
    expect(locked(true, null)).toEqual([]);
  });
});

describe('a set that runs', () => {
  const running = makeWorkoutSet();
  const sameCard = makeWorkoutSet({ id: testUuid(298) });
  const otherCard = makeWorkoutSet({ id: testUuid(299), workoutExerciseId: testUuid(297) });
  const all = [running, sameCard, otherCard];

  it('locks the others of its card, and holds up every other one', () => {
    const runningId = runningSetIdOf(makeSetTimer());
    expect(runningId).toBe(running.id);
    expect(all.map((set) => isSetLocked(set, running))).toEqual([false, true, false]);
    expect(all.map(({ id }) => isSetHeldUp(id, runningId))).toEqual([false, true, true]);
  });

  it('is not there during a rest, which does neither', () => {
    const runningId = runningSetIdOf(makeRestTimer());
    expect(all.some((set) => isSetLocked(set, null) || isSetHeldUp(set.id, runningId))).toBe(false);
  });
});

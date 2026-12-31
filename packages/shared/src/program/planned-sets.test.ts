import { describe, expect, it } from 'vitest';

import type { ExerciseSet, SetValues } from '../model/exercise';
import {
  makeExercise,
  makeExerciseSet,
  makeWorkoutExercise,
  makeWorkoutSet,
  TEST_NOW,
  testUuid,
} from '../testing';
import { NO_PAST_TIMES } from '../workout/past-times';
import { programRounds, programSets, setsOfCardInProgram, setsOfReplaced } from './planned-sets';

const ids = () => {
  let count = 0;
  return () => testUuid(++count);
};
const ofLibrary = (...library: readonly ExerciseSet[]) => ({ library, own: [] });
const set = (weight: number, reps: number) => makeExerciseSet({ weight, weightUnit: 'kg', reps });

it('the sets are those of the library, with ids of their own', () => {
  const sets = programSets({ library: [set(100, 5), set(90, 8)], own: [] }, ids());
  expect(sets.map(({ id, weight, reps }) => [id, weight, reps])).toEqual([
    [testUuid(1), 100, 5],
    [testUuid(2), 90, 8],
  ]);
});

it('those of its own stand for all of the library', () => {
  const sets = programSets({ library: [set(100, 5), set(90, 8)], own: [set(60, 12)] }, ids());
  expect(sets.map(({ weight, reps }) => [weight, reps])).toEqual([[60, 12]]);
});

it('an exercise without sets in the library is planned with one empty set', () => {
  const sets = programSets({ library: [], own: [] }, ids());
  expect(sets.map(({ weight, reps }) => [weight, reps])).toEqual([[null, null]]);
});

it('a superset has as many rounds as its longest exercise has sets, one at the least', () => {
  expect(
    programRounds([ofLibrary(set(100, 5)), ofLibrary(set(40, 10), set(40, 10), set(40, 10))]),
  ).toBe(3);
  expect(programRounds([ofLibrary(), ofLibrary()])).toBe(1);
});

describe('the sets of an exercise that replaces another', () => {
  const [squat, plank] = [makeExercise(), makeExercise({ type: 'time' })];
  const fives = Array.from({ length: 5 }, () => set(100, 5));
  const taken = (
    replaced: Parameters<typeof setsOfReplaced>[0],
    entering: Partial<Parameters<typeof setsOfReplaced>[1]> = {},
  ) =>
    setsOfReplaced(
      replaced,
      { exercise: squat, past: NO_PAST_TIMES, library: [], ...entering },
      ids(),
    ).map(({ id, weight, reps }) => [id, weight, reps]);

  it('are as many as that one has in the program, with its repetitions and no weight', () => {
    // The example of requirements 5.5: squats 5 × 100×5.
    const five = [1, 2, 3, 4, 5].map((n) => [testUuid(n), null, 5]);
    expect(taken({ exercise: squat, sets: ofLibrary(...fives) })).toEqual(five);
    const own = { library: fives, own: [set(60, 12), set(60, 10)] };
    expect(taken({ exercise: squat, sets: own })).toEqual([
      [testUuid(1), null, 12],
      [testUuid(2), null, 10],
    ]);
    expect(taken({ exercise: plank, sets: own })).toEqual([
      [testUuid(1), null, null],
      [testUuid(2), null, null],
    ]);
  });

  it('are the library’s when it was done before, or has sets there, or there is nothing to take', () => {
    const replaced = { exercise: squat, sets: ofLibrary(...fives) };
    const values: SetValues = set(40, 8);
    const last = {
      workoutId: testUuid(9),
      startedAt: '',
      localDay: '',
      sets: [{ ...values, position: 0 }],
    };
    expect(taken(replaced, { past: { ...NO_PAST_TIMES, last } })).toEqual([]);
    expect(taken(replaced, { library: [values] })).toEqual([]);
    // One empty set is what a new exercise has: nobody gave it any.
    expect(taken(replaced, { library: [makeExerciseSet()] })).toHaveLength(5);
    expect(taken({ exercise: squat, sets: ofLibrary() })).toEqual([]);
    expect(taken({ exercise: plank, sets: ofLibrary(makeExerciseSet({ timeSec: 30 })) })).toEqual(
      [],
    );
  });
});

describe('the sets of an exercise that comes into a program with the finish of a workout', () => {
  const card = makeWorkoutExercise({ weightUnit: 'lb' });
  const today = [
    makeWorkoutSet({ weight: 135, reps: 8, doneAt: TEST_NOW }),
    makeWorkoutSet({ position: 1, weight: 145, reps: null }),
  ];
  const own = (
    sets: Parameters<typeof setsOfCardInProgram>[0]['sets'],
    entering: Partial<Parameters<typeof setsOfCardInProgram>[1]> = {},
  ) =>
    setsOfCardInProgram(
      { card, sets },
      { exercise: makeExercise(), library: [], ...entering },
      ids(),
    ).map(({ id, weight, weightUnit, reps }) => [id, weight, weightUnit, reps]);

  it('are those of today, done and not done, in the units of the workout, when nobody gave it any', () => {
    const those = [
      [testUuid(1), 135, 'lb', 8],
      [testUuid(2), 145, 'lb', null],
    ];
    expect(own(today)).toEqual(those);
    expect(own(today, { library: [makeExerciseSet()] })).toEqual(those);
  });

  it('have the repetitions of the weaker side, and none while a side is empty', () => {
    const apart = (repsLeft: number, repsRight: number | null) =>
      makeWorkoutSet({ weight: 20, repsLeft, repsRight });
    expect(own([apart(10, 8), apart(10, 10), apart(10, null)])).toEqual([
      [testUuid(1), 20, 'lb', 8],
      [testUuid(2), 20, 'lb', 10],
      [testUuid(3), 20, 'lb', null],
    ]);
  });

  it('are the library’s when it has them, and when today says nothing', () => {
    expect(own(today, { library: [set(40, 8)] })).toEqual([]);
    expect(own([makeWorkoutSet()])).toEqual([]);
    expect(own([makeWorkoutSet(), makeWorkoutSet()])).toHaveLength(2);
  });

  it('hold only what the exercise records in the library by now', () => {
    expect(own(today, { exercise: makeExercise({ type: 'time' }) })).toEqual([
      [testUuid(1), null, null, null],
      [testUuid(2), null, null, null],
    ]);
  });
});

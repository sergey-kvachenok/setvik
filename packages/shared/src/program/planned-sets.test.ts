import { expect, it } from 'vitest';

import { makeExerciseSet, testUuid } from '../testing';
import { programRounds, programSets } from './planned-sets';

const ids = () => {
  let count = 0;
  return () => testUuid(++count);
};
const set = (weight: number, reps: number) => makeExerciseSet({ weight, weightUnit: 'kg', reps });

it('the sets are those of the library, with ids of their own', () => {
  const sets = programSets([set(100, 5), set(90, 8)], ids());
  expect(sets.map(({ id, weight, reps }) => [id, weight, reps])).toEqual([
    [testUuid(1), 100, 5],
    [testUuid(2), 90, 8],
  ]);
});

it('an exercise without sets in the library is planned with one empty set', () => {
  const sets = programSets([], ids());
  expect(sets.map(({ weight, reps }) => [weight, reps])).toEqual([[null, null]]);
});

it('a superset has as many rounds as its longest exercise has sets, one at the least', () => {
  expect(programRounds([[set(100, 5)], [set(40, 10), set(40, 10), set(40, 10)]])).toBe(3);
  expect(programRounds([[], []])).toBe(1);
});

import { describe, expect, it } from 'vitest';

import { makeWorkoutExercise } from '../testing';
import { setFieldsOf } from './exercise-type';
import { mainMeasureOf } from './main-measure';
import { EMPTY_SET_VALUES } from './set-editor';
import { countedReps, inSidesOf } from './sides';

// The repetitions of a set with the sides apart (requirements «5.2б»).

const both = (reps: number | null) => ({ reps, repsLeft: null, repsRight: null });
const apart = (repsLeft: number | null, repsRight: number | null) => ({
  reps: null,
  repsLeft,
  repsRight,
});

it.each([
  ['its one number', both(10), 10],
  ['one that was planned', { reps: 10 }, 10],
  ['the weaker side, the right', apart(10, 8), 8],
  ['the weaker side, the left', apart(7, 8), 7],
  ['equal sides', apart(10, 10), 10],
  ['none while the left is empty', apart(null, 8), null],
  ['none while the right is empty', apart(10, null), null],
  ['none while it is empty', both(null), null],
])('a set counts with %s', (_name, set, counted) => {
  expect(countedReps(set)).toBe(counted);
});

it('a set of 20×10/8 is as strong as one of 20×8, whatever the exercise is by now', () => {
  const kg = { ...EMPTY_SET_VALUES, weight: 20, weightUnit: 'kg' } as const;
  const bench = makeWorkoutExercise();
  const pullUps = makeWorkoutExercise({ type: 'bodyweight' });
  const set = { ...kg, ...apart(10, 8) };
  // 20 × 36 / (37 − 8).
  expect(mainMeasureOf(bench, set)).toBeCloseTo(24.828, 3);
  expect(mainMeasureOf(bench, set)).toBe(mainMeasureOf(bench, { ...kg, reps: 8 }));
  expect(mainMeasureOf(pullUps, set)).toBe(8);
  expect(mainMeasureOf(bench, { ...kg, ...apart(10, null) })).toBeNull();
});

describe('the numbers of a set in a card', () => {
  const card = (sides: 'together' | 'apart') => makeWorkoutExercise({ sides });

  it.each([
    ['one number goes to both sides', 'apart', both(10), apart(10, 10)],
    ['one of a plan too', 'apart', { reps: 10 }, apart(10, 10)],
    ['two stay', 'apart', apart(10, 8), apart(10, 8)],
    ['a side that is empty stays so', 'apart', apart(10, null), apart(10, null)],
    ['two come to the weaker one', 'together', apart(10, 8), both(8)],
    ['the left alone stays', 'together', apart(10, null), both(10)],
    ['the right alone stays', 'together', apart(null, 8), both(8)],
    ['none stays none', 'together', apart(null, null), both(null)],
    ['one stays', 'together', both(10), both(10)],
  ] as const)('%s', (_name, sides, set, expected) => {
    expect(inSidesOf(card(sides), set)).toEqual(expected);
  });

  it('are those its columns are of, the sides in place of the repetitions', () => {
    expect(setFieldsOf(card('together'))).toEqual(['weight', 'reps']);
    expect(setFieldsOf(card('apart'))).toEqual(['weight', 'repsLeft', 'repsRight']);
    const run = { ...card('apart'), type: 'cardio', recordsReps: true } as const;
    expect(setFieldsOf(run)).toEqual(['reps']);
    expect(inSidesOf(run, { reps: 10 })).toEqual(both(10));
  });
});

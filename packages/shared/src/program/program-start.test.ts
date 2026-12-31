import { expect, it } from 'vitest';

import { setsAsRecorded } from '../exercise/exercise-form';
import type { ExerciseSet } from '../model/exercise';
import {
  makeExercise,
  makeExerciseSet,
  makeProgramExercise,
  makeSettings,
  testUuid,
} from '../testing';
import { NO_PAST_TIMES, type PastTime } from '../workout/past-times';
import { programRowOf, programStart, setsOfPlan } from './program-start';

// With what an exercise of a program begins (requirements 3.2 «Тренировка программы»).

const kg = (weight: number, reps: number): ExerciseSet =>
  makeExerciseSet({ weight, weightUnit: 'kg', reps });
const [FIVE, NONE_OWN] = [Array.from({ length: 5 }, () => kg(100, 5)), [] as ExerciseSet[]];
const PLAN = { library: [kg(20, 20)], own: FIVE };
/** The done sets of a time by their places, from 0. */
const timeOf = (...sets: readonly (readonly [at: number, weight: number, reps: number])[]) =>
  ({
    localDay: '2026-12-01',
    sets: sets.map(([position, weight, reps]) => ({ ...kg(weight, reps), position })),
  }) satisfies PastTime;
/** That time, the last one, without a warm-up. */
const pastOf = (last: PastTime) => ({ ...NO_PAST_TIMES, last });

let id = 0;
const newId = () => testUuid((id += 1));
const numbers = (sets: readonly { weight: number | null; reps: number | null }[]) =>
  sets.map(({ weight, reps }) => `${String(weight)}×${String(reps)}`);

it('the third of five sets was done the last time: it stands third, the others are the program’s', () => {
  const start = programStart(PLAN, pastOf(timeOf([2, 110, 3])), newId);
  expect(start.numbersFrom).toBe('last');
  expect(numbers(start.sets)).toEqual(['100×5', '100×5', '110×3', '100×5', '100×5']);
  expect(new Set(start.sets.map((set) => set.id)).size).toBe(5);
});

it('there are as many sets as the program has, however many were done', () => {
  const six = timeOf(...[0, 1, 2, 3, 4, 5].map((at) => [at, 90 + at, 8] as const));
  expect(numbers(programStart(PLAN, pastOf(six), newId).sets)).toEqual([
    '90×8',
    '91×8',
    '92×8',
    '93×8',
    '94×8',
  ]);
  const ofLibrary = { library: [kg(60, 10), kg(60, 10)], own: NONE_OWN };
  expect(numbers(programStart(ofLibrary, pastOf(timeOf([0, 65, 9])), newId).sets)).toEqual([
    '65×9',
    '60×10',
  ]);
});

it('without a last time all are the program’s, and one empty set when it has none', () => {
  const start = programStart(PLAN, NO_PAST_TIMES, newId);
  expect([start.numbersFrom, ...numbers(start.sets)]).toEqual([
    null,
    '100×5',
    '100×5',
    '100×5',
    '100×5',
    '100×5',
  ]);
  expect(numbers(setsOfPlan({ library: [], own: [] }, null, newId))).toEqual(['null×null']);
});

it('the numbers of that time and of the program are each read in their own unit, and rounded once', () => {
  const pounds = makeExercise({ weightUnit: 'lb', equipment: 'barbell' });
  const { sets } = programStart(
    { library: [], own: [kg(100, 5), { ...kg(200, 5), weightUnit: 'lb' }] },
    pastOf(timeOf([0, 102.5, 5])),
    newId,
  );
  // 102.5 kg are 225.97 lb, a step of 5: the example of requirements 3.2 «Единицы».
  expect(setsAsRecorded(pounds, sets, makeSettings()).map(({ weight }) => weight)).toEqual([
    225, 200,
  ]);
});

it('the warm-up is that of the last time, beside the numbers of the program too', () => {
  const warmUp = timeOf([0, 50, 10], [1, 75, 5]).sets;
  const start = programStart(PLAN, { ...NO_PAST_TIMES, warmUp }, newId);
  expect([start.numbersFrom, numbers(start.warmUp)]).toEqual([null, ['50×10', '75×5']]);
  expect(numbers(start.sets)).toEqual(['100×5', '100×5', '100×5', '100×5', '100×5']);
  expect(new Set([...start.warmUp, ...start.sets].map((set) => set.id)).size).toBe(7);
});

it('a card finds the exercise of the program it was made of, while it is there', () => {
  const rows = [testUuid(1), testUuid(2)].map((one) => makeProgramExercise({ id: one }));
  expect(programRowOf({ programExerciseId: testUuid(2) }, rows)).toBe(rows[1]);
  expect(programRowOf({ programExerciseId: testUuid(3) }, rows)).toBeNull();
  expect(programRowOf({ programExerciseId: null }, rows)).toBeNull();
});

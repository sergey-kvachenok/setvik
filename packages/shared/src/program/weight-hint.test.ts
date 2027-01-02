import { describe, expect, it } from 'vitest';

import type { SetValues } from '../model/exercise';
import {
  makeExerciseSet,
  makeWorkoutExercise,
  makeWorkoutSet,
  TEST_NOW,
  testUuid,
} from '../testing';
import { offeredWeight } from './weight-hint';

// When more weight is offered (requirements 5.2). The examples are of 100 kg with a step of 2.5.

type Planned = readonly (number | null)[];
/** The repetitions, or those of the left and of the right. */
type Done = Readonly<Record<number, number | readonly [number, number]>>;

const plannedOf = (reps: Planned): readonly SetValues[] =>
  reps.map((count) => makeExerciseSet({ weight: 100, weightUnit: 'kg', reps: count }));
/** The last time: the repetitions of the sets that were done, by their places. */
const lastOf = (done: Done) => ({
  localDay: '2026-01-03',
  sets: Object.entries(done).map(([position, reps]) => {
    const [one, repsLeft, repsRight] =
      typeof reps === 'number' ? [reps, null, null] : [null, ...reps];
    return { ...plannedOf([one])[0]!, repsLeft, repsRight, position: Number(position) };
  }),
});
const CARD = makeWorkoutExercise({ programExerciseId: testUuid(500), weightUnit: 'kg' });
const setsOf = (...weights: readonly (number | null)[]) =>
  weights.map((weight, position) =>
    makeWorkoutSet({ id: testUuid(700 + position), position, weight, reps: 5 }),
  );

const offered = ({
  card = {},
  sets = setsOf(100, 100, 100),
  planned = [5, 5, 5],
  done = { 0: 5, 1: 5, 2: 5 },
}: {
  readonly card?: Partial<typeof CARD>;
  readonly sets?: ReturnType<typeof setsOf>;
  readonly planned?: Planned | null;
  readonly done?: Done | null;
}) =>
  offeredWeight(
    { card: { ...CARD, ...card }, sets },
    planned && { library: plannedOf(planned), own: [] },
    done && lastOf(done),
  );

describe('more weight is offered', () => {
  it.each<[string, Parameters<typeof offered>[0], number]>([
    ['when every set was done as planned', {}, 102.5],
    ['with more repetitions than planned', { done: { 0: 8, 1: 5, 2: 6 } }, 102.5],
    ['with the sides apart, each as planned', { done: { 0: [5, 5], 1: [6, 5], 2: 5 } }, 102.5],
    ['with a set done above the plan', { done: { 0: 5, 1: 5, 2: 5, 3: 2 } }, 102.5],
    ['by the step of the card', { card: { weightStep: 5 } }, 105],
    ['by its own step', { card: { ownWeightStep: 1.25, usesOwnWeightStep: true } }, 101.25],
    ['from the weight the first set has today', { sets: setsOf(60, null, 100) }, 62.5],
    ['up to the most there is', { sets: setsOf(997.5) }, 1000],
    ['without a binary tail', { sets: setsOf(0.1), card: { weightStep: 0.2 } }, 0.3],
  ])('%s', (_name, given, weight) => {
    expect(offered(given)).toBe(weight);
  });

  it.each<[string, Parameters<typeof offered>[0]]>([
    ['a set was done with fewer repetitions', { done: { 0: 5, 1: 4, 2: 5 } }],
    ['the weaker side was below the plan', { done: { 0: 5, 1: [5, 4], 2: 5 } }],
    ['a set of the plan was not done', { done: { 0: 5, 2: 5 } }],
    ['the program has one set more by now', { planned: [5, 5, 5, 5] }],
    ['a planned set names no repetitions', { planned: [5, null, 5] }],
    ['it was not done there yet', { done: null }],
    ['the program does not have the exercise any more', { planned: null }],
    ['it was put in by hand', { card: { programExerciseId: null } }],
    ['it is of no weight and repetitions', { card: { type: 'bodyweight' } }],
    ['the hint was answered', { card: { isWeightHintAnswered: true } }],
    ['the first set has no weight', { sets: setsOf(null, 100, 100) }],
    [
      'a set is done',
      {
        sets: setsOf(100, 100).map((set, at) =>
          at === 1 ? { ...set, isDone: true, doneAt: TEST_NOW } : set,
        ),
      },
    ],
    ['one of the sets would pass the most there is', { sets: setsOf(100, 999) }],
  ])('not when %s', (_name, given) => {
    expect(offered(given)).toBeNull();
  });
});

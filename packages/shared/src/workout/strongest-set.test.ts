import { expect, it } from 'vitest';

import type { GivenValues } from '../model/exercise';
import { makeWorkoutExercise, makeWorkoutSet, SQUAT, TEST_NOW, testUuid } from '../testing';
import { type DatedSet, datedDoneSets, strongestDated } from './strongest-set';

// The best set over all time and its day (requirements 5.2): 105×5 on 1 Nov, on 23 Nov and today.

const CARD = makeWorkoutExercise({ exerciseId: null, exerciseSlug: SQUAT.slug, weightUnit: 'kg' });
const TODAY = { localDay: '2025-12-31' };

const on = (localDay: string, weight: number, reps: number, more: Partial<GivenValues> = {}) =>
  ({
    localDay,
    set: {
      weight,
      weightUnit: 'kg',
      distance: null,
      distanceUnit: null,
      reps,
      timeSec: null,
      ...more,
    },
  }) as const satisfies DatedSet;
const strongest = (...sets: readonly DatedSet[]) => {
  const best = strongestDated(CARD, sets);
  return best && [best.localDay, best.set.weight, best.set.reps];
};

it('is the strongest set, and of those that are as strong the one of the latest day', () => {
  const [first, again] = [on('2025-11-01', 105, 5), on('2025-11-23', 105, 5)];
  const later = on('2025-12-20', 100, 5);
  for (const sets of [
    [first, again, later],
    [later, again, first],
  ]) {
    expect(strongest(...sets)).toEqual(['2025-11-23', 105, 5]);
  }
  expect(strongest(first, again, on(TODAY.localDay, 105, 5))).toEqual([TODAY.localDay, 105, 5]);
  expect(strongest(first, on(TODAY.localDay, 110, 5))).toEqual([TODAY.localDay, 110, 5]);
});

it('of one maximum takes the set of more repetitions, whatever its day', () => {
  // 67.5 × 36 / 27 and 80 × 36 / 32 are both 90.
  expect(strongest(on('2025-11-01', 67.5, 10), on('2025-11-23', 80, 5))).toEqual([
    '2025-11-01',
    67.5,
    10,
  ]);
});

it('is of no set when none was done', () => {
  expect(strongest()).toBeNull();
});

it('counts the done working sets of every card the exercise has in the workout, under one type', () => {
  const SECOND = { ...CARD, id: testUuid(801) };
  const done = (weight: number, more = {}) => makeWorkoutSet({ weight, doneAt: TEST_NOW, ...more });
  const cards = [
    { card: CARD, sets: [done(100), done(200, { isWarmUp: true }), done(300, { doneAt: null })] },
    { card: SECOND, sets: [done(110)] },
    { card: { ...CARD, exerciseSlug: 'other' }, sets: [done(400)] },
    { card: { ...CARD, type: 'bodyweight' as const }, sets: [done(500)] },
  ];
  expect(
    datedDoneSets(SQUAT.slug, CARD, TODAY, cards).map(({ localDay, set }) => [
      localDay,
      set.weight,
    ]),
  ).toEqual([
    [TODAY.localDay, 100],
    [TODAY.localDay, 110],
  ]);
});

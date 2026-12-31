import { describe, expect, it } from 'vitest';

import { cardioFlagsOf } from '../model/cardio-fields';
import type { SetValues } from '../model/exercise';
import { mainMeasureOf, strongestOf } from './main-measure';
import { EMPTY_SET_VALUES } from './set-editor';

const set = (values: Partial<SetValues>): SetValues => ({ ...EMPTY_SET_VALUES, ...values });
const kg = (weight: number, reps: number | null) => set({ weight, weightUnit: 'kg', reps });
const lb = (weight: number, reps: number | null) => set({ weight, weightUnit: 'lb', reps });
const of = (type: 'weight_reps' | 'bodyweight' | 'time') => ({ ...cardioFlagsOf([]), type });
const BENCH = of('weight_reps');
const run = (recordsDistance: boolean) => ({
  ...cardioFlagsOf(recordsDistance ? ['distance', 'time'] : ['time']),
  type: 'cardio' as const,
});

// The measures and their examples: requirements 7.3 «Мера упражнения».
describe('the main measure', () => {
  it('of weight and repetitions is the estimated maximum, in kilograms', () => {
    expect(mainMeasureOf(BENCH, kg(100, 5))).toBe(112.5);
    // 90 × 36 / 29.
    expect(mainMeasureOf(BENCH, kg(90, 8))).toBeCloseTo(111.724, 3);
    // 247.5 lb.
    expect(mainMeasureOf(BENCH, lb(220, 5))).toBeCloseTo(112.264, 3);
    expect(mainMeasureOf(BENCH, kg(105, 1))).toBe(105);
    expect(mainMeasureOf(BENCH, kg(0, 5))).toBe(0);
  });

  it('is the same number for sets that are as strong', () => {
    expect(mainMeasureOf(BENCH, kg(67.5, 10))).toBe(mainMeasureOf(BENCH, kg(80, 5)));
    expect(mainMeasureOf(BENCH, kg(75, 10))).toBe(mainMeasureOf(BENCH, kg(100, 1)));
    // 21 × 36 / 35 and 20.4 × 36 / 34, which decimals would make 21.599999999999998.
    expect([kg(21, 2), kg(20.4, 3)].map((one) => mainMeasureOf(BENCH, one))).toEqual([21.6, 21.6]);
    expect(mainMeasureOf(BENCH, lb(20.4, 3))).toBe(mainMeasureOf(BENCH, lb(21, 2)));
  });

  it('of one repetition is the weight itself', () => {
    expect([0.03, 32.55, 109.6].map((weight) => mainMeasureOf(BENCH, kg(weight, 1)))).toEqual([
      0.03, 32.55, 109.6,
    ]);
    // 245 lb.
    expect(mainMeasureOf(BENCH, lb(245, 1))).toBeCloseTo(111.130_130_65, 9);
  });

  it('takes a set of more than 10 repetitions as one of 10, by the weaker side', () => {
    expect(mainMeasureOf(BENCH, kg(70, 10))).toBeCloseTo(93.333, 3);
    expect(mainMeasureOf(BENCH, kg(70, 9))).toBe(90);
    for (const reps of [11, 12, 37, 100]) {
      expect(mainMeasureOf(BENCH, kg(70, reps))).toBe(mainMeasureOf(BENCH, kg(70, 10)));
    }
    const sides = { repsLeft: 15, repsRight: 9 };
    expect(mainMeasureOf(BENCH, { ...kg(70, null), ...sides })).toBe(90);
  });

  it('of the body, of a time and of cardio is the repetitions, the time and the distance', () => {
    const added = set({ weight: 20, weightUnit: 'kg', reps: 8 });
    expect(mainMeasureOf(of('bodyweight'), added)).toBe(8);
    expect(mainMeasureOf(of('time'), set({ timeSec: 90 }))).toBe(90);
    const mile = set({ distance: 1, distanceUnit: 'mi', timeSec: 600 });
    expect(mainMeasureOf(run(true), mile)).toBeCloseTo(1.609_344, 9);
  });

  it('is none of a set without its number, and of cardio that records no distance now', () => {
    expect(mainMeasureOf(BENCH, kg(100, null))).toBeNull();
    expect(mainMeasureOf(BENCH, set({ reps: 5 }))).toBeNull();
    const five = set({ distance: 5, distanceUnit: 'km', timeSec: 1500 });
    expect(mainMeasureOf(run(false), five)).toBeNull();
  });
});

describe('the strongest of the sets', () => {
  it('is the one with the highest measure of those that have it', () => {
    const [strong, empty] = [kg(100, 5), kg(120, null)];
    expect(strongestOf(BENCH, [kg(90, 8), empty, strong, kg(60, 12)])).toBe(strong);
    expect(strongestOf(BENCH, [empty])).toBeNull();
    expect(strongestOf(BENCH, [])).toBeNull();
  });

  it('of the same maximum has more repetitions, and of the same ones is the first', () => {
    const [longer, shorter] = [kg(70, 15), kg(70, 12)];
    expect(strongestOf(BENCH, [shorter, longer])).toBe(longer);
    expect(strongestOf(BENCH, [longer, shorter, kg(70, 15)])).toBe(longer);
    const three = kg(20.4, 3);
    expect(strongestOf(BENCH, [kg(21, 2), three])).toBe(three);
    const run5 = (reps: number) => set({ distance: 5, distanceUnit: 'km', reps });
    const first = run5(10);
    expect(strongestOf(run(true), [first, run5(20)])).toBe(first);
  });

  it('of the body is without help, and with it only when there is no other that counts', () => {
    const body = (weight: number | null, reps: number | null) => ({ ...kg(0, reps), weight });
    const [helped, alone] = [body(-20, 12), body(null, 5)];
    const BODY = of('bodyweight');
    expect(strongestOf(BODY, [helped, alone, body(10, 4)])).toBe(alone);
    expect(strongestOf(BODY, [body(-10, 8), helped, body(0, null)])).toBe(helped);
  });
});

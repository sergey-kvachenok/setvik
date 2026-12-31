import { DISTANCE_UNIT, type DistanceUnit, WEIGHT_UNIT, type WeightUnit } from '../model/constants';
import { MEASURE_SCALE, SHOWN_WEIGHT_PRECISION } from '../model/exercise-constants';
import type { PerUnit } from '../model/measure-bounds';

const KG_PER_LB = 0.45359237;
const KM_PER_MI = 1.609344;

/** How a number is read: in `unit`, as a multiple of `step`, on neither side of 0 beyond `most`. */
export type Reading<U extends string> = {
  readonly unit: U;
  readonly step: number;
  readonly most: number;
};

/** What one of each unit measures, in one unit for all of them. */
type Size<U extends string> = PerUnit<U>;

const KG_IN: Size<WeightUnit> = { [WEIGHT_UNIT.Kg]: 1, [WEIGHT_UNIT.Lb]: KG_PER_LB };
const KM_IN: Size<DistanceUnit> = { [DISTANCE_UNIT.Km]: 1, [DISTANCE_UNIT.Mi]: KM_PER_MI };

/**
 * A number in another unit, not rounded: what a statistic compares (requirements 3.2 «Единицы»). In its own
 * unit it stays as it is.
 */
const exactOf =
  <U extends string>(size: Size<U>) =>
  (value: number, from: U, to: U): number =>
    from === to ? value : (value * size[from]) / size[to];

/** A quotient of two decimals has a binary tail, which would make a whole one less by one. */
const TAIL_SCALE = 6;

/** What sums and products of decimal steps come to, without the binary tail they get: a stored number has none. */
export const withoutTail = (value: number): number => Number(value.toFixed(MEASURE_SCALE));

/** How many steps a value has, with the part that is left. */
const stepsIn = (value: number, step: number): number => Number((value / step).toFixed(TAIL_SCALE));

/** How many whole steps a value of 0 or more has. */
const wholeSteps = (value: number, step: number): number => Math.floor(stepsIn(value, step));

/** What a statistic that is ready is shown as: the nearest multiple of the step (requirements 3.2 «Единицы»). */
export const toNearestStep = (value: number, step: number): number =>
  withoutTail(Math.round(stepsIn(value, step)) * step);

/** The most multiple of the step that is not over the value, of 0 or more. */
export const downToStep = (value: number, step: number): number =>
  withoutTail(wholeSteps(value, step) * step);

/**
 * A planned number read in another unit: converted and rounded to the nearest multiple of the step
 * that is within the bound, so a number that fits its bound fits here too (requirements 2.3, 3.2
 * «Единицы»). In its own unit it stays as it is.
 */
const converterOf =
  <U extends string>(size: Size<U>) =>
  (value: number, from: U, { unit, step, most }: Reading<U>): number => {
    if (from === unit) return value;
    const steps = Math.round(exactOf(size)(value, from, unit) / step);
    const mostSteps = wholeSteps(most, step);
    const within = Math.min(Math.max(steps, -mostSteps), mostSteps);
    return withoutTail(within * step);
  };

export const convertWeight = converterOf(KG_IN);
export const convertDistance = converterOf(KM_IN);

/** The weight of a set in a statistic: in its own unit as it was recorded, in another one rounded (requirements 3.2). */
export const shownWeight = (value: number, from: WeightUnit, to: WeightUnit): number =>
  convertWeight(value, from, { unit: to, step: SHOWN_WEIGHT_PRECISION, most: Infinity });

export const exactWeight = exactOf(KG_IN);
export const exactDistance = exactOf(KM_IN);

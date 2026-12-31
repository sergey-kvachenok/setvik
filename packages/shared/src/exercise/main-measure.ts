import { DISTANCE_UNIT, WEIGHT_UNIT } from '../model/constants';
import type { GivenValues } from '../model/exercise';
import {
  EXERCISE_TYPE,
  type ExerciseType,
  MEASURE,
  MEASURE_SCALE,
  type MeasureName,
} from '../model/exercise-constants';
import { exactDistance, exactWeight } from './convert-measure';
import { type PlannedField, plannedFieldsOf, type Recording } from './exercise-type';
import { countedReps } from './sides';

// The main measure of an exercise (requirements 7.3 «Мера упражнения»): how strong a set is, by its type.
// «Лучший раз», the records and the graph ask it here.

// The formula of Brzycki (1993, https://doi.org/10.1080/07303084.1993.10606684): weight × 36 / (37 − repetitions).
const BRZYCKI_SCALE = 36;
/** One more than the scale: one repetition is the weight itself. */
const BRZYCKI_REPS = BRZYCKI_SCALE + 1;
/** A longer set counts as one of so many repetitions: the estimate is not exact beyond them. */
const MOST_REPS_ESTIMATED = 10;

/** A stored weight is a whole number of such parts of its unit. */
const WEIGHT_PARTS = 10 ** MEASURE_SCALE;

type Measured = GivenValues;

/**
 * The estimated maximum in kilograms. One division of whole numbers: equal ones are equal numbers, whatever decimals the
 * weights have, and that of one repetition is the weight itself.
 */
const oneRepMax = (set: Measured): number | null => {
  const { weight, weightUnit } = set;
  const reps = countedReps(set);
  return weight === null || weightUnit === null || reps === null
    ? null
    : exactWeight(
        (Math.round(weight * WEIGHT_PARTS) * BRZYCKI_SCALE) /
          (WEIGHT_PARTS * (BRZYCKI_REPS - Math.min(reps, MOST_REPS_ESTIMATED))),
        weightUnit,
        WEIGHT_UNIT.Kg,
      );
};

const kilometres = ({ distance, distanceUnit }: Measured): number | null =>
  distance === null || distanceUnit === null
    ? null
    : exactDistance(distance, distanceUnit, DISTANCE_UNIT.Km);

/** Whether the added weight is a help: it takes off the body's own. An empty one is none. */
const isHelped = ({ weight }: Measured): boolean => (weight ?? 0) < 0;

type Measure = {
  /** What a set records for it. */
  readonly needs: readonly PlannedField[];
  readonly of: (set: Measured) => number | null;
  /** Of two sets with the same measure the one with more of this is the stronger. */
  readonly thenBy?: (set: Measured) => number | null;
  /** Which sets count only when there is no other. */
  readonly countsAlone?: (set: Measured) => boolean;
};

const MEASURES: Readonly<Record<MeasureName, Measure>> = {
  [MEASURE.EstimatedMaximum]: { needs: ['weight', 'reps'], of: oneRepMax, thenBy: countedReps },
  [MEASURE.SetReps]: { needs: ['reps'], of: countedReps, countsAlone: isHelped },
  [MEASURE.LongestSet]: { needs: ['timeSec'], of: ({ timeSec }) => timeSec },
  [MEASURE.Distance]: { needs: ['distance'], of: kilometres },
};

const MAIN_MEASURE: Readonly<Record<ExerciseType, MeasureName>> = {
  [EXERCISE_TYPE.WeightReps]: MEASURE.EstimatedMaximum,
  [EXERCISE_TYPE.Bodyweight]: MEASURE.SetReps,
  [EXERCISE_TYPE.Time]: MEASURE.LongestSet,
  [EXERCISE_TYPE.Cardio]: MEASURE.Distance,
};

/** Which measure is the main one of a type; its name in words: bestTimeMessage. */
export const mainMeasureNameOf = (type: ExerciseType): MeasureName => MAIN_MEASURE[type];

/**
 * How strong a set is by the main measure of the exercise, exact and in one unit for every set, so any two
 * compare. Null: the set has no number for it, or the exercise does not record it (cardio without a
 * distance); such a set does not count (requirements 7.3 «Пустые значения не считаются»).
 */
export const mainMeasureOf = (exercise: Recording, set: Measured): number | null => {
  const { needs, of } = MEASURES[mainMeasureNameOf(exercise.type)];
  const recorded = plannedFieldsOf(exercise);
  return needs.every((field) => recorded.includes(field)) ? of(set) : null;
};

/**
 * The strongest of the sets by the main measure, the first of those that are as strong; null when none of them counts.
 * Of «Вес × повторы» the same maximum is stronger with more repetitions; of «Свой вес» a set with help counts only when
 * no set of `sets` that counts is without it (requirements 7.3), so they are all the sets that decide it.
 */
export const strongestOf = <S extends Measured>(
  exercise: Recording,
  sets: readonly S[],
): S | null => {
  const { thenBy, countsAlone } = MEASURES[mainMeasureNameOf(exercise.type)];
  const measured = sets.flatMap((set) => {
    const measure = mainMeasureOf(exercise, set);
    return measure === null ? [] : [{ set, measure, then: thenBy?.(set) ?? 0 }];
  });
  const others = measured.filter(({ set }) => countsAlone?.(set) !== true);
  const counted = others.length > 0 ? others : measured;
  const [strongest] = counted.sort((a, b) => b.measure - a.measure || b.then - a.then);
  return strongest?.set ?? null;
};

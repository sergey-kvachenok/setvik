import { DISTANCE_UNIT, WEIGHT_UNIT } from '../model/constants';
import type { GivenValues } from '../model/exercise';
import {
  EXERCISE_TYPE,
  type ExerciseType,
  MEASURE,
  type MeasureName,
} from '../model/exercise-constants';
import { exactDistance, exactWeight } from './convert-measure';
import { type PlannedField, plannedFieldsOf, type Recording } from './exercise-type';
import { countedReps } from './sides';

// The main measure of an exercise (requirements 7.3 «Мера упражнения»): how strong a set is, by its type.
// «Лучший раз», the records and the graph ask it here.

/** The repetitions that double the estimated maximum. */
const REPS_THAT_DOUBLE = 30;

type Measured = GivenValues;

/**
 * The estimated maximum in kilograms: weight × (1 + repetitions / 30), with one division, so that equal
 * ones are equal numbers.
 */
const oneRepMax = (set: Measured): number | null => {
  const { weight, weightUnit } = set;
  const reps = countedReps(set);
  return weight === null || weightUnit === null || reps === null
    ? null
    : exactWeight(
        (weight * (REPS_THAT_DOUBLE + reps)) / REPS_THAT_DOUBLE,
        weightUnit,
        WEIGHT_UNIT.Kg,
      );
};

const kilometres = ({ distance, distanceUnit }: Measured): number | null =>
  distance === null || distanceUnit === null
    ? null
    : exactDistance(distance, distanceUnit, DISTANCE_UNIT.Km);

type Measure = {
  /** What a set records for it. */
  readonly needs: readonly PlannedField[];
  readonly of: (set: Measured) => number | null;
};

const MEASURES: Readonly<Record<MeasureName, Measure>> = {
  [MEASURE.EstimatedMaximum]: { needs: ['weight', 'reps'], of: oneRepMax },
  [MEASURE.SetReps]: { needs: ['reps'], of: countedReps },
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

/** The measure of the strongest of the sets; null when none of them counts. */
export const strongestOf = (exercise: Recording, sets: readonly Measured[]): number | null =>
  sets.reduce<number | null>((most, set) => {
    const measure = mainMeasureOf(exercise, set);
    return measure === null || (most !== null && most >= measure) ? most : measure;
  }, null);

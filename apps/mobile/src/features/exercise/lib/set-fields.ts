import {
  distanceIn,
  isCardio,
  isWeightAdded,
  type CardRecording,
  type PlannedField,
  plannedFieldsOf,
  type Recording,
  type SetField,
  setFieldsOf,
  type ShownIn,
  weightBoundsOf,
  weightIn,
} from '@setvik/shared/exercise';
import {
  DISTANCE_UNIT_LABEL,
  MESSAGE_KEY,
  type MessageKey,
  WEIGHT_UNIT_LABEL,
} from '@setvik/shared/i18n';
import {
  CARDIO_TIME_STEP_SEC,
  DISTANCE_MAX,
  DISTANCE_STEP,
  exerciseSettingsShape,
  type GivenValues,
  REPS_MAX,
  REPS_MIN,
  REPS_STEP,
  SET_TIME_MAX_SEC,
  SET_TIME_MIN_SEC,
  SET_TIME_STEP_SEC,
  type SideReps,
  type SetValues,
  setValuesShape,
  WEIGHT_STEP_MAX,
  WEIGHT_STEP_MIN,
  type WeightUnit,
} from '@setvik/shared/model';

import { NUMBER_KIND } from '@/lib/number-entry/number-kind';
import type { NumberRules } from '@/lib/number-entry/number-rules';

// How the numbers of a planned set and an own weight step are shown and entered (requirements 4.6).

/** The numbers of a set, planned or of a workout: only the second may have the sides apart. */
export type ShownNumbers = Pick<GivenValues, SetField>;

/** A set of a list. */
export type ListedSet = ShownNumbers & { readonly id: string };

export type SetFieldLook = {
  readonly field: SetField;
  /** The name in the open set, and over the column; both may take the `unit`. */
  readonly label: MessageKey;
  readonly column: MessageKey;
  /** The name of its unit; null: it has none. */
  readonly unit: MessageKey | null;
  readonly rules: NumberRules;
};

/** Of a set of a plan. */
export type PlannedFieldLook = SetFieldLook & {
  readonly field: PlannedField;
  /** The fields of a set that has `value` here. */
  readonly valuesOf: (value: number | null) => Partial<SetValues>;
};

const weightLook = (
  exercise: Recording,
  { weightUnit: unit, weightStep: step }: ShownIn,
): PlannedFieldLook => {
  const isAdded = isWeightAdded(exercise);
  return {
    field: 'weight',
    label: isAdded ? MESSAGE_KEY.SetAddedWeight : MESSAGE_KEY.SetWeight,
    column: isAdded ? MESSAGE_KEY.SetAddedWeightColumn : MESSAGE_KEY.SetUnitColumn,
    unit: WEIGHT_UNIT_LABEL[unit],
    rules: {
      kind: isAdded ? NUMBER_KIND.Signed : NUMBER_KIND.Decimal,
      step,
      ...weightBoundsOf(exercise, unit),
      schema: setValuesShape.weight,
    },
    valuesOf: (weight) => weightIn(weight, unit),
  };
};

const distanceLook = ({ distanceUnit: unit }: ShownIn): PlannedFieldLook => ({
  field: 'distance',
  label: MESSAGE_KEY.SetDistance,
  column: MESSAGE_KEY.SetUnitColumn,
  unit: DISTANCE_UNIT_LABEL[unit],
  rules: {
    kind: NUMBER_KIND.Decimal,
    step: DISTANCE_STEP,
    least: 0,
    most: DISTANCE_MAX[unit],
    schema: setValuesShape.distance,
  },
  valuesOf: (distance) => distanceIn(distance, unit),
});

const REPS_LOOK: PlannedFieldLook = {
  field: 'reps',
  label: MESSAGE_KEY.SetReps,
  column: MESSAGE_KEY.SetRepsColumn,
  unit: null,
  rules: {
    kind: NUMBER_KIND.Whole,
    step: REPS_STEP,
    least: REPS_MIN,
    most: REPS_MAX,
    schema: setValuesShape.reps,
  },
  valuesOf: (reps) => ({ reps }),
};

/** «Левая» and «Правая» in place of «Повторы» (requirements «5.2б»). */
const SIDE_LOOKS: Readonly<Record<keyof SideReps, SetFieldLook>> = {
  repsLeft: {
    field: 'repsLeft',
    label: MESSAGE_KEY.SetRepsLeft,
    column: MESSAGE_KEY.SetRepsLeftColumn,
    unit: REPS_LOOK.unit,
    rules: REPS_LOOK.rules,
  },
  repsRight: {
    field: 'repsRight',
    label: MESSAGE_KEY.SetRepsRight,
    column: MESSAGE_KEY.SetRepsRightColumn,
    unit: REPS_LOOK.unit,
    rules: REPS_LOOK.rules,
  },
};

const timeLook = (exercise: Recording): PlannedFieldLook => ({
  field: 'timeSec',
  label: MESSAGE_KEY.SetTime,
  column: MESSAGE_KEY.SetTimeColumn,
  unit: null,
  rules: {
    kind: NUMBER_KIND.Time,
    step: isCardio(exercise) ? CARDIO_TIME_STEP_SEC : SET_TIME_STEP_SEC,
    least: SET_TIME_MIN_SEC,
    most: SET_TIME_MAX_SEC,
    schema: setValuesShape.timeSec,
  },
  valuesOf: (timeSec) => ({ timeSec }),
});

const looksOf = (
  exercise: Recording,
  units: ShownIn,
): Readonly<Record<PlannedField, PlannedFieldLook>> => ({
  weight: weightLook(exercise, units),
  distance: distanceLook(units),
  reps: REPS_LOOK,
  timeSec: timeLook(exercise),
});

/** The numbers of a planned set of the exercise, in the order of its columns. */
export const plannedFieldLooks = (
  exercise: Recording,
  units: ShownIn,
): readonly PlannedFieldLook[] => {
  const looks = looksOf(exercise, units);
  return plannedFieldsOf(exercise).map((field) => looks[field]);
};

/** The numbers of a set of the card, in the order of its columns. */
export const setFieldLooks = (card: CardRecording, units: ShownIn): readonly SetFieldLook[] => {
  const looks = { ...looksOf(card, units), ...SIDE_LOOKS };
  return setFieldsOf(card).map((field) => looks[field]);
};

/** Whether the numbers are of a set with the sides apart. */
export const haveSides = (looks: readonly SetFieldLook[]): boolean =>
  looks.some(({ field }) => field in SIDE_LOOKS);

/**
 * The columns of a list, by the numbers of each of its sets (requirements «5.2б»): «лев · прав» only when every set has the
 * sides apart; otherwise a set with them stands in the one column of the others.
 */
export const columnsOf = (sets: readonly (readonly SetFieldLook[])[]): readonly SetFieldLook[] =>
  sets.find((looks) => !haveSides(looks)) ?? sets[0] ?? [];

/** An own weight step in `unit`, which is only typed. */
export const ownStepRules = (unit: WeightUnit): Omit<NumberRules, 'step'> => ({
  kind: NUMBER_KIND.Decimal,
  least: WEIGHT_STEP_MIN,
  most: WEIGHT_STEP_MAX[unit],
  schema: exerciseSettingsShape.ownWeightStep,
});

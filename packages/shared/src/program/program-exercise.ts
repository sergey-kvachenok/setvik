import { newExerciseSets, setsAsRecorded } from '../exercise/exercise-form';
import { EXERCISE_PART, isSame, keysOf, picked } from '../exercise/exercise-parts';
import {
  NO_WEIGHT_STEP,
  resolveSettings,
  resolveSteps,
  type SettingDefaults,
  stepInUse,
} from '../exercise/exercise-settings';
import { hasEquipment, SET_FIELDS, setFieldsOf } from '../exercise/exercise-type';
import { laidOver, type OwnPart } from '../exercise/laid-over';
import { absentFrom, recordedExercise, recordedSets } from '../exercise/recorded-form';
import type { ExerciseFields, SetValues } from '../model/exercise';
import { NO_PROGRAM_DIFFERENCES, type ProgramDifferences } from '../model/program';

// An exercise of a workout of a program: the library's, with what differs in the program over it (requirements 3.2,
// 6.3; the stored shape: model/program.ts). The two are joined and told apart only here.

/** What differs, with the sets that the exercise has of its own there; none: they are the library's. */
export type OwnInProgram<S extends SetValues = SetValues> = ProgramDifferences & {
  readonly sets: readonly S[];
};
type WithSets<S extends SetValues> = ExerciseFields & { readonly sets: readonly S[] };

/** What a row of a program says differs, and nothing else of it. */
export const differencesOf = (row: ProgramDifferences): ProgramDifferences => ({
  ...NO_PROGRAM_DIFFERENCES,
  ...picked(row, keysOf(NO_PROGRAM_DIFFERENCES)),
});

const EQUIPMENT_FIELDS = [...EXERCISE_PART.Equipment.fields, ...EXERCISE_PART.OwnEquipment.fields];

/**
 * The parts that are one difference. A step says nothing in another unit than its own (requirements 2.3), so one of the
 * program is a difference only while the exercise is in its unit: the unit may be the library's, and may change there.
 */
const ownPartsIn = (unit: string): readonly OwnPart<ProgramDifferences>[] => [
  { isOwn: ({ changesEquipment }) => changesEquipment, fields: EQUIPMENT_FIELDS },
  {
    isOwn: ({ weightStepUnit }) => weightStepUnit === unit,
    fields: keysOf(NO_WEIGHT_STEP),
  },
];

/**
 * The settings of an exercise in a program: the library's, and what differs over them. The own step and the own
 * equipment of the library are there to choose while the program uses none of its own.
 */
export const exerciseInProgram = (
  library: ExerciseFields,
  differences: ProgramDifferences,
  defaults: Pick<SettingDefaults, 'weightUnit'>,
): ExerciseFields => {
  const unit = differences.weightUnit ?? library.weightUnit ?? defaults.weightUnit;
  const made = laidOver(library, differencesOf(differences), ownPartsIn(unit));
  const { ownWeightStep } = resolveSteps({ ...library, weightUnit: unit }, defaults);
  return recordedExercise({
    ...made,
    ownEquipment: made.ownEquipment ?? library.ownEquipment,
    ...(made.weightStepUnit === unit && { ownWeightStep: made.ownWeightStep ?? ownWeightStep }),
  });
};

/** The sets of an exercise in a program: its own, all of them, or the library's. */
export const setsInProgram = <S extends SetValues>(
  library: readonly S[],
  own: readonly S[],
): readonly S[] => (own.length > 0 ? own : library);

/** The equipment in use; the name of an own one that is not is no difference. */
const equipmentInUse = ({ equipment, usesOwnEquipment, ownEquipment }: ExerciseFields) => ({
  equipment,
  usesOwnEquipment,
  ownEquipment: usesOwnEquipment ? ownEquipment : null,
});

const equipmentDifference = (
  library: ExerciseFields,
  form: ExerciseFields,
): Partial<ProgramDifferences> => {
  const [was, now] = [equipmentInUse(library), equipmentInUse(form)];
  return isSame(now, was, keysOf(now)) ? {} : { ...now, changesEquipment: true };
};

/** The step in use, when it is not the one the exercise would have with the `others` alone. */
const stepDifference = (
  library: ExerciseFields,
  others: ProgramDifferences,
  form: ExerciseFields,
  defaults: SettingDefaults,
): Partial<ProgramDifferences> => {
  const now = resolveSteps(form, defaults);
  const step = stepInUse(now);
  const without = resolveSteps(exerciseInProgram(library, others, defaults), defaults);
  if (step === stepInUse(without)) return {};
  const chosen = now.usesOwnWeightStep
    ? { ownWeightStep: step, usesOwnWeightStep: true }
    : { weightStep: step };
  return { ...chosen, weightStepUnit: now.weightUnit };
};

/** Whether anything differs, the sets too. */
export const hasDifferences = ({ sets, ...own }: OwnInProgram): boolean =>
  sets.length > 0 || !isSame(own, NO_PROGRAM_DIFFERENCES, keysOf(NO_PROGRAM_DIFFERENCES));

const VALUES = ['weightUnit', 'distanceUnit', 'timerMode', 'restSec'] as const;

/** Whether both are read as the same numbers; which set was changed by itself is not one of them. */
const isSameSets = (a: readonly SetValues[], b: readonly SetValues[]): boolean =>
  a.length === b.length &&
  a.every((set, at) => SET_FIELDS.every((field) => set[field] === b[at]?.[field]));

/**
 * What differs in a program by the form that is saved there. Two values are compared as they apply: with what an empty
 * one follows, and the sets as the exercise shows them in the program. So what equals the library's is no difference,
 * whoever wrote it there, and follows the library again.
 */
export const programDifferencesOf = <S extends SetValues>(
  library: WithSets<SetValues>,
  form: WithSets<S>,
  defaults: SettingDefaults,
): OwnInProgram<S> => {
  const [base, now] = [recordedExercise(library), recordedExercise(form)];
  const [was, is] = [resolveSettings(base, defaults), resolveSettings(now, defaults)];
  const others: ProgramDifferences = {
    ...NO_PROGRAM_DIFFERENCES,
    ...Object.fromEntries(
      VALUES.flatMap((field) => (is[field] === was[field] ? [] : [[field, is[field]]])),
    ),
    ...equipmentDifference(base, now),
  };
  const differences = { ...others, ...stepDifference(base, others, now, defaults) };
  const shown = exerciseInProgram(base, differences, defaults);
  const read = (sets: readonly SetValues[]) => setsAsRecorded(shown, sets, defaults);
  const inLibrary = library.sets.length === 0 ? newExerciseSets(() => '') : library.sets;
  return { ...differences, sets: isSameSets(read(form.sets), read(inLibrary)) ? [] : form.sets };
};

/**
 * What is left of the differences once the library has the exercise as `after` (requirements 3.2 «Тип в истории»).
 * Another type takes the sets, and what it does not have; a field that cardio records no more takes its numbers.
 */
export const differencesLeft = <S extends SetValues>(
  { sets, ...own }: OwnInProgram<S>,
  before: ExerciseFields,
  after: ExerciseFields,
): OwnInProgram<S> => {
  if (before.type !== after.type) {
    const absent = absentFrom(after);
    const kept = keysOf(own).filter((field) => !(field in absent));
    return {
      ...NO_PROGRAM_DIFFERENCES,
      ...picked<ProgramDifferences>(own, kept),
      changesEquipment: own.changesEquipment && hasEquipment(after),
      sets: [],
    };
  }
  const isLess = setFieldsOf(before).some((field) => !setFieldsOf(after).includes(field));
  return { ...own, sets: isLess ? recordedSets(after, sets) : sets };
};

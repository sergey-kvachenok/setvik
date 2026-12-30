import { areWithoutNumbers, setsAsRecorded } from '../exercise/exercise-form';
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
import { absentFrom, allowedSets, recordedExercise, recordedSets } from '../exercise/recorded-form';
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

/** What a save compares: the exercise in the library, in the program when the form was opened, and as the form has it. */
type Versions = {
  readonly library: ExerciseFields;
  readonly own: ProgramDifferences;
  readonly opened: ExerciseFields;
  readonly now: ExerciseFields;
  readonly defaults: SettingDefaults;
};

const equipmentDifference = ({
  library,
  own,
  opened,
  now,
}: Versions): Partial<ProgramDifferences> => {
  const inUse = equipmentInUse(now);
  const isAsIn = (other: ExerciseFields) => isSame(inUse, equipmentInUse(other), keysOf(inUse));
  if (isAsIn(opened)) return picked(own, [...EQUIPMENT_FIELDS, 'changesEquipment']);
  return isAsIn(library) ? {} : { ...inUse, changesEquipment: true };
};

const STEP_FIELDS = keysOf(NO_WEIGHT_STEP);

/**
 * The step. The user chose none while the form shows the one that the exercise comes to with the step of the row, in the
 * unit it had. Another one is a difference when it is not the step the exercise has with the `others` alone.
 */
const stepDifference = (
  { library, own, opened, now, defaults }: Versions,
  others: ProgramDifferences,
): Partial<ProgramDifferences> => {
  const stepsWith = (step: Partial<ProgramDifferences>) =>
    resolveSteps(exerciseInProgram(library, { ...others, ...step }, defaults), defaults);
  const steps = resolveSteps(now, defaults);
  const step = stepInUse(steps);
  const ofRow = picked<ProgramDifferences>(own, STEP_FIELDS);
  const kept = stepsWith(ofRow);
  const isUntouched =
    steps.weightUnit === resolveSteps(opened, defaults).weightUnit &&
    steps.usesOwnWeightStep === kept.usesOwnWeightStep &&
    step === stepInUse(kept);
  if (isUntouched) return ofRow;
  if (step === stepInUse(stepsWith({}))) return {};
  const chosen = steps.usesOwnWeightStep
    ? { ownWeightStep: step, usesOwnWeightStep: true }
    : { weightStep: step };
  return { ...chosen, weightStepUnit: steps.weightUnit };
};

type OtherField = (typeof EQUIPMENT_FIELDS)[number] | keyof typeof NO_WEIGHT_STEP;
/** A difference that is one field alone. */
type FieldAlone = Exclude<keyof ProgramDifferences, OtherField | 'changesEquipment'>;
const IN_PARTS: ReadonlySet<keyof ProgramDifferences> = new Set([
  ...EQUIPMENT_FIELDS,
  ...STEP_FIELDS,
  'changesEquipment',
] as const);
const FIELDS_ALONE = keysOf(NO_PROGRAM_DIFFERENCES).filter(
  (field): field is FieldAlone => !IN_PARTS.has(field),
);

/** Whether both are read as the same numbers; which set was changed by itself is not one of them. */
const isSameSets = (a: readonly SetValues[], b: readonly SetValues[]): boolean =>
  a.length === b.length &&
  a.every((set, at) => SET_FIELDS.every((field) => set[field] === b[at]?.[field]));

const fieldDifferences = ({
  library,
  own,
  opened,
  now,
  defaults,
}: Versions): Partial<ProgramDifferences> => {
  const ofLibrary = resolveSettings(library, defaults);
  const was = resolveSettings(opened, defaults);
  const is = resolveSettings(now, defaults);
  const valueOf = (field: FieldAlone) => {
    if (is[field] === was[field]) return own[field];
    return is[field] === ofLibrary[field] ? null : is[field];
  };
  return Object.fromEntries(FIELDS_ALONE.map((field) => [field, valueOf(field)]));
};

/**
 * What differs in a program once the form of it is saved. `own`: what differed when it was opened. A save changes only
 * what the user changed: a part the form still shows as it was opened keeps what its row said, though the library came to
 * the same since, and though it says nothing now, as a step in the other unit. A part that was changed to what the
 * library has is no difference, and follows it again. Values are compared as they apply: with what an empty one follows,
 * and the sets as the exercise shows them in the program. Own sets with a number the exercise may not hold, which a write
 * past the commands may leave, go out as the form has them: no save would be taken with them. The library has at least
 * one set, an empty one of none.
 */
export const programDifferencesOf = <S extends SetValues>(
  library: WithSets<SetValues>,
  own: OwnInProgram<S>,
  form: WithSets<S>,
  defaults: SettingDefaults,
): OwnInProgram<S> => {
  const base = recordedExercise(library);
  const opened = exerciseInProgram(base, own, defaults);
  const now = recordedExercise(form);
  const versions = { library: base, own, opened, now, defaults };
  const others = {
    ...NO_PROGRAM_DIFFERENCES,
    ...fieldDifferences(versions),
    ...equipmentDifference(versions),
  };
  const differences = { ...others, ...stepDifference(versions, others) };
  const shown = exerciseInProgram(base, differences, defaults);
  const read = (sets: readonly SetValues[]) => setsAsRecorded(shown, sets, defaults);
  const isAsForm = (sets: readonly SetValues[]) => isSameSets(read(form.sets), read(sets));
  if (isAsForm(setsInProgram<SetValues>(library.sets, own.sets))) {
    const isAllowed = isSameSets(own.sets, allowedSets(shown, own.sets));
    return { ...differences, sets: isAllowed ? own.sets : form.sets };
  }
  return { ...differences, sets: isAsForm(library.sets) ? [] : form.sets };
};

/** What a row may not say anew, as the exercise does not have it: each field with what it holds then. */
export const absentDifferences = (exercise: ExerciseFields): Partial<ProgramDifferences> => ({
  ...Object.fromEntries(
    Object.entries(absentFrom(exercise)).filter(([field]) => field in NO_PROGRAM_DIFFERENCES),
  ),
  ...(hasEquipment(exercise) ? {} : { changesEquipment: false }),
});

/**
 * What is left of the differences once the library has the exercise as `after` (requirements 3.2 «Тип в истории»).
 * Another type takes the sets, and what it does not have; a field that cardio records no more takes its numbers, and the
 * sets once none of them has another.
 */
export const differencesLeft = <S extends SetValues>(
  { sets, ...own }: OwnInProgram<S>,
  before: ExerciseFields,
  after: ExerciseFields,
): OwnInProgram<S> => {
  if (before.type !== after.type) {
    return { ...own, ...absentDifferences(after), sets: [] };
  }
  const isLess = setFieldsOf(before).some((field) => !setFieldsOf(after).includes(field));
  if (!isLess) return { ...own, sets };
  const left = recordedSets(after, sets);
  return { ...own, sets: areWithoutNumbers(left) ? [] : left };
};

import { z } from 'zod';

import {
  EQUIPMENT_FLAG_RULES,
  equipmentFlagShape,
  NO_TRAINING_SETTINGS,
  setRowSchemaOf,
  TRAINING_SETTINGS_RULES,
  trainingSettingsShape,
} from './exercise';
import { NAMED_EXERCISE_RULES, namedExerciseShape } from './named-exercise';
import { placeSchemaOf, uuidSchema } from './row-fields';
import { SUPERSET_MARK_RULE, supersetMarkShape } from './superset-mark';
import type { RowRule } from './table-shape/row-rules';
import { filledTextSchema } from './table-shape/scalar-domain';

// The programs of the user, the workouts of each, gone through in a circle, and the exercises of each workout
// (requirements 6). Which program is active and which workout is next are marks on their own rows, so no two rows name each other
// (decisions/data-model.md, "Which is active and which is next are marks").

/** Of the name of a program and of a workout in it (requirements 6.1). */
export const PROGRAM_NAME_MAX_LENGTH = 40;

const WRONG_PROGRAM_MESSAGE = { Name: 'wrong_program_name', Place: 'wrong_program_place' } as const;

const nameSchema = filledTextSchema(
  { maxLength: PROGRAM_NAME_MAX_LENGTH },
  WRONG_PROGRAM_MESSAGE.Name,
);
/** What a program and a workout of it have alike: a name, and a place in the list each stands in. */
const nameAndPlaceShape = {
  name: nameSchema,
  position: placeSchemaOf(WRONG_PROGRAM_MESSAGE.Place),
};

/**
 * What a program is, one of three at a time (requirements 6.1). While there is a program exactly one is active, and an
 * archived one is kept whole and only hidden.
 */
export const PROGRAM_STATUS = { Active: 'active', Idle: 'idle', Archived: 'archived' } as const;
export type ProgramStatus = (typeof PROGRAM_STATUS)[keyof typeof PROGRAM_STATUS];

/** A program: its name is as the user typed it, or as the app gave it in the language of that moment. */
export const programSchema = z.object({
  id: uuidSchema,
  ...nameAndPlaceShape,
  status: z.enum(PROGRAM_STATUS),
});
export type Program = z.infer<typeof programSchema>;

/** What says that a program is the active one, whose next workout «Сегодня» offers: the one rule of the code and the index. */
export const ACTIVE_PROGRAM = {
  field: 'status',
  is: PROGRAM_STATUS.Active,
} as const satisfies { readonly field: keyof Program; readonly is: ProgramStatus };

export const isActiveProgram = (program: Program): boolean =>
  program[ACTIVE_PROGRAM.field] === ACTIVE_PROGRAM.is;
export const isArchivedProgram = ({ status }: Program): boolean =>
  status === PROGRAM_STATUS.Archived;

/** A workout of a program; its place is in the circle of that program. */
export const programWorkoutSchema = z.object({
  id: uuidSchema,
  programId: uuidSchema,
  ...nameAndPlaceShape,
  /** «Следующая». Of the workouts of a program exactly one is. */
  isNext: z.boolean(),
  /**
   * It was done in the round of the circle that goes on. One before «Следующая» that was not is passed over, which
   * is no value of its own (roundPlacesOf).
   */
  isDoneInRound: z.boolean(),
});
export type ProgramWorkout = z.infer<typeof programWorkoutSchema>;

/**
 * What a workout of a program has in its own way of an exercise (decisions/data-model.md, "Programs store differences
 * only"). An empty field is as in the library and follows it. Only what is in use differs: an own step and an own
 * equipment that are only there to choose are the library's. What the row comes to over the library, and what differs:
 * program/program-exercise.ts.
 */
const programDifferencesShape = { ...trainingSettingsShape, ...equipmentFlagShape };
export type ProgramDifferences = z.infer<z.ZodObject<typeof programDifferencesShape>>;

export const PROGRAM_DIFFERENCES_RULES: readonly RowRule<keyof ProgramDifferences>[] = [
  ...TRAINING_SETTINGS_RULES,
  ...EQUIPMENT_FLAG_RULES,
  { when: 'ownEquipment', field: 'usesOwnEquipment', must: 'set' },
  { when: 'ownWeightStep', field: 'usesOwnWeightStep', must: 'set' },
];

/** All as in the library: an exercise that was only added to a program. */
export const NO_PROGRAM_DIFFERENCES: ProgramDifferences = {
  ...NO_TRAINING_SETTINGS,
  changesEquipment: false,
};

/** An exercise of a workout of a program: which one of the library it is, and what differs there. */
export const programExerciseSchema = z.object({
  id: uuidSchema,
  programWorkoutId: uuidSchema,
  position: placeSchemaOf(WRONG_PROGRAM_MESSAGE.Place),
  ...supersetMarkShape,
  ...namedExerciseShape,
  ...programDifferencesShape,
});
export type ProgramExercise = z.infer<typeof programExerciseSchema>;

export const PROGRAM_EXERCISE_RULES: readonly RowRule<keyof ProgramExercise>[] = [
  ...NAMED_EXERCISE_RULES,
  SUPERSET_MARK_RULE,
  ...PROGRAM_DIFFERENCES_RULES,
];

/** A set of its own that an exercise has in a program. The sets are one difference: all of them are here, or none. */
export const programExerciseSetSchema = setRowSchemaOf({ programExerciseId: uuidSchema });
export type ProgramExerciseSet = z.infer<typeof programExerciseSetSchema>;

/**
 * What a workout keeps of its start (requirements 3.2): its own name, and of the workout of a program it was started from
 * the id, which is no reference, and the name of the program as it was that day. All of it outlives the program.
 */
export const startedFromShape = {
  programWorkoutId: uuidSchema.nullable(),
  /** That of the workout of the program, or of the past workout that was repeated; null: it has none. */
  name: nameSchema.nullable(),
  programName: nameSchema.nullable(),
};
export type StartedFrom = z.infer<z.ZodObject<typeof startedFromShape>>;

/** Of a workout that was started empty. */
export const STARTED_FROM_NONE = {
  programWorkoutId: null,
  name: null,
  programName: null,
} as const satisfies StartedFrom;

/** The workout of a program is there with both names, and no program without it; the name of the workout may stand alone. */
export const STARTED_FROM_RULES: readonly RowRule<keyof StartedFrom>[] = [
  { when: 'programWorkoutId', field: 'name', must: 'set' },
  { when: 'programWorkoutId', field: 'programName', must: 'set' },
  { when: 'programName', field: 'programWorkoutId', must: 'set' },
];

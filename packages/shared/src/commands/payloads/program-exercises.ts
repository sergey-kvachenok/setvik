import { z } from 'zod';

import { exerciseEditsSchema } from '../../model/exercise-edits';
import { NAMED_EXERCISE_RULES, namedExerciseShape } from '../../model/named-exercise';
import {
  PROGRAM_DIFFERENCES_RULES,
  PROGRAM_EXERCISE_RULES,
  type ProgramExercise,
  programExerciseSchema,
  programWorkoutSchema,
} from '../../model/program';
import { keepsRowRules } from '../../model/table-shape/row-rules';
import { formSetsSchema, keepsSteps } from './exercise-form';
import { type StoredSet, storedSetsOf, storedSetsSchema } from './stored-sets';
import { joinPayloadOf, undoJoinPayloadOf } from './supersets';

const exerciseId = programExerciseSchema.shape.id;
const whichExercise = { id: exerciseId };

/** An exercise of a ready program that is taken: the id of its row, its slug and its sets there. */
export const takenExerciseSchema = z.strictObject({
  ...whichExercise,
  ...exerciseEditsSchema.pick({ exerciseSlug: true }).shape,
  sets: formSetsSchema,
});

/** AddProgramExercise: the id of the new row, the workout of a program and the exercise. */
export const addProgramExercisePayloadSchema = z
  .strictObject({
    ...programExerciseSchema.pick({ id: true, programWorkoutId: true }).shape,
    ...namedExerciseShape,
  })
  .superRefine(keepsRowRules(NAMED_EXERCISE_RULES));

/** ReplaceProgramExercise: which row goes, the id of the new one, its exercise and the sets of its own (setsOfReplaced). */
export const replaceProgramExercisePayloadSchema = z
  .strictObject({
    ...whichExercise,
    ...namedExerciseShape,
    replacedId: exerciseId,
    sets: formSetsSchema,
  })
  .superRefine(keepsRowRules(NAMED_EXERCISE_RULES));

/** RemoveProgramExercise: which row. */
export const removeProgramExercisePayloadSchema = z.strictObject(whichExercise);

/**
 * SaveProgramExercise: which row, all that differs there from the library, and the sets of its own, none of them when
 * they are the library's (programDifferencesOf). What depends on the exercise is checked by the applier.
 */
export const saveProgramExercisePayloadSchema = z
  .strictObject({
    ...programExerciseSchema.omit({
      programWorkoutId: true,
      position: true,
      isWithPrevious: true,
      exerciseSlug: true,
      exerciseId: true,
    }).shape,
    sets: formSetsSchema,
  })
  .superRefine(keepsRowRules(PROGRAM_DIFFERENCES_RULES))
  .superRefine(keepsSteps);

/** An exercise of a program as it is stored, with the sets of its own. */
const storedProgramExerciseSchema = z
  .strictObject({ ...programExerciseSchema.shape, sets: storedSetsSchema })
  .superRefine(keepsRowRules(PROGRAM_EXERCISE_RULES));
export type StoredProgramExercise = z.infer<typeof storedProgramExerciseSchema>;
export const storedProgramExercisesSchema = z.array(storedProgramExerciseSchema);
/** Of a payload with such rows, when one of them is of a workout it does not bring back. */
export const WRONG_WORKOUT_MESSAGE = 'wrong_program_workout';

export const storedProgramExerciseOf = (
  exercise: ProgramExercise,
  sets: readonly StoredSet[],
): StoredProgramExercise => ({
  ...programExerciseSchema.parse(exercise),
  sets: storedSetsOf(sets),
});

/** RestoreProgramExercise: a row as it was stored, the one that came instead of it and the superset it was in. */
export const restoreProgramExercisePayloadSchema = z.strictObject({
  exercise: storedProgramExerciseSchema,
  replacedById: exerciseId.nullable(),
  superset: z.array(exerciseId),
});

/** OrderProgramExercises: which workout of a program, and every exercise of it, in the new order. */
export const orderProgramExercisesPayloadSchema = z.strictObject({
  programWorkoutId: programWorkoutSchema.shape.id,
  order: z.array(exerciseId),
});

/** JoinProgramSuperset, its «Отменить», and LeaveProgramSuperset. */
export const joinProgramSupersetPayloadSchema = joinPayloadOf(exerciseId);
export const undoJoinProgramSupersetPayloadSchema = undoJoinPayloadOf(
  exerciseId,
  programExerciseSchema.shape.position,
);
export const leaveProgramSupersetPayloadSchema = z.strictObject(whichExercise);

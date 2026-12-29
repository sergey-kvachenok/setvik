import { z } from 'zod';

import { NAMED_EXERCISE_RULES, namedExerciseShape } from '../../model/named-exercise';
import {
  PROGRAM_EXERCISE_RULES,
  type ProgramExercise,
  programExerciseSchema,
  programWorkoutSchema,
} from '../../model/program';
import { keepsRowRules } from '../../model/table-shape/row-rules';
import { joinPayloadOf, undoJoinPayloadOf } from './supersets';

const exerciseId = programExerciseSchema.shape.id;
const whichExercise = { id: exerciseId };

/** AddProgramExercise: the id of the new row, the workout of a program and the exercise. */
export const addProgramExercisePayloadSchema = z
  .strictObject({
    ...programExerciseSchema.pick({ id: true, programWorkoutId: true }).shape,
    ...namedExerciseShape,
  })
  .superRefine(keepsRowRules(NAMED_EXERCISE_RULES));

/** ReplaceProgramExercise: which row goes, the id of the new one and its exercise. */
export const replaceProgramExercisePayloadSchema = z
  .strictObject({ ...whichExercise, ...namedExerciseShape, replacedId: exerciseId })
  .superRefine(keepsRowRules(NAMED_EXERCISE_RULES));

/** RemoveProgramExercise: which row. */
export const removeProgramExercisePayloadSchema = z.strictObject(whichExercise);

/** An exercise of a program as it is stored. */
const storedProgramExerciseSchema = z
  .strictObject(programExerciseSchema.shape)
  .superRefine(keepsRowRules(PROGRAM_EXERCISE_RULES));
export const storedProgramExercisesSchema = z.array(storedProgramExerciseSchema);
/** Of a payload with such rows, when one of them is of a workout it does not bring back. */
export const WRONG_WORKOUT_MESSAGE = 'wrong_program_workout';

export const storedProgramExercisesOf = (
  exercises: readonly ProgramExercise[],
): z.infer<typeof storedProgramExercisesSchema> =>
  exercises.map((exercise) => programExerciseSchema.parse(exercise));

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

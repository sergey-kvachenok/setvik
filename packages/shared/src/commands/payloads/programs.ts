import { z } from 'zod';

import { type ProgramExercise, programSchema, programWorkoutSchema } from '../../model/program';
import { storedProgramExercisesOf, storedProgramExercisesSchema } from './program-exercises';

/** CreateProgram: the new program, and its first workout, which is its next one. */
export const createProgramPayloadSchema = z.strictObject({
  ...programSchema.pick({ id: true, name: true }).shape,
  workout: z.strictObject(programWorkoutSchema.pick({ id: true, name: true }).shape),
});

/** RenameProgram: which program, and its new name. */
export const renameProgramPayloadSchema = z.strictObject(
  programSchema.pick({ id: true, name: true }).shape,
);

const whichProgram = programSchema.pick({ id: true }).shape;

/** ActivateProgram: which program. */
export const activateProgramPayloadSchema = z.strictObject(whichProgram);

/** DeleteProgram: which program. */
export const deleteProgramPayloadSchema = z.strictObject(whichProgram);

const storedWorkoutSchema = programWorkoutSchema.omit({ programId: true });

const WRONG_WORKOUT_MESSAGE = 'wrong_program_workout';

/** RestoreProgram: a program with its workouts and their exercises, as they were stored. */
export const restoreProgramPayloadSchema = z
  .strictObject({
    ...programSchema.shape,
    workouts: z.array(z.strictObject(storedWorkoutSchema.shape)),
    exercises: storedProgramExercisesSchema,
  })
  .refine(
    ({ workouts, exercises }) =>
      exercises.every(({ programWorkoutId }) => workouts.some(({ id }) => id === programWorkoutId)),
    { error: WRONG_WORKOUT_MESSAGE },
  );

/** The payload that brings a program back. */
export const restoreProgramPayloadOf = (
  program: z.input<typeof programSchema>,
  workouts: readonly z.input<typeof programWorkoutSchema>[],
  exercises: readonly ProgramExercise[],
): z.infer<typeof restoreProgramPayloadSchema> => ({
  ...programSchema.parse(program),
  workouts: workouts.map((workout) => storedWorkoutSchema.parse(workout)),
  exercises: storedProgramExercisesOf(exercises),
});

/** AddProgramWorkout: a new empty workout, and of which program it is. */
export const addProgramWorkoutPayloadSchema = z.strictObject(
  programWorkoutSchema.pick({ id: true, programId: true, name: true }).shape,
);

/** OrderProgramWorkouts: which program, and every workout of it, in the new order. */
export const orderProgramWorkoutsPayloadSchema = z.strictObject({
  programId: programSchema.shape.id,
  order: z.array(programWorkoutSchema.shape.id),
});

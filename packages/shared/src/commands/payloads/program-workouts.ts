import { z } from 'zod';

import { type ProgramExercise, programSchema, programWorkoutSchema } from '../../model/program';
import { storedProgramExercisesOf, storedProgramExercisesSchema } from './program-exercises';

/** AddProgramWorkout: a new empty workout, and of which program it is. */
export const addProgramWorkoutPayloadSchema = z.strictObject(
  programWorkoutSchema.pick({ id: true, programId: true, name: true }).shape,
);

/** OrderProgramWorkouts: which program, and every workout of it, in the new order. */
export const orderProgramWorkoutsPayloadSchema = z.strictObject({
  programId: programSchema.shape.id,
  order: z.array(programWorkoutSchema.shape.id),
});

const whichWorkout = programWorkoutSchema.pick({ id: true }).shape;

/** RenameProgramWorkout: which workout, and its new name. */
export const renameProgramWorkoutPayloadSchema = z.strictObject(
  programWorkoutSchema.pick({ id: true, name: true }).shape,
);

/** MakeProgramWorkoutNext: which workout. */
export const makeProgramWorkoutNextPayloadSchema = z.strictObject(whichWorkout);

/** DeleteProgramWorkout: which workout. */
export const deleteProgramWorkoutPayloadSchema = z.strictObject(whichWorkout);

const WRONG_WORKOUT_MESSAGE = 'wrong_program_workout';

/**
 * RestoreProgramWorkout: a workout of a program with its exercises, as they were stored, and which one became the
 * next in its place; null: it was not the next one.
 */
export const restoreProgramWorkoutPayloadSchema = z
  .strictObject({
    ...programWorkoutSchema.shape,
    exercises: storedProgramExercisesSchema,
    nextId: programWorkoutSchema.shape.id.nullable(),
  })
  .refine(
    ({ id, exercises }) => exercises.every(({ programWorkoutId }) => programWorkoutId === id),
    { error: WRONG_WORKOUT_MESSAGE },
  );

/** The payload that brings a workout of a program back. */
export const restoreProgramWorkoutPayloadOf = (
  workout: z.input<typeof programWorkoutSchema>,
  exercises: readonly ProgramExercise[],
  nextId: string | null,
): z.infer<typeof restoreProgramWorkoutPayloadSchema> => ({
  ...programWorkoutSchema.parse(workout),
  exercises: storedProgramExercisesOf(exercises),
  nextId,
});

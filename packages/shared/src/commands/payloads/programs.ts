import { z } from 'zod';

import { programSchema, programWorkoutSchema } from '../../model/program';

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

/** RestoreProgram: a program with its workouts, as they were stored. */
export const restoreProgramPayloadSchema = z.strictObject({
  ...programSchema.shape,
  workouts: z.array(z.strictObject(storedWorkoutSchema.shape)),
});

/** The payload that brings a program back. */
export const restoreProgramPayloadOf = (
  program: z.input<typeof programSchema>,
  workouts: readonly z.input<typeof programWorkoutSchema>[],
): z.infer<typeof restoreProgramPayloadSchema> => ({
  ...programSchema.parse(program),
  workouts: workouts.map((workout) => storedWorkoutSchema.parse(workout)),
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

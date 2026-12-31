import { z } from 'zod';

import { programSchema, programWorkoutSchema } from '../../model/program';
import {
  type StoredProgramExercise,
  storedProgramExercisesSchema,
  takenExerciseSchema,
  WRONG_WORKOUT_MESSAGE,
} from './program-exercises';

const newProgram = programSchema.pick({ id: true, name: true }).shape;
const newWorkout = programWorkoutSchema.pick({ id: true, name: true }).shape;

/** CreateProgram: the new program, and its first workout, which is its next one. */
export const createProgramPayloadSchema = z.strictObject({
  ...newProgram,
  workout: z.strictObject(newWorkout),
});

/**
 * TakeReadyProgram: the new program, its workouts and the exercises of each, all of the catalog, in their order, with the
 * sets of their own; none: they are the library's.
 */
export const takeReadyProgramPayloadSchema = z.strictObject({
  ...newProgram,
  workouts: z
    .array(z.strictObject({ ...newWorkout, exercises: z.array(takenExerciseSchema).min(1) }))
    .min(1),
});

/** UndoTakeReadyProgram: the program that was taken, and the one that was active before it; null: there was none. */
export const undoTakeReadyProgramPayloadSchema = z.strictObject({
  ...programSchema.pick({ id: true }).shape,
  activeId: programSchema.shape.id.nullable(),
});

/** RenameProgram: which program, and its new name. */
export const renameProgramPayloadSchema = z.strictObject(
  programSchema.pick({ id: true, name: true }).shape,
);

const whichProgram = programSchema.pick({ id: true }).shape;

/** ActivateProgram: which program. */
export const activateProgramPayloadSchema = z.strictObject(whichProgram);

/** ArchiveProgram: which program. */
export const archiveProgramPayloadSchema = z.strictObject(whichProgram);

/**
 * UnarchiveProgram: which program, and for the «Отменить» of its archiving which one became active in its place; null: none
 * did, or the user brings it back from the archive.
 */
export const unarchiveProgramPayloadSchema = z.strictObject({
  ...whichProgram,
  activeId: programSchema.shape.id.nullable(),
});

/** DeleteProgram: which program. */
export const deleteProgramPayloadSchema = z.strictObject(whichProgram);

const storedWorkoutSchema = programWorkoutSchema.omit({ programId: true });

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
  exercises: readonly StoredProgramExercise[],
): z.infer<typeof restoreProgramPayloadSchema> => ({
  ...programSchema.parse(program),
  workouts: workouts.map((workout) => storedWorkoutSchema.parse(workout)),
  exercises: [...exercises],
});

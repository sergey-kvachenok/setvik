import { z } from 'zod';

import { EXERCISE_RULES, exerciseSchema } from '../../model/exercise';
import { keepsRowRules } from '../../model/table-shape/row-rules';
import { exerciseFormPayloadSchema } from './exercise-form';
import { type StoredProgramExercise, storedProgramExercisesSchema } from './program-exercises';
import { type StoredSet, storedSetsOf, storedSetsSchema } from './stored-sets';

/**
 * UndoSaveExercise: an own exercise, its sets and the places in programs that lost something, as they were stored
 * before the save, and `saved`, the form that was saved over them.
 */
export const undoSaveExercisePayloadSchema = z
  .strictObject({
    ...exerciseSchema.shape,
    sets: storedSetsSchema,
    places: storedProgramExercisesSchema,
    saved: exerciseFormPayloadSchema,
  })
  .superRefine(keepsRowRules(EXERCISE_RULES));

type Undone = {
  readonly places: readonly StoredProgramExercise[];
  readonly saved: z.infer<typeof exerciseFormPayloadSchema>;
};

/** The payload that brings the stored rows back. */
export const undoSaveExercisePayloadOf = (
  exercise: z.input<typeof exerciseSchema>,
  sets: readonly StoredSet[],
  { places, saved }: Undone,
): z.infer<typeof undoSaveExercisePayloadSchema> => ({
  ...exerciseSchema.parse(exercise),
  sets: storedSetsOf(sets),
  places: [...places],
  saved,
});

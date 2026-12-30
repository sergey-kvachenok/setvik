import { z } from 'zod';

import { EXERCISE_RULES, exerciseSchema } from '../../model/exercise';
import { keepsRowRules } from '../../model/table-shape/row-rules';
import { exerciseFormPayloadSchema } from './exercise-form';
import {
  type StoredWithPlaces,
  storedWithPlacesOf,
  storedWithPlacesShape,
} from './stored-with-places';

/**
 * UndoSaveExercise: an own exercise, its sets and every place in programs, as they were stored before the save,
 * and `saved`, the form that was saved over them.
 */
export const undoSaveExercisePayloadSchema = z
  .strictObject({
    ...exerciseSchema.shape,
    ...storedWithPlacesShape,
    saved: exerciseFormPayloadSchema,
  })
  .superRefine(keepsRowRules(EXERCISE_RULES));

/** The payload that brings the stored rows back. */
export const undoSaveExercisePayloadOf = (
  exercise: z.input<typeof exerciseSchema>,
  stored: StoredWithPlaces,
  saved: z.infer<typeof exerciseFormPayloadSchema>,
): z.infer<typeof undoSaveExercisePayloadSchema> => ({
  ...exerciseSchema.parse(exercise),
  ...storedWithPlacesOf(stored),
  saved,
});

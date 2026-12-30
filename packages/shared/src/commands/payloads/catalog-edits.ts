import { z } from 'zod';

import { CATALOG_EDITS_RULES, exerciseEditsSchema } from '../../model/exercise-edits';
import { keepsRowRules } from '../../model/table-shape/row-rules';
import { formSetsSchema, keepsSteps } from './exercise-form';
import { type StoredProgramExercise, storedProgramExercisesSchema } from './program-exercises';
import { type StoredSet, storedSetsOf, storedSetsSchema } from './stored-sets';

/**
 * SaveCatalogExercise: all the edits of a catalog exercise with the sets the
 * user gave it, none of them when the sets are not edited (catalogEditsOf). What depends on what the
 * catalog says is checked by the applier.
 */
export const catalogEditsPayloadSchema = z
  .strictObject({ ...exerciseEditsSchema.shape, sets: formSetsSchema })
  .superRefine(keepsRowRules(CATALOG_EDITS_RULES))
  .superRefine(keepsSteps);

/**
 * RestoreCatalogExercise: the edits, their sets and the places in programs that lost something, as they were stored;
 * `saved`: the save that is undone, null of a reset.
 */
export const restoreCatalogExercisePayloadSchema = z
  .strictObject({
    ...exerciseEditsSchema.shape,
    sets: storedSetsSchema,
    places: storedProgramExercisesSchema,
    saved: catalogEditsPayloadSchema.nullable(),
  })
  .superRefine(keepsRowRules(CATALOG_EDITS_RULES));

type Undone = {
  readonly places: readonly StoredProgramExercise[];
  readonly saved: z.infer<typeof catalogEditsPayloadSchema> | null;
};

/** The payload that brings the stored rows back. */
export const restoreCatalogExercisePayloadOf = (
  edits: z.input<typeof exerciseEditsSchema>,
  sets: readonly StoredSet[],
  { places, saved }: Undone,
): z.infer<typeof restoreCatalogExercisePayloadSchema> => ({
  ...exerciseEditsSchema.parse(edits),
  sets: storedSetsOf(sets),
  places: [...places],
  saved,
});

/** ResetCatalogExercise: which one. */
export const resetCatalogExercisePayloadSchema = z.strictObject(
  exerciseEditsSchema.pick({ exerciseSlug: true }).shape,
);

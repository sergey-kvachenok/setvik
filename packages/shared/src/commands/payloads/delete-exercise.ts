import { z } from 'zod';

import type { CurrentRest } from '../../model/current-rest';
import { exerciseSchema, EXERCISE_RULES } from '../../model/exercise';
import { keepsRowRules } from '../../model/table-shape/row-rules';
import { storedRestSchema } from './rest';
import { type StoredSet, storedSetsOf, storedSetsSchema } from './stored-sets';
import { type StoredCard, storedCardsSchema } from './workout';

/** DeleteExercise: which of the user's own. */
export const deleteExercisePayloadSchema = z.strictObject(exerciseSchema.pick({ id: true }).shape);

const WRONG_REST_MESSAGE = 'rest_of_another_card';

/**
 * RestoreExercise: an own exercise, its sets, its cards in the running workout and the rest that followed
 * a set of them, as they were stored.
 */
export const restoreExercisePayloadSchema = z
  .strictObject({
    ...exerciseSchema.shape,
    sets: storedSetsSchema,
    cards: storedCardsSchema,
    rest: storedRestSchema,
  })
  .superRefine(keepsRowRules(EXERCISE_RULES))
  .refine(
    ({ cards, rest }) =>
      rest === null || cards.some(({ sets }) => sets.some(({ id }) => id === rest.setId)),
    { error: WRONG_REST_MESSAGE },
  );

/** The payload that brings the stored rows back. */
export const restoreExercisePayloadOf = (
  exercise: z.input<typeof exerciseSchema>,
  sets: readonly StoredSet[],
  cards: readonly StoredCard[],
  rest: CurrentRest | null,
): z.infer<typeof restoreExercisePayloadSchema> => ({
  ...exerciseSchema.parse(exercise),
  sets: storedSetsOf(sets),
  cards: [...cards],
  rest,
});

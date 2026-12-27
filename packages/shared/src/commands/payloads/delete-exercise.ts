import { z } from 'zod';

import { exerciseSchema, EXERCISE_RULES } from '../../model/exercise';
import { keepsRowRules } from '../../model/table-shape/row-rules';
import { type StoredSet, storedSetsOf, storedSetsSchema } from './stored-sets';
import { isOfSets, type StoredTimers, storedTimersShape, WRONG_TIMER_MESSAGE } from './timers';
import { type StoredCard, storedCardsSchema } from './workout';

/** DeleteExercise: which of the user's own. */
export const deleteExercisePayloadSchema = z.strictObject(exerciseSchema.pick({ id: true }).shape);

/**
 * RestoreExercise: an own exercise, its sets, its cards in the running workout and the timer and the
 * ended rest of a set of them, as they were stored.
 */
export const restoreExercisePayloadSchema = z
  .strictObject({
    ...exerciseSchema.shape,
    sets: storedSetsSchema,
    cards: storedCardsSchema,
    ...storedTimersShape,
  })
  .superRefine(keepsRowRules(EXERCISE_RULES))
  .refine(
    (payload) =>
      isOfSets(
        payload,
        payload.cards.flatMap(({ sets }) => sets),
      ),
    { error: WRONG_TIMER_MESSAGE },
  );

/** The payload that brings the stored rows back. */
export const restoreExercisePayloadOf = (
  exercise: z.input<typeof exerciseSchema>,
  sets: readonly StoredSet[],
  cards: readonly StoredCard[],
  timers: StoredTimers,
): z.infer<typeof restoreExercisePayloadSchema> => ({
  ...exerciseSchema.parse(exercise),
  sets: storedSetsOf(sets),
  cards: [...cards],
  ...timers,
});

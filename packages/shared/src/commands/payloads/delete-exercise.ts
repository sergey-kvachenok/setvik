import { z } from 'zod';

import { exerciseSchema, EXERCISE_RULES } from '../../model/exercise';
import { keepsRowRules } from '../../model/table-shape/row-rules';
import {
  type StoredWithPlaces,
  storedWithPlacesOf,
  storedWithPlacesShape,
} from './stored-with-places';
import { isOfSets, type StoredTimers, storedTimersShape, WRONG_TIMER_MESSAGE } from './timers';
import { supersetSchema } from './supersets';
import { type StoredCard, storedCardsSchema } from './workout';

/** DeleteExercise: which of the user's own. */
export const deleteExercisePayloadSchema = z.strictObject(exerciseSchema.pick({ id: true }).shape);

/**
 * RestoreExercise: an own exercise, its sets, its cards in the running workout, the timer and the ended rest of a
 * set of them and its places in the programs, as they were stored.
 */
export const restoreExercisePayloadSchema = z
  .strictObject({
    ...exerciseSchema.shape,
    ...storedWithPlacesShape,
    cards: storedCardsSchema,
    /** The supersets the cards and the places were in. */
    supersets: z.array(supersetSchema),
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

type Stands = {
  readonly cards: readonly StoredCard[];
  readonly supersets: readonly (readonly string[])[];
};

/** The payload that brings the stored rows back. */
export const restoreExercisePayloadOf = (
  exercise: z.input<typeof exerciseSchema>,
  stored: StoredWithPlaces,
  { cards, supersets }: Stands,
  timers: StoredTimers,
): z.infer<typeof restoreExercisePayloadSchema> => ({
  ...exerciseSchema.parse(exercise),
  ...storedWithPlacesOf(stored),
  cards: [...cards],
  supersets: supersets.map((ids) => [...ids]),
  ...timers,
});

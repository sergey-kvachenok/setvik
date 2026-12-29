import { z } from 'zod';

import { exerciseSchema, EXERCISE_RULES } from '../../model/exercise';
import type { ProgramExercise } from '../../model/program';
import { keepsRowRules } from '../../model/table-shape/row-rules';
import { type StoredSet, storedSetsOf, storedSetsSchema } from './stored-sets';
import { isOfSets, type StoredTimers, storedTimersShape, WRONG_TIMER_MESSAGE } from './timers';
import { storedProgramExercisesOf, storedProgramExercisesSchema } from './program-exercises';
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
    sets: storedSetsSchema,
    cards: storedCardsSchema,
    places: storedProgramExercisesSchema,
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
  readonly places: readonly ProgramExercise[];
  readonly supersets: readonly (readonly string[])[];
};

/** The payload that brings the stored rows back. */
export const restoreExercisePayloadOf = (
  exercise: z.input<typeof exerciseSchema>,
  sets: readonly StoredSet[],
  { cards, places, supersets }: Stands,
  timers: StoredTimers,
): z.infer<typeof restoreExercisePayloadSchema> => ({
  ...exerciseSchema.parse(exercise),
  sets: storedSetsOf(sets),
  cards: [...cards],
  places: storedProgramExercisesOf(places),
  supersets: supersets.map((ids) => [...ids]),
  ...timers,
});

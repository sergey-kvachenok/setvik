import { newExerciseSets } from '../../exercise/exercise-form';
import type { ExerciseFields, PlannedSet } from '../../model/exercise';
import { exerciseFormPayloadSchema } from '../payloads/exercise-form';

/**
 * Whether what the differences of a row make of an exercise could be the form of an own one: those of the user's edits
 * of a catalog exercise, and those of a program. Without `sets` of its own it is asked of the rest.
 */
export const isForm = (
  exercise: ExerciseFields,
  { id, sets }: { readonly id: string; readonly sets: readonly PlannedSet[] },
): boolean =>
  exerciseFormPayloadSchema.safeParse({
    ...exercise,
    id,
    sets: sets.length === 0 ? newExerciseSets(() => id) : sets,
  }).success;

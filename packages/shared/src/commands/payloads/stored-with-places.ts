import { type StoredProgramExercise, storedProgramExercisesSchema } from './program-exercises';
import { type StoredSet, storedSetsOf, storedSetsSchema } from './stored-sets';

/** What an exercise of the library is brought back with: its sets and its places in the programs, as they were stored. */
export const storedWithPlacesShape = {
  sets: storedSetsSchema,
  places: storedProgramExercisesSchema,
};
export type StoredWithPlaces = {
  readonly sets: readonly StoredSet[];
  readonly places: readonly StoredProgramExercise[];
};

/** The same of the rows, without what they are of. */
export const storedWithPlacesOf = ({ sets, places }: StoredWithPlaces) => ({
  sets: storedSetsOf(sets),
  places: [...places],
});

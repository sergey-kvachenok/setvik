import { isSame, keysOf } from '../../exercise/exercise-parts';
import type { ExerciseFields } from '../../model/exercise';
import { differencesLeft, differencesOf, type OwnInProgram } from '../../program/program-exercise';
import type { StoredProgramExercise } from '../payloads/program-exercises';
import type { StoredSet } from '../payloads/stored-sets';
import { programExerciseWritten, storedInPrograms } from './program-exercises';
import type { ReadModel } from './read-model';
import type { RowChange } from './row-change';

// What a change of an exercise in the library writes to the programs it stands in (requirements 3.2 «Тип в истории»;
// owner, 29 Dec 2026): only what the exercise does not have any more goes. Everything else follows the library by being
// read from it, and is written nowhere.

/** The exercise as the library had it, and as it has it now. */
type Change = { readonly before: ExerciseFields; readonly after: ExerciseFields };
type Own = OwnInProgram<StoredSet>;

const ownOf = (place: StoredProgramExercise): Own => ({
  ...differencesOf(place),
  sets: place.sets,
});

const isSameOwn = (a: Own, b: Own): boolean =>
  isSame(a, b, keysOf(differencesOf(a))) &&
  a.sets.length === b.sets.length &&
  a.sets.every((set, at) => {
    const other = b.sets[at];
    return other !== undefined && isSame(set, other, keysOf(set));
  });

const leftOf = (place: StoredProgramExercise, { before, after }: Change): Own =>
  differencesLeft(ownOf(place), before, after);

/** Every place of the exercise of `key` in the programs, with what `next` says differs there from then on. */
const written = (
  model: ReadModel,
  key: string,
  next: (place: StoredProgramExercise) => Own,
): {
  readonly changes: readonly RowChange[];
  readonly changed: readonly StoredProgramExercise[];
} => {
  const changed = storedInPrograms(model, model.getPlacesInPrograms(key)).filter(
    (place) => !isSameOwn(ownOf(place), next(place)),
  );
  return {
    changed,
    changes: changed.flatMap((place) => programExerciseWritten(place, next(place))),
  };
};

/** The programs after a change of the exercise; `changed`: the places that lost something, as they were. */
export const placesFollowing = (model: ReadModel, key: string, change: Change) =>
  written(model, key, (place) => leftOf(place, change));

/**
 * The «Отменить» of that change. A place that is as the change left it is as it was before; one the user set since
 * keeps what they chose there, but for what the exercise does not have again; one that is gone stays so.
 */
export const placesGivenBack = (
  model: ReadModel,
  key: string,
  { before, after }: Change,
  places: readonly StoredProgramExercise[],
): readonly RowChange[] =>
  written(model, key, (place) => {
    const was = places.find(({ id }) => id === place.id);
    return was !== undefined && isSameOwn(ownOf(place), leftOf(was, { before, after }))
      ? ownOf(was)
      : leftOf(place, { before: after, after: before });
  }).changes;

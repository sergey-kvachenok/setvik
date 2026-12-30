import type { ExerciseFields } from '../../model/exercise';
import { differencesLeft } from '../../program/differences-left';
import type { StoredProgramExercise } from '../payloads/program-exercises';
import {
  isSameOwn,
  type Own,
  ownOf,
  programExerciseWritten,
  storedInPrograms,
} from './program-exercises';
import type { ReadModel } from './read-model';
import type { RowChange } from './row-change';

// What a change of an exercise in the library writes to the programs it stands in (requirements 3.2 «Тип в истории»;
// owner, 29 Dec 2026): only what the exercise does not have any more goes. Everything else follows the library by being
// read from it, and is written nowhere.

/** The exercise as the library had it, and as it has it now. */
type Change = { readonly before: ExerciseFields; readonly after: ExerciseFields };
const leftOf = (place: StoredProgramExercise, { before, after }: Change): Own =>
  differencesLeft(ownOf(place), before, after);

/** Every place of the exercise of `key` in the programs, as it is stored. */
const placesOf = (model: ReadModel, key: string): readonly StoredProgramExercise[] =>
  storedInPrograms(model, model.getPlacesInPrograms(key));

/** The places with what `next` says differs there from then on; one where that is the same is not written. */
const written = (
  places: readonly StoredProgramExercise[],
  next: (place: StoredProgramExercise) => Own,
): readonly RowChange[] => places.flatMap((place) => programExerciseWritten(place, next(place)));

type Following = {
  /** What the programs lose. */
  readonly changes: readonly RowChange[];
  /** Every place as it was, for the «Отменить»: one that lost nothing too, or it could not tell it from a changed one. */
  readonly places: readonly StoredProgramExercise[];
};

/** The programs after a change of the exercise. */
export const placesFollowing = (model: ReadModel, key: string, change: Change): Following => {
  const places = placesOf(model, key);
  return { places, changes: written(places, (place) => leftOf(place, change)) };
};

/** Whether a save has an «Отменить» (requirements 4.7): only one that took something from a program. */
export const isSaveUndoable = ({ changes }: Following): boolean => changes.length > 0;

/**
 * The «Отменить» of that change; `places`: as it found them. One that is as the change left it is as it was before; one
 * the user set since keeps what they chose there, but for what the exercise does not have again; one that is gone stays
 * so.
 */
export const placesGivenBack = (
  model: ReadModel,
  key: string,
  { before, after }: Change,
  places: readonly StoredProgramExercise[],
): readonly RowChange[] =>
  written(placesOf(model, key), (place) => {
    const was = places.find(({ id }) => id === place.id);
    return was !== undefined && isSameOwn(ownOf(place), leftOf(was, { before, after }))
      ? ownOf(was)
      : leftOf(place, { before: after, after: before });
  });

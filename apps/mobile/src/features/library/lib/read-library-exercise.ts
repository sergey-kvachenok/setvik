import { FALLBACK_LOCALE } from '@setvik/shared/model';

import type { AppState } from '@/lib/store/app-state';
import { readShownCatalog } from '@/lib/store/use-app-store';

import { exerciseIn, type LibraryExercise } from './library';

/**
 * An exercise of the library at the moment of a gesture; its name is in no chosen language. It throws
 * when the catalog is not read or the exercise is not there: nothing is known of it then, and nothing is written.
 */
export const readLibraryExercise = (state: AppState, id: string): LibraryExercise => {
  const exercise = exerciseIn(readShownCatalog() ?? [], state, id, FALLBACK_LOCALE);
  if (exercise === undefined) throw new Error(`the screen does not know the exercise ${id}`);
  return exercise;
};

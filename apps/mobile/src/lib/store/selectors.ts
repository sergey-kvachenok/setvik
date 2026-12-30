import { exerciseKeyOf, type NamedExercise, namedExerciseOf } from '@setvik/shared/model';
import { type ProgramWith, programsWith } from '@setvik/shared/program';
import { doneCount, isCardOfOwn } from '@setvik/shared/workout';

import type { AppState } from './app-state';

// Selectors return slices of the state or primitives, so the result is referentially stable
// while its inputs are unchanged (store writes share unchanged objects).

/** Whether the rows of the phone are read; it always has the settings, and all are read at once. */
export const selectIsRead = (state: AppState): boolean => state.settings !== null;
export const selectSettings = (state: AppState) => state.settings;
/** The user's own exercises by id. */
export const selectOwnExercises = (state: AppState) => state.exercises;
/** How a row names the exercise of the library with this id. */
export const readNamedExercise = (state: AppState, id: string): NamedExercise =>
  namedExerciseOf(id, id in selectOwnExercises(state));
export const selectLocale = (state: AppState) => state.settings?.locale;

/** The user's edit of the exercise of the catalog. */
export const selectCatalogEdit = (
  state: AppState,
  slug: string,
): AppState['exerciseEdits'][string] | undefined =>
  Object.values(state.exerciseEdits).find(({ exerciseSlug }) => exerciseSlug === slug);

/** The sets of an own exercise, in their order; a new list each time, for a gesture or a screen that opens. */
export const readOwnSets = (state: AppState, id: string) =>
  (state.exerciseSetIds[id] ?? []).flatMap((setId) => state.exerciseSets[setId] ?? []);

/** The sets the user gave an exercise of the catalog, the same way; none without an edit. */
export const readCatalogEditSets = (state: AppState, slug: string) =>
  (state.exerciseEditSetIds[selectCatalogEdit(state, slug)?.id ?? ''] ?? []).flatMap(
    (setId) => state.exerciseEditSets[setId] ?? [],
  );

/** The sets the library has of an exercise of either kind, by its id there; none that the user gave it. */
export const readLibrarySets = (state: AppState, key: string) =>
  key in selectOwnExercises(state) ? readOwnSets(state, key) : readCatalogEditSets(state, key);

export const selectRunningWorkout = (state: AppState) => state.runningWorkout;

/**
 * How many done sets of the user's own exercise go from the running workout when it is deleted; null: the
 * exercise is not in it.
 */
export const selectDoneInRunning = (state: AppState, exerciseId: string): number | null => {
  const cards = Object.values(state.workoutExercises).filter(isCardOfOwn(exerciseId));
  if (cards.length === 0) return null;
  const ids = new Set(cards.map(({ id }) => id));
  return doneCount(
    Object.values(state.workoutSets).filter(({ workoutExerciseId }) => ids.has(workoutExerciseId)),
  );
};

/** The programs with the exercise that the library has under `key`; a new list each time. */
export const readProgramsWith = (state: AppState, key: string): readonly ProgramWith[] =>
  programsWith(
    Object.values(state.programExercises).filter((row) => exerciseKeyOf(row) === key),
    Object.values(state.programWorkouts),
    Object.values(state.programs),
  );

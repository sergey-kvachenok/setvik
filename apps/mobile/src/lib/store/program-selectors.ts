import { exerciseKeyOf, type PlannedSet, type ProgramExercise } from '@setvik/shared/model';
import type { SetsOfEach } from '@setvik/shared/program';

import type { AppState } from './app-state';
import type { TimesInProgram } from './history-reader';
import { readLibrarySets } from './selectors';

// What the tab «Программа», «Сегодня» and the running workout read alike of a workout of a program (requirements 6.2,
// 5.1, 5.5). The lists of rows are new each time.

const NO_IDS: readonly string[] = [];

export const selectExerciseIds = (state: AppState, programWorkoutId: string): readonly string[] =>
  state.programExerciseIds[programWorkoutId] ?? NO_IDS;

/** What the library lists the exercise of a row under; null: there is no such row. */
export const selectExerciseKey = (state: AppState, id: string): string | null => {
  const row = state.programExercises[id];
  return row === undefined ? null : exerciseKeyOf(row);
};

/** The exercises of a workout in their order. */
export const readExercises = (
  state: AppState,
  programWorkoutId: string,
): readonly ProgramExercise[] =>
  selectExerciseIds(state, programWorkoutId).flatMap((id) => state.programExercises[id] ?? []);

/** The sets an exercise has of its own in the program, in their order; none when they are the library's. */
export const readOwnSetsOf = (state: AppState, id: string) =>
  (state.programExerciseSetIds[id] ?? []).flatMap(
    (setId) => state.programExerciseSets[setId] ?? [],
  );

/** Those and the library's: what programSets makes the sets of the exercise of. */
export const readSetsOfEach = (state: AppState, id: string): SetsOfEach<PlannedSet> => ({
  library: readLibrarySets(state, selectExerciseKey(state, id) ?? ''),
  own: readOwnSetsOf(state, id),
});

/** Where the times of an exercise of a program are looked for: in its workout, beside the others that it has now. */
export const readTimesInProgram = (
  state: AppState,
  programWorkoutId: string,
  rowId: string,
): TimesInProgram => ({
  programWorkoutId,
  rowId,
  rowIds: selectExerciseIds(state, programWorkoutId),
});

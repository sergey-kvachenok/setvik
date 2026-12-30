import { exerciseKeyOf, type PlannedSet, type ProgramExercise } from '@setvik/shared/model';
import { programRounds, type SetsOfEach } from '@setvik/shared/program';
import { type Block, blocksOf, partnersOf, supersetWith } from '@setvik/shared/workout';

import type { AppState } from '@/lib/store/app-state';
import { readLibrarySets } from '@/lib/store/selectors';

// What the screen of a program workout reads of the store (requirements 6.2). The lists are new each time.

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

export const readExerciseBlocks = (
  state: AppState,
  programWorkoutId: string,
): readonly Block<ProgramExercise>[] => blocksOf(readExercises(state, programWorkoutId));

/** The others of the list that one of them is in, for what it may join. */
const readNeighbours = (state: AppState, id: string): readonly ProgramExercise[] => {
  const row = state.programExercises[id];
  return row === undefined ? [] : readExercises(state, row.programWorkoutId);
};

/** The exercises of the superset one is in, itself too, in their order; none of one that stands alone. */
export const readSupersetOf = (state: AppState, id: string): readonly ProgramExercise[] =>
  supersetWith(blocksOf(readNeighbours(state, id)), id);

/** The exercises that one may be put in a superset with: all but its own superset. */
export const readJoinable = (state: AppState, id: string) =>
  partnersOf(readNeighbours(state, id), id);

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

/** How many rounds a superset has, by the ids of its exercises. */
export const selectRounds = (state: AppState, ids: readonly string[]): number =>
  programRounds(ids.map((id) => readSetsOfEach(state, id)));

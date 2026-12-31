import type { ProgramExercise, ProgramWorkout } from '@setvik/shared/model';
import { programRounds } from '@setvik/shared/program';
import { type Block, blocksOf, partnersOf, supersetWith } from '@setvik/shared/workout';

import type { AppState } from '@/lib/store/app-state';
import { readExercises, readSetsOfEach } from '@/lib/store/program-selectors';

import { selectOpenProgram } from './read-programs';

// What the screen of a program workout reads of the store (requirements 6.2). The lists are new each time.

/** A workout of a program that may be opened (`selectOpenProgram`). */
export const selectOpenWorkout = (state: AppState, id: string): ProgramWorkout | undefined => {
  const workout = state.programWorkouts[id];
  return workout === undefined || selectOpenProgram(state, workout.programId) === undefined
    ? undefined
    : workout;
};

/** An exercise of such a workout. */
export const selectOpenExercise = (state: AppState, id: string): ProgramExercise | undefined => {
  const row = state.programExercises[id];
  return row === undefined || selectOpenWorkout(state, row.programWorkoutId) === undefined
    ? undefined
    : row;
};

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

/** How many rounds a superset has, by the ids of its exercises. */
export const selectRounds = (state: AppState, ids: readonly string[]): number =>
  programRounds(ids.map((id) => readSetsOfEach(state, id)));

import { inPlaceOrder } from '@setvik/shared/exercise';
import { isArchivedProgram, type Program, type ProgramWorkout } from '@setvik/shared/model';
import { activeProgramOf, programsOutsideArchive } from '@setvik/shared/program';

import type { AppState } from '@/lib/store/app-state';

/** All programs, those of the archive too, in their order; a new list each time. */
export const readAllPrograms = (state: AppState): readonly Program[] =>
  Object.values(state.programs).sort(inPlaceOrder);

/** The programs the user sees and chooses from, in their order; a new list each time. */
export const readPrograms = (state: AppState): readonly Program[] =>
  programsOutsideArchive(readAllPrograms(state));

/** Those of the archive, the same way. */
export const readArchivedPrograms = (state: AppState): readonly Program[] =>
  readAllPrograms(state).filter(isArchivedProgram);

/** How many the user sees; the only one is neither put in the archive nor deleted (requirements 6.1). */
export const selectProgramCount = (state: AppState): number =>
  programsOutsideArchive(Object.values(state.programs)).length;

export const selectActiveProgram = (state: AppState): Program | null =>
  activeProgramOf(Object.values(state.programs));

/** A program that may be opened: it is there, and not in the archive (requirements 6.1). */
export const selectOpenProgram = (state: AppState, id: string): Program | undefined => {
  const program = state.programs[id];
  return program === undefined || isArchivedProgram(program) ? undefined : program;
};

/** The ids of its workouts, in their order; the same list while they are. */
export const selectWorkoutIds = (state: AppState, programId: string): readonly string[] =>
  state.programWorkoutIds[programId] ?? NONE;

const NONE: readonly string[] = [];

/** The workouts themselves; a new list each time. */
export const readWorkouts = (state: AppState, programId: string): readonly ProgramWorkout[] =>
  selectWorkoutIds(state, programId).flatMap((id) => state.programWorkouts[id] ?? []);

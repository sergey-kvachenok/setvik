import { inPlaceOrder } from '@setvik/shared/exercise';
import type { Program, ProgramWorkout } from '@setvik/shared/model';
import { activeProgramOf } from '@setvik/shared/program';

import type { AppState } from '@/lib/store/app-state';

/** The programs, in their order; a new list each time. */
export const readPrograms = (state: AppState): readonly Program[] =>
  Object.values(state.programs).sort(inPlaceOrder);

/** Their ids, in the same order; a new list each time. */
export const readProgramIds = (state: AppState): readonly string[] =>
  readPrograms(state).map(({ id }) => id);

export const selectActiveProgram = (state: AppState): Program | null =>
  activeProgramOf(Object.values(state.programs));

/** The ids of its workouts, in their order; the same list while they are. */
export const selectWorkoutIds = (state: AppState, programId: string): readonly string[] =>
  state.programWorkoutIds[programId] ?? NONE;

const NONE: readonly string[] = [];

/** The workouts themselves; a new list each time. */
export const readWorkouts = (state: AppState, programId: string): readonly ProgramWorkout[] =>
  selectWorkoutIds(state, programId).flatMap((id) => state.programWorkouts[id] ?? []);

import { inPlaceOrder } from '@tally/shared/exercise';
import type { Program } from '@tally/shared/model';
import { activeProgramOf } from '@tally/shared/program';

import type { AppState } from '@/lib/store/app-state';

/** The programs, in their order; a new list each time. */
export const readPrograms = (state: AppState): readonly Program[] =>
  Object.values(state.programs).sort(inPlaceOrder);

export const selectActiveProgram = (state: AppState): Program | null =>
  activeProgramOf(Object.values(state.programs));

/** The ids of its workouts, in their order; the same list while they are. */
export const selectWorkoutIds = (state: AppState, programId: string): readonly string[] =>
  state.programWorkoutIds[programId] ?? NONE;

const NONE: readonly string[] = [];

import type { ReadModel } from '@tally/shared/commands';
import { TABLE_NAME } from '@tally/shared/model';

import type { AppState } from './app-state';
import { readAgain, withIds } from './read-again';
import type { TouchedRow } from './touched-rows';

// The slices of the programs and of the workouts of each: all of them are held, as there are few.

export type ProgramSlices = Pick<AppState, 'programs' | 'programWorkouts' | 'programWorkoutIds'>;

/** The slices after the `touched` rows were written; without them, of every row there is. */
export const programSlices = (
  model: ReadModel,
  previous: ProgramSlices,
  touched?: readonly TouchedRow[],
): ProgramSlices => {
  const workouts = withIds(
    readAgain(model, TABLE_NAME.ProgramWorkouts, previous.programWorkouts, touched),
    ({ programId }) => programId,
    { rows: previous.programWorkouts, ids: previous.programWorkoutIds },
  );
  return {
    programs: readAgain(model, TABLE_NAME.Programs, previous.programs, touched),
    programWorkouts: workouts.rows,
    programWorkoutIds: workouts.ids,
  };
};

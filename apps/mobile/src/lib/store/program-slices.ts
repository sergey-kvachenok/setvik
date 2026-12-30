import type { ReadModel } from '@setvik/shared/commands';
import { TABLE_NAME } from '@setvik/shared/model';

import type { AppState } from './app-state';
import { readAgain, withIds } from './read-again';
import type { TouchedRow } from './touched-rows';

// The slices of the programs, of the workouts of each, of their exercises and of the sets those have of their own: all
// of them are held, as there are few.

export type ProgramSlices = Pick<
  AppState,
  | 'programs'
  | 'programWorkouts'
  | 'programWorkoutIds'
  | 'programExercises'
  | 'programExerciseIds'
  | 'programExerciseSets'
  | 'programExerciseSetIds'
>;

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
  const exercises = withIds(
    readAgain(model, TABLE_NAME.ProgramExercises, previous.programExercises, touched),
    ({ programWorkoutId }) => programWorkoutId,
    { rows: previous.programExercises, ids: previous.programExerciseIds },
  );
  const sets = withIds(
    readAgain(model, TABLE_NAME.ProgramExerciseSets, previous.programExerciseSets, touched),
    ({ programExerciseId }) => programExerciseId,
    { rows: previous.programExerciseSets, ids: previous.programExerciseSetIds },
  );
  return {
    programs: readAgain(model, TABLE_NAME.Programs, previous.programs, touched),
    programWorkouts: workouts.rows,
    programWorkoutIds: workouts.ids,
    programExercises: exercises.rows,
    programExerciseIds: exercises.ids,
    programExerciseSets: sets.rows,
    programExerciseSetIds: sets.ids,
  };
};

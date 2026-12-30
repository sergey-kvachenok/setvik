import { TABLE_NAME } from '@setvik/shared/model';
import {
  makeArchivedExercise,
  makeArchivedGroup,
  makeEndedRest,
  makeExercise,
  makeExerciseEdits,
  makeExerciseEditSet,
  makeExerciseSet,
  makeGroupPlace,
  makeOwnGroup,
  makeProgram,
  makeProgramExercise,
  makeProgramExerciseSet,
  makeProgramWorkout,
  makeRestTimer,
  makeSettings,
  makeWorkout,
  makeWorkoutExercise,
  makeWorkoutSet,
  type MemorySeed,
  TEST_NOW,
} from '@setvik/shared/testing';

// Tests only.

/** A row of every table of the user, about the squat of the catalog where it is about one. */
export const EVERY_TABLE = {
  [TABLE_NAME.UserSettings]: [makeSettings({ theme: 'night' })],
  [TABLE_NAME.OwnGroups]: [makeOwnGroup()],
  [TABLE_NAME.GroupPlaces]: [makeGroupPlace()],
  [TABLE_NAME.ArchivedGroups]: [makeArchivedGroup()],
  [TABLE_NAME.Exercises]: [makeExercise()],
  [TABLE_NAME.ExerciseSets]: [makeExerciseSet({ reps: 8 })],
  [TABLE_NAME.ExerciseEdits]: [makeExerciseEdits({ note: 'Пояс' })],
  [TABLE_NAME.ExerciseEditSets]: [makeExerciseEditSet({ reps: 5 })],
  [TABLE_NAME.ArchivedExercises]: [makeArchivedExercise()],
  [TABLE_NAME.Programs]: [makeProgram()],
  [TABLE_NAME.ProgramWorkouts]: [makeProgramWorkout()],
  [TABLE_NAME.ProgramExercises]: [makeProgramExercise()],
  [TABLE_NAME.ProgramExerciseSets]: [makeProgramExerciseSet({ reps: 5 })],
  [TABLE_NAME.Workouts]: [makeWorkout()],
  [TABLE_NAME.WorkoutExercises]: [makeWorkoutExercise()],
  [TABLE_NAME.WorkoutSets]: [makeWorkoutSet({ reps: 8, doneAt: TEST_NOW })],
  [TABLE_NAME.CurrentTimer]: [makeRestTimer()],
  [TABLE_NAME.EndedRest]: [makeEndedRest()],
} satisfies Required<MemorySeed>;

import { TABLE_NAME, type Workout } from '@setvik/shared/model';
import {
  makeProgram,
  makeProgramExercise,
  makeProgramWorkouts,
  makeSettings,
  TEST_ID,
  testUuid,
} from '@setvik/shared/testing';

import type { AppHarness } from './app-harness';

// Tests only: «Ноги А» of a program with exercises of the catalog, for a workout that was begun from it.

/** What a workout begun from «Ноги А» says of the program. */
export const FROM_LEGS = {
  programWorkoutId: TEST_ID.ProgramWorkout,
  programWorkoutName: 'Ноги А',
  programName: 'Мой сплит',
} as const satisfies Partial<Workout>;

/** The id of the exercise at `place` there. */
export const legsRow = (place: number): string => testUuid(500 + place);

/** «Мой сплит», whose «Ноги А» has these exercises; «Верх А» follows. */
export const seedLegs = (app: AppHarness, slugs: readonly string[]): void => {
  app.seed({
    [TABLE_NAME.UserSettings]: [makeSettings()],
    [TABLE_NAME.Programs]: [makeProgram()],
    [TABLE_NAME.ProgramWorkouts]: makeProgramWorkouts(
      TEST_ID.Program,
      [TEST_ID.ProgramWorkout, testUuid(411)],
      ['Ноги А', 'Верх А'],
    ),
    [TABLE_NAME.ProgramExercises]: slugs.map((exerciseSlug, position) =>
      makeProgramExercise({ id: legsRow(position), position, exerciseSlug, exerciseId: null }),
    ),
  });
};

import { type Program, type ProgramWorkout, TABLE_NAME } from '@tally/shared/model';
import { makeProgram, makeProgramWorkout, makeSettings, testUuid } from '@tally/shared/testing';

import type { AppHarness } from './app-harness';

// Tests only: the two programs of the examples in requirements 6.1.

/** Active, of four workouts; the second one is the next. */
export const SPLIT: Program = makeProgram();
/** Of two workouts. */
export const FULL_BODY: Program = makeProgram({
  id: testUuid(400),
  name: 'Фулбади',
  position: 1,
  isActive: false,
});

const workoutsOf = (
  programId: string,
  firstId: number,
  next: number,
  names: readonly string[],
): readonly ProgramWorkout[] =>
  names.map((name, position) =>
    makeProgramWorkout({
      id: testUuid(firstId + position),
      programId,
      name,
      position,
      isNext: position === next,
    }),
  );
export const SPLIT_WORKOUTS = workoutsOf(SPLIT.id, 410, 1, [
  'Ноги А',
  'Верх А',
  'Ноги Б',
  'Верх Б',
]);
export const FULL_BODY_WORKOUTS = workoutsOf(FULL_BODY.id, 420, 0, ['Фулбади А', 'Фулбади Б']);

export const seedPrograms = (app: AppHarness): void => {
  app.seed({
    [TABLE_NAME.UserSettings]: [makeSettings()],
    [TABLE_NAME.Programs]: [SPLIT, FULL_BODY],
    [TABLE_NAME.ProgramWorkouts]: [...SPLIT_WORKOUTS, ...FULL_BODY_WORKOUTS],
  });
};
